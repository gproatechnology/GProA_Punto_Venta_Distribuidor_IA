/**
 * GProA - Modelo de Eventos/Auditoría (Enterprise)
 * backend/models/Event.js
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;
const { toObjectId } = require('../utils/validator');
const { ValidationError } = require('../utils/errors');

// Schema del evento
const eventSchema = new Schema({
    // === MULTIEMPRESA ===
    tenantId: {
        type: Schema.Types.ObjectId,
        ref: 'Tenant',
        required: true,
        index: true
    },
    
    // === ENTIDAD AFECTADA ===
    entity: {
        type: String,
        required: true,
        enum: ['product', 'sale', 'movement', 'user', 'warehouse', 'report', 'system'],
        index: true
    },
    entityId: {
        type: Schema.Types.ObjectId,
        required: true,
        index: true
    },
    
    // === ACCIÓN ===
    action: {
        type: String,
        required: true,
        enum: ['create', 'update', 'delete', 'login', 'logout', 'access', 'export', 'import'],
        index: true
    },
    
    // === USUARIO ===
    user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    // === TIMESTAMP ===
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    
    // === IP ===
    ip: { type: String, default: '' },
    
    // === DETALLES ===
    details: { type: Schema.Types.Mixed, default: {} },
    previousState: { type: Schema.Types.Mixed, default: null },
    newState: { type: Schema.Types.Mixed, default: null },
    description: { type: String, default: '' },
    metadata: {
        userAgent: String,
        endpoint: String,
        method: String,
        statusCode: Number
    }
}, {
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Static para registrar evento
eventSchema.statics.log = async function(data, options = {}) {
    const event = new this(data);
    return event.save(options);
};

// Static para eventos por entidad
eventSchema.statics.findByEntity = function(entity, entityId, tenantId) {
    return this.find({ entity, entityId, tenantId })
        .populate('user', 'firstName lastName')
        .sort({ timestamp: -1 });
};

// Static para eventos recientes
eventSchema.statics.findRecent = function(tenantId, limit = 50) {
    return this.find({ tenantId })
        .populate('user', 'firstName lastName')
        .sort({ timestamp: -1 })
        .limit(limit);
};

// Actividad por día
eventSchema.statics.getActivityByDay = async function(tenantId, date) {
    const safeTenantId = toObjectId(tenantId, 'tenantId');

    let targetDate;
    if (date) {
        targetDate = new Date(date);
        if (isNaN(targetDate.getTime())) {
            throw new ValidationError('Fecha inválida');
        }
    } else {
        targetDate = new Date();
    }

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    return this.find({
        tenantId: safeTenantId,
        timestamp: { $gte: startOfDay, $lte: endOfDay }
    })
        .populate('user', 'firstName lastName')
        .sort({ timestamp: -1 });
};

// Índices
eventSchema.index({ tenantId: 1, entity: 1, entityId: 1, timestamp: -1 });
eventSchema.index({ tenantId: 1, user: 1, timestamp: -1 });
eventSchema.index({ tenantId: 1, timestamp: -1 });

const Event = mongoose.model('Event', eventSchema);

module.exports = Event;