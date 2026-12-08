/**
 * GProA - Auth Middleware
 * backend/middlewares/authMiddleware.js
 *
 * Middleware de autenticación JWT real con RBAC y tenant.
 */

const jwt = require('jwt-simple');
const User = require('../models/User');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');
const { toObjectId, STATUS, ROLES } = require('../utils/validator');
const { canAccessEndpoint } = require('../config/rbacConfig');
const logger = require('../utils/logger');

const DEV_FALLBACK_SECRET = 'gproa-dev-fallback-secret-do-not-use-in-production';

const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('JWT_SECRET no definido en producción');
        }
        logger.warn('JWT_SECRET no definido, usando fallback de desarrollo');
        return DEV_FALLBACK_SECRET;
    }
    return secret;
};

const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'] || '';
        const token = authHeader.replace(/^Bearer\s+/i, '') || req.headers['x-auth-token'];
        if (!token) {
            return next(new UnauthorizedError('Token de autenticación requerido'));
        }

        const decoded = jwt.decode(token, getJwtSecret(), false, 'HS256');
        if (!decoded || !decoded.sub || !decoded.tenantId) {
            return next(new UnauthorizedError('Token inválido o expirado'));
        }

        const userId = toObjectId(decoded.sub, 'sub');
        const tenantId = toObjectId(decoded.tenantId, 'tenantId');

        const user = await User.findOne({ _id: userId, tenantId, isDeleted: false }).select('-password');
        if (!user) {
            return next(new UnauthorizedError('Usuario no válido o inactivo'));
        }
        if (![STATUS.COMPLETED, STATUS.APPROVED].includes(user.status)) {
            return next(new UnauthorizedError('Usuario no válido o inactivo'));
        }

        req.user = {
            id: user._id,
            _id: user._id,
            email: user.email,
            role: user.role,
            tenantId: user.tenantId,
            permissions: user.permissions || []
        };
        req.tenantId = user.tenantId;
        next();
    } catch (err) {
        if (err instanceof UnauthorizedError) {
            return next(err);
        }
        return next(new UnauthorizedError('Token inválido o expirado'));
    }
};

const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(new UnauthorizedError());
        }
        if (!allowedRoles.includes(req.user.role)) {
            logger.warn('Acceso denegado', {
                user: req.user.id,
                role: req.user.role,
                required: allowedRoles
            });
            return next(new ForbiddenError('No tienes permiso para esta acción'));
        }
        next();
    };
};

const checkPermission = (permission) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(new UnauthorizedError());
        }
        const permissions = req.user.permissions || [];
        if (req.user.role === ROLES.ADMIN || permissions.includes('*')) {
            return next();
        }
        if (!permissions.includes(permission)) {
            logger.warn('Permiso denegado', {
                user: req.user.id,
                permission
            });
            return next(new ForbiddenError(`Permiso requerido: ${permission}`));
        }
        next();
    };
};

const rbacMiddleware = (req, res, next) => {
    if (!req.user) {
        return next(new UnauthorizedError());
    }
    const fullPath = `${req.baseUrl || ''}${req.path || ''}`;
    const hasAccess = canAccessEndpoint(req.user.role, req.method, fullPath);
    if (!hasAccess) {
        logger.warn('Acceso denegado por RBAC', {
            user: req.user.id,
            role: req.user.role,
            method: req.method,
            path: fullPath
        });
        return next(new ForbiddenError('No tienes permiso para acceder a este endpoint'));
    }
    next();
};

const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'] || '';
        const token = authHeader.replace(/^Bearer\s+/i, '') || req.headers['x-auth-token'];
        if (!token) {
            return next();
        }
        const decoded = jwt.decode(token, getJwtSecret(), false, 'HS256');
        if (!decoded || !decoded.sub || !decoded.tenantId) {
            return next();
        }
        const userId = toObjectId(decoded.sub, 'sub');
        const tenantId = toObjectId(decoded.tenantId, 'tenantId');
        const user = await User.findOne({ _id: userId, tenantId, isDeleted: false }).select('-password');
        if (!user || ![STATUS.COMPLETED, STATUS.APPROVED].includes(user.status)) {
            return next();
        }
        req.user = {
            id: user._id,
            _id: user._id,
            email: user.email,
            role: user.role,
            tenantId: user.tenantId,
            permissions: user.permissions || []
        };
        req.tenantId = user.tenantId;
        next();
    } catch (err) {
        return next();
    }
};

module.exports = {
    authenticate,
    authorize,
    checkPermission,
    optionalAuth,
    rbacMiddleware
};
