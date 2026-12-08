/**
 * GProA - Error Middleware
 * backend/middlewares/errorMiddleware.js
 */

const logger = require('../utils/logger');
const { errorHandler } = require('../utils/errors');

const isDangerousKey = (key) => {
    return key.startsWith('$') || key.includes('.');
};

const sanitizeValue = (value) => {
    if (Array.isArray(value)) {
        return value.map(sanitizeValue);
    }
    if (value !== null && typeof value === 'object') {
        const cleaned = {};
        for (const [key, val] of Object.entries(value)) {
            if (isDangerousKey(key)) continue;
            cleaned[key] = sanitizeValue(val);
        }
        return cleaned;
    }
    if (typeof value === 'string') {
        return value.trim();
    }
    return value;
};

const sanitizeInput = (req, res, next) => {
    const sanitizeObject = (obj, preservePassword) => {
        if (!obj || typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) {
            return obj.map((item, i) => sanitizeObject(item, preservePassword));
        }
        const cleaned = {};
        for (const [key, value] of Object.entries(obj)) {
            if (isDangerousKey(key)) continue;
            if (key === 'password') {
                cleaned[key] = value;
                continue;
            }
            cleaned[key] = sanitizeValue(value);
        }
        return cleaned;
    };

    if (req.body && typeof req.body === 'object') {
        req.body = sanitizeObject(req.body, true);
    }
    if (req.query && typeof req.query === 'object') {
        req.query = sanitizeObject(req.query, false);
    }
    if (req.params && typeof req.params === 'object') {
        req.params = sanitizeObject(req.params, false);
    }
    next();
};

const handleError = (err, req, res, next) => {
    errorHandler(err, req, res, next);
};

const notFound = (req, res) => {
    logger.warn('Ruta no encontrada', { path: req.path, method: req.method });

    res.status(404).json({
        status: 'error',
        code: 'NOT_FOUND',
        message: `Ruta ${req.path} no encontrada`,
        method: req.method
    });
};

const requestLogger = (req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - start;
        const log = {
            method: req.method,
            path: req.path,
            status: res.statusCode,
            duration: `${duration}ms`,
            ip: req.ip
        };

        if (res.statusCode >= 500) {
            logger.error('Request error', log);
        } else if (res.statusCode >= 400) {
            logger.warn('Request warning', log);
        } else {
            logger.http('Request', log);
        }
    });

    next();
};

const corsMiddleware = (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Tenant-ID');

    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }

    next();
};

const rateLimit = new Map();

const rateLimitMiddleware = (options = {}) => {
    const { windowMs = 60000, maxRequests = 100 } = options;

    return (req, res, next) => {
        const key = req.ip || req.connection.remoteAddress;
        const now = Date.now();

        if (!rateLimit.has(key)) {
            rateLimit.set(key, { count: 1, reset: now + windowMs });
            return next();
        }

        const record = rateLimit.get(key);

        if (now > record.reset) {
            record.count = 1;
            record.reset = now + windowMs;
            return next();
        }

        if (record.count >= maxRequests) {
            logger.warn('Rate limit excedido', { ip: key });
            return res.status(429).json({
                status: 'error',
                code: 'RATE_LIMIT',
                message: 'Demasiadas solicitudes. Intenta más tarde.'
            });
        }

        record.count++;
        next();
    };
};

setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimit.entries()) {
        if (now > record.reset) {
            rateLimit.delete(key);
        }
    }
}, 300000);

module.exports = {
    handleError,
    notFound,
    requestLogger,
    sanitizeInput,
    corsMiddleware,
    rateLimitMiddleware
};
