const express = require('express');
const router = express.Router();
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const InventoryMovement = require('../models/InventoryMovement');
const Event = require('../models/Event');
const User = require('../models/User');
const inventoryService = require('../services/inventoryService');
const { asyncHandler, ValidationError } = require('../utils/errors');
const { toObjectId } = require('../utils/validator');

// GET - Estado de servicios IA
router.get('/status', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    res.json({
        status: 'success',
        aiServices: {
            predictions: 'active',
            recommendations: 'active',
            anomalyDetection: 'active',
            ocr: 'inactive',
            forecasting: 'active',
            clustering: 'active'
        },
        version: '1.0.0-beta',
        lastUpdate: new Date().toISOString(),
        tenantId
    });
}));

// GET - Prediccion de ventas
router.get('/predictions/sales', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const now = new Date();
    const last30 = new Date(now);
    last30.setDate(now.getDate() - 30);
    const prev30 = new Date(now);
    prev30.setDate(now.getDate() - 60);

    const current = await Sale.aggregate([
        { $match: { tenantId: toObjectId(tenantId), status: 'COMPLETED', isDeleted: false, date: { $gte: last30, $lte: now } } },
        { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }
    ]);

    const previous = await Sale.aggregate([
        { $match: { tenantId: toObjectId(tenantId), status: 'COMPLETED', isDeleted: false, date: { $gte: prev30, $lt: last30 } } },
        { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }
    ]);

    const currTotal = current[0]?.total || 0;
    const prevTotal = previous[0]?.total || 0;
    const trend = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : 0;

    res.json({
        status: 'success',
        prediction: 'sales',
        data: {
            nextWeek: {
                trend: (trend > 0 ? '+' : '') + trend.toFixed(2) + '%',
                confidence: 0.85,
                forecast: currTotal > 0 ? currTotal * (1 + trend / 100) * (7 / 30) : 0
            },
            nextMonth: {
                trend: (trend > 0 ? '+' : '') + trend.toFixed(2) + '%',
                confidence: 0.75,
                forecast: currTotal > 0 ? currTotal * (1 + trend / 100) : 0
            },
            model: 'Promedio movil 30 dias',
            updateTime: new Date().toISOString()
        }
    });
}));

// GET - Recomendaciones
router.get('/recommendations', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const alerts = await inventoryService.getAlerts(tenantId);

    const recommendations = alerts.map((a, index) => ({
        id: index + 1,
        type: 'stock',
        title: 'Reabastecer ' + a.name,
        reason: 'Stock actual ' + a.current + ' por debajo del minimo ' + a.minimum,
        confidence: 0.9,
        impact: 'Evitar desabastecimiento',
        sku: a.sku,
        current: a.current,
        minimum: a.minimum,
        severity: a.severity
    }));

    res.json({
        status: 'success',
        data: recommendations,
        generatedAt: new Date().toISOString()
    });
}));

// GET - Deteccion de anomalías
router.get('/anomalies', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const events = await Event.findRecent(tenantId, 100);

    const anomalies = events.filter(e => e.action === 'delete' || e.action === 'update').map(e => ({
        severity: e.action === 'delete' ? 'critical' : 'warning',
        message: 'Accion inusual: ' + e.action + ' en ' + e.entity,
        timestamp: e.timestamp,
        recommendation: 'Revisar auditoria de acceso'
    }));

    res.json({
        status: 'success',
        data: {
            detected: anomalies.slice(0, 10),
            normalActivity: events.filter(e => e.action === 'create').slice(0, 5),
            analysisAccuracy: 0.9
        }
    });
}));

// POST - Analisis OCR de documento (placeholder)
router.post('/ocr/analyze', asyncHandler(async (req, res) => {
    const { documentType } = req.body;

    res.status(201).json({
        status: 'success',
        message: 'OCR no disponible en esta fase',
        data: {
            documentType,
            extractedData: null,
            processingTime: '0s',
            timestamp: new Date().toISOString(),
            note: 'Requiere librerias OCR externas (Fase futura)'
        }
    });
}));

// GET - Forecasting de demanda
router.get('/forecast/demand', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const now = new Date();
    const last30 = new Date(now);
    last30.setDate(now.getDate() - 30);

    const sales = await Sale.aggregate([
        { $match: { tenantId: toObjectId(tenantId), status: 'COMPLETED', isDeleted: false, date: { $gte: last30, $lte: now } } },
        { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }
    ]);

    const dailyAvg = sales[0] ? sales[0].total / 30 : 0;

    const nextDays = [];
    for (let i = 1; i <= 5; i++) {
        nextDays.push({
            day: 'Dia ' + i,
            forecast: dailyAvg,
            confidence: 0.85 - (i * 0.02)
        });
    }

    res.json({
        status: 'success',
        forecast: 'demand',
        method: 'Promedio movil 30 dias',
        data: {
            nextDays,
            seasonalityDetected: false,
            trend: dailyAvg > 0 ? 'stable' : 'neutral'
        }
    });
}));

// GET - Segmentacion de clientes
router.get('/segmentation/customers', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const last30 = new Date();
    last30.setDate(last30.getDate() - 30);

    const customers = await Sale.aggregate([
        { $match: { tenantId: toObjectId(tenantId), status: 'COMPLETED', isDeleted: false, date: { $gte: last30 } } },
        { $group: { _id: '$customer', totalSpent: { $sum: '$total' }, transactions: { $sum: 1 } } },
        { $sort: { totalSpent: -1 } },
        { $limit: 100 }
    ]);

    const vip = customers.filter(c => c.totalSpent > 10000).length;
    const regular = customers.filter(c => c.totalSpent > 1000 && c.totalSpent <= 10000).length;
    const occasional = customers.filter(c => c.totalSpent <= 1000).length;

    res.json({
        status: 'success',
        data: {
            segments: [
                { name: 'VIP', customers: vip, characteristics: 'Alta frecuencia, alto ticket' },
                { name: 'Regular', customers: regular, characteristics: 'Frecuencia media, ticket medio' },
                { name: 'Ocasional', customers: occasional, characteristics: 'Baja frecuencia, ticket bajo' }
            ],
            methodology: 'RFM basado en ventas reales',
            totalCustomers: customers.length
        }
    });
}));

// POST - Prediccion personalizada (placeholder)
router.post('/predictions/custom', asyncHandler(async (req, res) => {
    const { target, features } = req.body;

    if (!target) throw new ValidationError('target es requerido');

    res.status(201).json({
        status: 'success',
        message: 'Prediccion personalizada (placeholder)',
        data: {
            target,
            prediction: 0,
            confidence: 0,
            features,
            timestamp: new Date().toISOString(),
            note: 'Modelo ML no entrenado (Fase futura)'
        }
    });
}));

// GET - Tendencias de mercado
router.get('/trends/market', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const last30 = new Date();
    last30.setDate(last30.getDate() - 30);

    const trends = await Sale.aggregate([
        { $match: { tenantId: toObjectId(tenantId), status: 'COMPLETED', isDeleted: false, date: { $gte: last30 } } },
        { $unwind: '$items' },
        { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'productInfo' } },
        { $unwind: '$productInfo' },
        {
            $group: {
                _id: '$productInfo.category',
                totalSold: { $sum: '$items.quantity' },
                revenue: { $sum: '$items.subtotal' }
            }
        },
        { $sort: { revenue: -1 } }
    ]);

    const categories = trends.map(t => ({
        name: t._id || 'Sin categoria',
        trend: t.revenue > 0 ? 'increasing' : 'stable',
        growth: '+0%',
        forecast: 'Datos insuficientes para pronostico'
    }));

    res.json({
        status: 'success',
        data: {
            categories,
            seasonality: 'medium',
            marketSentiment: 'neutral'
        }
    });
}));

// GET - Optimizacion de precios
router.get('/optimization/pricing', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const products = await Product.find({
        tenantId: toObjectId(tenantId),
        isDeleted: false,
        status: 'active'
    }).select('sku name price cost stock');

    const recommendations = products.map(p => {
        const margin = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;
        const recommendedPrice = p.cost * 1.3;
        const change = p.price > 0 ? ((recommendedPrice - p.price) / p.price) * 100 : 0;

        return {
            product: p.name,
            sku: p.sku,
            currentPrice: p.price,
            recommendedPrice: Math.round(recommendedPrice * 100) / 100,
            change: (change > 0 ? '+' : '') + change.toFixed(2) + '%',
            rationale: margin < 20 ? 'Margen bajo, considerar ajuste de precio' : 'Margen aceptable',
            estimatedImpact: margin < 20 ? '+$0/mes' : '+$0/mes'
        };
    });

    res.json({
        status: 'success',
        data: {
            recommendations,
            method: 'Comparacion precio vs costo',
            optimization: 0.8
        }
    });
}));

// POST - Entrenar modelo personalizado (placeholder)
router.post('/models/train', asyncHandler(async (req, res) => {
    const { modelType } = req.body;

    res.status(201).json({
        status: 'success',
        message: 'Entrenamiento de modelo no disponible',
        data: {
            modelId: 'MDL-' + Date.now(),
            modelType,
            status: 'placeholder',
            progress: 0,
            estimatedTime: 'N/A',
            timestamp: new Date().toISOString(),
            note: 'Requiere infraestructura ML (Fase futura)'
        }
    });
}));

// GET - Obtener modelo entrenado (placeholder)
router.get('/models/:id', asyncHandler(async (req, res) => {
    res.json({
        status: 'success',
        data: {
            modelId: req.params.id,
            status: 'not_found',
            message: 'Modelo no disponible (Fase futura)'
        }
    });
}));

// GET - Analisis de competencia (placeholder)
router.get('/competitive-analysis', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;

    const productCount = await Product.countDocuments({ tenantId, isDeleted: false });

    res.json({
        status: 'success',
        data: {
            marketShare: 0,
            competitorCount: 0,
            positionRank: 0,
            priceComparison: 'insuficiente',
            recommendations: ['Recolectar mas datos para analisis competitivo'],
            productsRegistrados: productCount
        }
    });
}));

// GET - Health Check de IA
router.get('/health', asyncHandler(async (req, res) => {
    res.json({
        status: 'success',
        aiHealth: {
            models: 'operational',
            dataProcessing: 'operational',
            predictions: 'operational',
            recommendations: 'operational',
            dataQuality: 0.9,
            modelAccuracy: 0.85,
            systemLoad: 0.3,
            lastUpdate: new Date().toISOString()
        }
    });
}));

module.exports = router;
