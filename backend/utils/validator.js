/**
 * GProA - Validador
 * backend/utils/validator.js
 */

const mongoose = require('mongoose');
const validator = require('validator');
const { ROLES } = require('../config/rbacConfig');
const { ValidationError } = require('./errors');

// Estados permitidos
const STATUS = {
    PENDING: 'PENDING',
    APPROVED: 'APPROVED',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    REVERSED: 'REVERSED'
};

const PRODUCT_STATUS = {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    DISCONTINUED: 'discontinued'
};

const MOVEMENT_TYPES = {
    ENTRADA: 'entrada',
    SALIDA: 'salida',
    TRANSFERENCIA: 'transferencia',
    AJUSTE: 'ajuste',
    DEVOLUCION: 'devolucion'
};

// Validadores específicos
const validators = {
    isValidSKU: (sku) => {
        if (!sku || typeof sku !== 'string') return false;
        return /^[A-Z]{3}-[\d]{3,6}$/.test(sku.toUpperCase());
    },

    isValidEmail: (email) => {
        return validator.isEmail(email);
    },

    isValidPhone: (phone) => {
        if (!phone) return true;
        return validator.isMobilePhone(phone, 'any');
    },

    isValidStatus: (status) => {
        return Object.values(STATUS).includes(status);
    },

    isValidMovementType: (type) => {
        return Object.values(MOVEMENT_TYPES).includes(type);
    },

    isValidRole: (role) => {
        return Object.values(ROLES).includes(role);
    },

    isValidQuantity: (quantity) => {
        return validator.isInt(String(quantity), { min: 1 });
    },

    isValidPrice: (price) => {
        return validator.isFloat(String(price), { min: 0 });
    },

    isValidObjectId: (id) => {
        if (!id) return false;
        return validator.isMongoId(String(id));
    }
};

// Sanitizadores
const sanitizers = {
    sanitizeSKU: (sku) => {
        if (!sku) return '';
        return String(sku).toUpperCase().trim();
    },

    sanitizeEmail: (email) => {
        if (!email) return '';
        return validator.normalizeEmail(String(email).toLowerCase().trim());
    },

    sanitizeText: (text) => {
        if (!text) return '';
        return String(text).trim();
    },

    sanitizeNumber: (num) => {
        return parseFloat(num) || 0;
    }
};

// Middleware de validación
const validate = (schema) => {
    return (req, res, next) => {
        const errors = [];

        for (const [field, rules] of Object.entries(schema)) {
            const value = req.body[field];

            const isEmpty = value === undefined || value === null || value === '';

            if (rules.required && isEmpty) {
                errors.push({ field, message: `${field} es requerido` });
                continue;
            }

            if (isEmpty) continue;

            if (rules.type === 'string' && typeof value !== 'string') {
                errors.push({ field, message: `${field} debe ser una cadena de texto` });
            }

            if (rules.type === 'email' && !validators.isValidEmail(value)) {
                errors.push({ field, message: `${field} debe ser un email válido` });
            }

            if (rules.type === 'number') {
                if (!(typeof value === 'number' && Number.isFinite(value))) {
                    errors.push({ field, message: `${field} debe ser un número válido` });
                }
            }

            if (rules.type === 'boolean' && typeof value !== 'boolean') {
                errors.push({ field, message: `${field} debe ser un booleano` });
            }

            if (rules.type === 'array') {
                if (!Array.isArray(value)) {
                    errors.push({ field, message: `${field} debe ser un arreglo` });
                } else if (rules.minLength !== undefined && value.length < rules.minLength) {
                    errors.push({ field, message: `${field} debe tener al menos ${rules.minLength} elementos` });
                }
            }

            if (rules.type === 'date') {
                if (isNaN(new Date(value).getTime())) {
                    errors.push({ field, message: `${field} debe ser una fecha válida` });
                }
            }

            if (rules.type === 'sku' && !validators.isValidSKU(value)) {
                errors.push({ field, message: `${field} debe tener formato SKU (XXX-000)` });
            }

            if (rules.type === 'quantity' && !validators.isValidQuantity(value)) {
                errors.push({ field, message: `${field} debe ser mayor a 0` });
            }

            if (rules.type === 'price' && !validators.isValidPrice(value)) {
                errors.push({ field, message: `${field} debe ser un precio válido` });
            }

            if (rules.type === 'objectId' && !validators.isValidObjectId(value)) {
                errors.push({ field, message: `${field} debe ser un ID válido` });
            }

            if (rules.enum && !rules.enum.includes(value)) {
                errors.push({ field, message: `${field} debe ser uno de: ${rules.enum.join(', ')}` });
            }

            if (rules.min !== undefined && typeof value === 'number' && value < rules.min) {
                errors.push({ field, message: `${field} debe ser mayor o igual a ${rules.min}` });
            }

            if (rules.max !== undefined && typeof value === 'number' && value > rules.max) {
                errors.push({ field, message: `${field} debe ser menor o igual a ${rules.max}` });
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                status: 'error',
                code: 'VALIDATION_ERROR',
                errors
            });
        }

        next();
    };
};

const toObjectId = (id, label = 'ID') => {
    if (id instanceof mongoose.Types.ObjectId) return id;
    if (typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id)) {
        return new mongoose.Types.ObjectId(id);
    }
    throw new ValidationError(`${label} inválido: ${id}`);
};

module.exports = {
    STATUS,
    PRODUCT_STATUS,
    MOVEMENT_TYPES,
    ROLES,
    validators,
    sanitizers,
    validate,
    toObjectId
};
