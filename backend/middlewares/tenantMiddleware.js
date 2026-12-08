/**
 * GProA - Tenant Middleware
 * backend/middlewares/tenantMiddleware.js
 *
 * Aislamiento seguro de tenant. Regla de oro anti-IDOR:
 * en rutas autenticadas, el tenantId autoritativo es req.user.tenantId.
 */

const logger = require('../utils/logger');
const { TenantError } = require('../utils/errors');
const { toObjectId } = require('../utils/validator');

const extractTenant = (req, res, next) => {
    try {
        if (req.user) {
            req.tenantId = req.user.tenantId;
            const clientTenantId =
                req.headers['x-tenant-id'] ||
                req.query.tenantId ||
                req.body.tenantId;
            if (clientTenantId) {
                const safeClientTenantId = toObjectId(clientTenantId, 'tenantId');
                if (String(safeClientTenantId) !== String(req.user.tenantId)) {
                    logger.warn('Intento de acceso IDOR a tenant diferente', {
                        user: req.user.id,
                        userTenant: String(req.user.tenantId),
                        requestedTenant: String(clientTenantId)
                    });
                    return next(new TenantError('No tienes acceso a este tenant'));
                }
            }
        } else {
            const clientTenantId =
                req.headers['x-tenant-id'] ||
                req.query.tenantId ||
                req.body.tenantId;
            if (clientTenantId) {
                try {
                    req.tenantId = toObjectId(clientTenantId, 'tenantId');
                } catch (err) {
                    req.tenantId = clientTenantId;
                }
            }
        }
        next();
    } catch (err) {
        next(new TenantError('Tenant ID inválido'));
    }
};

const validateTenant = (req, res, next) => {
    if (!req.tenantId) {
        return next(new TenantError('Tenant ID es requerido'));
    }
    try {
        req.tenantId = toObjectId(req.tenantId, 'tenantId');
    } catch (err) {
        return next(new TenantError('Tenant ID es requerido'));
    }
    next();
};

module.exports = {
    extractTenant,
    validateTenant
};
