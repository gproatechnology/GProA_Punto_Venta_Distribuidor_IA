/**
 * GProA - Servicio de Autenticación
 * backend/services/authService.js
 *
 * Lógica de negocio de auth: login, register, getProfile.
 * JWT HS256 con jwt-simple. Multitenant seguro.
 */

const mongoose = require('mongoose');
const jwt = require('jwt-simple');
const User = require('../models/User');
const Event = require('../models/Event');
const {
    ValidationError,
    ConflictError,
    NotFoundError,
    UnauthorizedError
} = require('../utils/errors');
const { toObjectId, STATUS, ROLES } = require('../utils/validator');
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

const calcExpSeconds = (expireStr = '7d') => {
    if (typeof expireStr === 'number' && Number.isFinite(expireStr)) {
        return Math.floor(expireStr);
    }
    const s = String(expireStr).trim();
    const match = /^(\d+)([smhd]?)$/i.exec(s);
    if (!match) {
        return 7 * 24 * 60 * 60;
    }
    const value = parseInt(match[1], 10);
    const unit = (match[2] || 'd').toLowerCase();
    const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * (multipliers[unit] || 86400);
};

const omitSensitive = (user) => {
    const obj = user.toObject ? user.toObject() : user;
    delete obj.password;
    delete obj.resetPasswordToken;
    delete obj.resetPasswordExpires;
    return obj;
};

const login = async (email, password, tenantId = null) => {
    const normalizedEmail = String(email).toLowerCase().trim();

    let user;
    let safeTenantId = null;

    if (tenantId) {
        safeTenantId = toObjectId(tenantId, 'tenantId');
        user = await User.findOne({
            email: normalizedEmail,
            tenantId: safeTenantId,
            isDeleted: false
        });
        if (!user) {
            throw new UnauthorizedError('Credenciales inválidas');
        }
    } else {
        const users = await User.find({ email: normalizedEmail, isDeleted: false });
        if (users.length === 0) {
            throw new UnauthorizedError('Credenciales inválidas');
        }
        const tenants = new Set(users.map(u => String(u.tenantId)));
        if (tenants.size > 1) {
            throw new ValidationError('Se requiere x-tenant-id para identificar la empresa');
        }
        user = users[0];
        safeTenantId = user.tenantId;
    }

    if (![STATUS.COMPLETED, STATUS.APPROVED].includes(user.status)) {
        throw new UnauthorizedError('Usuario inactivo o pendiente de activación');
    }

    const passwordValid = await user.comparePassword(password);
    if (!passwordValid) {
        throw new UnauthorizedError('Credenciales inválidas');
    }

    user.lastLogin = new Date();
    await user.save();

    await Event.log({
        tenantId: user.tenantId,
        entity: 'user',
        entityId: user._id,
        action: 'login',
        user: user._id,
        description: `Inicio de sesión: ${user.email}`
    });

    const now = Math.floor(Date.now() / 1000);
    const payload = {
        sub: String(user._id),
        tenantId: String(user.tenantId),
        role: user.role,
        email: user.email,
        iat: now,
        exp: now + calcExpSeconds()
    };
    const token = jwt.encode(payload, getJwtSecret(), 'HS256');

    return { token, user: omitSensitive(user) };
};

const register = async (tenantId, data, createdByUserId) => {
    const safeTenantId = toObjectId(tenantId, 'tenantId');

    const existing = await User.findOne({
        email: String(data.email).toLowerCase().trim(),
        tenantId: safeTenantId,
        isDeleted: false
    });
    if (existing) {
        throw new ConflictError('Ya existe un usuario activo con ese email en este tenant');
    }

    const user = new User({
        tenantId: safeTenantId,
        email: String(data.email).toLowerCase().trim(),
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone || '',
        department: data.department || '',
        password: data.password,
        role: data.role || ROLES.SELLER,
        status: data.status || STATUS.COMPLETED
    });
    await user.save();

    await Event.log({
        tenantId: safeTenantId,
        entity: 'user',
        entityId: user._id,
        action: 'create',
        user: createdByUserId,
        description: 'Usuario registrado'
    });

    return omitSensitive(user);
};

const getProfile = async (tenantId, userId) => {
    const user = await User.findOne({
        _id: toObjectId(userId, 'userId'),
        tenantId: toObjectId(tenantId, 'tenantId'),
        isDeleted: false
    }).select('-password');
    if (!user) {
        throw new NotFoundError('Usuario', userId);
    }
    return omitSensitive(user);
};

module.exports = {
    login,
    register,
    getProfile,
    getJwtSecret,
    calcExpSeconds
};
