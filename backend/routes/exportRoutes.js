/**
 * GProA - Export Routes
 * backend/routes/exportRoutes.js
 */

const express = require('express');
const router = express.Router();
const exporter = require('../utils/exporter');
const ExcelJS = require('exceljs');
const { asyncHandler, ValidationError } = require('../utils/errors');

// GET /api/export/:type - Exportar datos
router.get('/:type', asyncHandler(async (req, res) => {
    const { type } = req.params;
    const { format = 'csv' } = req.query;
    const tenantId = req.tenantId || req.headers['x-tenant-id'];

    let data = [];
    let filename = type;

    const allowedFormats = ['csv', 'xlsx', 'excel', 'pdf'];
    if (!allowedFormats.includes(format)) {
        throw new ValidationError('Formato no válido: ' + format + '. Formatos permitidos: ' + allowedFormats.join(', '));
    }

    if (req.query.startDate) {
        const startDate = new Date(req.query.startDate);
        if (isNaN(startDate.getTime())) {
            throw new ValidationError('startDate inválido');
        }
    }

    if (req.query.endDate) {
        const endDate = new Date(req.query.endDate);
        if (isNaN(endDate.getTime())) {
            throw new ValidationError('endDate inválido');
        }
    }


    // Obtener datos según tipo (filtros explícitos, nunca req.query crudo)
    switch (type) {
        case 'inventory': {
            const inventoryService = require('../services/inventoryService');
            const filters = {};
            if (req.query.category) filters.category = req.query.category;
            if (req.query.status) filters.status = req.query.status;
            const products = await inventoryService.getProducts(tenantId, filters);
            data = products.map(p => ({
                SKU: p.sku,
                Nombre: p.name,
                Categoría: p.category,
                Precio: p.price,
                Costo: p.cost,
                Stock: p.stock,
                Stock_Mínimo: p.minStock,
                Estado: p.status
            }));
            filename = 'inventario';
            break;
        }

        case 'sales': {
            const salesService = require('../services/salesService');
            const filters = {};
            if (req.query.status) filters.status = req.query.status;
            if (req.query.startDate || req.query.endDate) {
                filters.date = {};
                if (req.query.startDate) filters.date.$gte = new Date(req.query.startDate);
                if (req.query.endDate) filters.date.$lte = new Date(req.query.endDate);
            }
            const sales = await salesService.getSales(tenantId, filters);
            data = sales.map(s => ({
                ID: String(s._id),
                Ticket: s.ticketNumber,
                Fecha: s.date || s.createdAt,
                Total: s.total,
                Método_Pago: s.paymentMethod,
                Estado: s.status,
                Cliente: s.customer || 'N/A'
            }));
            filename = 'ventas';
            break;
        }

        case 'movements': {
            const warehouseService = require('../services/warehouseService');
            const filters = {};
            if (req.query.type) filters.type = req.query.type;
            if (req.query.startDate || req.query.endDate) {
                filters.createdAt = {};
                if (req.query.startDate) filters.createdAt.$gte = new Date(req.query.startDate);
                if (req.query.endDate) filters.createdAt.$lte = new Date(req.query.endDate);
            }
            const movements = await warehouseService.getMovements(tenantId, filters);
            data = movements.map(m => ({
                ID: String(m._id),
                Referencia: m.reference,
                Producto: m.product?.name || String(m.product || ''),
                Tipo: m.type,
                Cantidad: m.quantity,
                Razón: m.reason,
                Fecha: m.createdAt
            }));
            filename = 'movimientos';
            break;
        }

        default:
            return res.status(400).json({
                success: false,
                message: `Tipo de exportación no válido: ${type}`
            });
    }

    // Exportar según formato
    if (format === 'xlsx') {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet(filename);

        if (data.length > 0) {
            const headers = Object.keys(data[0]);
            worksheet.addRow(headers);

            worksheet.getRow(1).font = { bold: true };
            worksheet.getRow(1).fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFE0E0E0' }
            };
        }

        data.forEach(row => {
            worksheet.addRow(Object.values(row));
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=${filename}_${Date.now()}.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    } else {
        if (data.length === 0 && format === 'pdf') {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.status(200).send('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Exportación vacía</title></head><body></body></html>');
        }

        if (data.length === 0) {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=${filename}_${Date.now()}.csv`);
            return res.send('');
        }

        const exported = exporter.exportData(data, format, { filename });

        res.setHeader('Content-Type', exported.mimeType);
        res.setHeader('Content-Disposition', `attachment; filename=${exported.filename}`);

        res.send(exported.content);
    }
}));

module.exports = router;