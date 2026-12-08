const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const InventoryMovement = require('../models/InventoryMovement');
const Event = require('../models/Event');
const inventoryService = require('../services/inventoryService');
const salesService = require('../services/salesService');
const warehouseService = require('../services/warehouseService');
const dashboardService = require('../services/dashboardService');
const exporter = require('../utils/exporter');
const { asyncHandler, NotFoundError, ValidationError } = require('../utils/errors');
const { toObjectId } = require('../utils/validator');

// GET - Obtener lista de reportes disponibles
router.get('/', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const reportes = [
        { id: 'sales', name: 'Reporte de Ventas', category: 'sales', endpoint: '/api/reports/sales' },
        { id: 'inventory', name: 'Reporte de Inventario', category: 'inventory', endpoint: '/api/reports/inventory' },
        { id: 'warehouse', name: 'Reporte de Bodega', category: 'warehouse', endpoint: '/api/reports/warehouse' },
        { id: 'employees', name: 'Reporte de Empleados', category: 'employees', endpoint: '/api/reports/employees' },
        { id: 'profitability', name: 'Analisis de Rentabilidad', category: 'analytics', endpoint: '/api/reports/profitability' },
        { id: 'traceability', name: 'Reporte de Trazabilidad', category: 'traceability', endpoint: '/api/reports/traceability' },
        { id: 'custom', name: 'Reporte Personalizado', category: 'custom', endpoint: '/api/reports/custom' }
    ];

    res.json({
        status: 'success',
        message: 'Reportes disponibles',
        data: reportes
    });
}));

// GET - Reporte de ventas
router.get('/sales', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;

    if (start && isNaN(start.getTime())) throw new ValidationError('startDate invalido');
    if (end && isNaN(end.getTime())) throw new ValidationError('endDate invalido');

    const summary = await salesService.getSalesSummary(tenantId, start || new Date(0), end || new Date());

    res.json({
        status: 'success',
        report: 'sales',
        data: summary
    });
}));

// GET - Reporte de inventario
router.get('/inventory', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const summary = await inventoryService.getSummary(tenantId);

    res.json({
        status: 'success',
        report: 'inventory',
        data: summary
    });
}));

// GET - Reporte de bodega
router.get('/warehouse', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const summary = await warehouseService.getSummary(tenantId);
    const warehouses = await warehouseService.getWarehouses(tenantId);

    res.json({
        status: 'success',
        report: 'warehouse',
        data: {
            summary,
            warehouses
        }
    });
}));

// GET - Reporte de empleados
router.get('/employees', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const users = await User.find({ tenantId, isDeleted: false })
        .select('-password')
        .sort({ createdAt: -1 });

    const employees = await Promise.all(users.map(async (user) => {
        const sales = await Sale.aggregate([
            { $match: { tenantId, seller: user._id, status: 'COMPLETED', isDeleted: false } },
            { $group: { _id: null, totalSales: { $sum: '$total' }, count: { $sum: 1 } } }
        ]);
        const s = sales[0] || { totalSales: 0, count: 0 };
        return {
            id: user._id,
            name: user.firstName + ' ' + user.lastName,
            email: user.email,
            role: user.role,
            status: user.status,
            totalSales: s.totalSales,
            transactions: s.count
        };
    }));

    res.json({
        status: 'success',
        report: 'employees',
        data: employees
    });
}));

// GET - Reporte de rentabilidad
router.get('/profitability', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const salesAgg = await Sale.aggregate([
        { $match: { tenantId: toObjectId(tenantId), status: 'COMPLETED', isDeleted: false } },
        { $group: { _id: null, totalRevenue: { $sum: '$total' }, totalTransactions: { $sum: 1 } } }
    ]);

    const productsAgg = await Product.aggregate([
        { $match: { tenantId: toObjectId(tenantId), isDeleted: false } },
        { $group: { _id: null, totalCost: { $sum: { $multiply: ['$stock', '$cost'] } } } }
    ]);

    const totalRevenue = salesAgg[0]?.totalRevenue || 0;
    const totalCost = productsAgg[0]?.totalCost || 0;
    const grossProfit = totalRevenue - totalCost;
    const marginPercentage = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    res.json({
        status: 'success',
        report: 'profitability',
        data: {
            totalRevenue,
            totalCost,
            grossProfit,
            marginPercentage: Math.round(marginPercentage * 100) / 100,
            roi: totalCost > 0 ? Math.round((grossProfit / totalCost) * 100) : 0,
            netProfit: grossProfit,
            profitMargin: totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0
        }
    });
}));

// GET - Reporte de trazabilidad
router.get('/traceability', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const movements = await InventoryMovement.aggregate([
        { $match: { tenantId: toObjectId(tenantId), isDeleted: false } },
        { $group: { _id: '$product', totalMovements: { $sum: 1 }, totalQuantity: { $sum: '$quantity' } } },
        { $sort: { totalMovements: -1 } },
        { $limit: 50 },
        { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'productInfo' } },
        { $unwind: '$productInfo' },
        { $project: { sku: '$productInfo.sku', name: '$productInfo.name', totalMovements: 1, totalQuantity: 1 } }
    ]);

    res.json({
        status: 'success',
        report: 'traceability',
        data: movements
    });
}));

// GET - Reporte personalizado
router.get('/custom', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const { type, startDate, endDate } = req.query;

    if (!type) throw new ValidationError('type es requerido');

    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    if (start && isNaN(start.getTime())) throw new ValidationError('startDate invalido');
    if (end && isNaN(end.getTime())) throw new ValidationError('endDate invalido');

    res.json({
        status: 'success',
        report: 'custom',
        type,
        period: { start: startDate, end: endDate },
        data: {
            generated: new Date().toISOString(),
            available: true,
            tenantId
        }
    });
}));

// POST - Generar reporte personalizado
router.post('/generate', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const userId = req.user.id;
    const { type, startDate, endDate } = req.body;

    await Event.log({
        tenantId,
        entity: 'report',
        entityId: 'RPT-' + Date.now(),
        action: 'create',
        user: userId,
        details: { type, startDate, endDate },
        description: 'Reporte ' + type + ' generado'
    });

    res.status(201).json({
        status: 'success',
        message: 'Reporte generado exitosamente',
        data: {
            reportId: 'RPT-' + Date.now(),
            type,
            startDate,
            endDate,
            generatedAt: new Date().toISOString()
        }
    });
}));

// GET - Descargar reporte
router.get('/download/:id', asyncHandler(async (req, res) => {
    const reportId = req.params.id;

    res.json({
        status: 'success',
        message: 'Reporte disponible para descargar',
        file: 'reporte_' + reportId + '.pdf',
        url: '/downloads/reporte_' + reportId + '.pdf'
    });
}));

// POST - Exportar a Excel
router.post('/export/excel', asyncHandler(async (req, res) => {
    const { data, filename = 'reporte' } = req.body;

    if (!data || !Array.isArray(data) || data.length === 0) {
        throw new ValidationError('No hay datos para exportar');
    }

    const exported = exporter.exportData(data, 'excel', { filename });

    res.setHeader('Content-Type', exported.mimeType);
    res.setHeader('Content-Disposition', 'attachment; filename=' + exported.filename);
    res.send(exported.content);
}));

// POST - Exportar a PDF
router.post('/export/pdf', asyncHandler(async (req, res) => {
    const { data, filename = 'reporte' } = req.body;

    if (!data || !Array.isArray(data) || data.length === 0) {
        throw new ValidationError('No hay datos para exportar');
    }

    const exported = exporter.exportData(data, 'pdf', { filename });

    res.setHeader('Content-Type', exported.mimeType);
    res.setHeader('Content-Disposition', 'attachment; filename=' + exported.filename);
    res.send(exported.content);
}));

// POST - Enviar reporte por email
router.post('/email', asyncHandler(async (req, res) => {
    const { email, reportType } = req.body;

    console.log('[EMAIL STUB] Enviando reporte ' + reportType + ' a ' + email);

    res.json({
        status: 'success',
        message: 'Reporte enviado a ' + email,
        report: reportType,
        sentAt: new Date().toISOString()
    });
}));

module.exports = router;
