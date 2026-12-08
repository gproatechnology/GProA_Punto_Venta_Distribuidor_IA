const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Event = require('../models/Event');
const { asyncHandler, NotFoundError, ConflictError } = require('../utils/errors');
const { validate, toObjectId, STATUS, ROLES } = require('../utils/validator');
const { PERMISSIONS } = require('../config/rbacConfig');

// GET - Obtener todos los usuarios del tenant
router.get('/', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const users = await User.find({ tenantId, isDeleted: false })
        .select('-password')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

    const total = await User.countDocuments({ tenantId, isDeleted: false });

    res.json({
        status: 'success',
        message: 'Usuarios obtenidos',
        data: users,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
}));

// GET - Obtener usuario por ID
router.get('/:id', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const userId = toObjectId(req.params.id, 'userId');

    const user = await User.findOne({ _id: userId, tenantId, isDeleted: false }).select('-password');
    if (!user) throw new NotFoundError('Usuario', req.params.id);

    res.json({
        status: 'success',
        message: 'Usuario obtenido',
        data: user
    });
}));

// POST - Crear nuevo usuario
router.post('/',
    validate({
        email: { required: true, type: 'email' },
        firstName: { required: true, type: 'string' },
        lastName: { required: true, type: 'string' },
        password: { required: true, type: 'string' },
        role: { type: 'string', enum: Object.values(ROLES) }
    }),
    asyncHandler(async (req, res) => {
        const tenantId = req.tenantId;
        const currentUserId = req.user.id;
        const { email, firstName, lastName, password, role, phone, department } = req.body;

        const existing = await User.findOne({ tenantId, email, isDeleted: false });
        if (existing) throw new ConflictError('El email ya esta registrado en este tenant');

        const user = new User({
            tenantId,
            email,
            firstName,
            lastName,
            password,
            role: role || ROLES.SELLER,
            phone: phone || '',
            department: department || '',
            status: STATUS.PENDING,
            createdBy: currentUserId
        });

        await user.save();

        await Event.log({
            tenantId,
            entity: 'user',
            entityId: user._id,
            action: 'create',
            user: currentUserId,
            newState: user.toObject(),
            description: 'Usuario ' + email + ' creado'
        });

        res.status(201).json({
            status: 'success',
            message: 'Usuario creado exitosamente',
            data: user.toObject()
        });
    }));

// PUT - Actualizar usuario
router.put('/:id',
    validate({
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        phone: { type: 'string' },
        department: { type: 'string' },
        role: { type: 'string', enum: Object.values(ROLES) },
        status: { type: 'string', enum: Object.values(STATUS) }
    }),
    asyncHandler(async (req, res) => {
        const tenantId = req.tenantId;
        const userId = toObjectId(req.params.id, 'userId');
        const currentUserId = req.user.id;

        const user = await User.findOne({ _id: userId, tenantId, isDeleted: false });
        if (!user) throw new NotFoundError('Usuario', req.params.id);

        const { firstName, lastName, phone, department, role, status } = req.body;
        if (firstName !== undefined) user.firstName = firstName;
        if (lastName !== undefined) user.lastName = lastName;
        if (phone !== undefined) user.phone = phone;
        if (department !== undefined) user.department = department;
        if (role !== undefined) user.role = role;
        if (status !== undefined) user.status = status;

        await user.save();

        await Event.log({
            tenantId,
            entity: 'user',
            entityId: user._id,
            action: 'update',
            user: currentUserId,
            description: 'Usuario ' + user.email + ' actualizado'
        });

        res.json({
            status: 'success',
            message: 'Usuario actualizado',
            data: user.toObject()
        });
    }));

// DELETE - Soft delete usuario
router.delete('/:id', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const userId = toObjectId(req.params.id, 'userId');
    const currentUserId = req.user.id;

    const user = await User.findOne({ _id: userId, tenantId, isDeleted: false });
    if (!user) throw new NotFoundError('Usuario', req.params.id);

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.deletedBy = currentUserId;
    await user.save();

    await Event.log({
        tenantId,
        entity: 'user',
        entityId: user._id,
        action: 'delete',
        user: currentUserId,
        description: 'Usuario ' + user.email + ' eliminado'
    });

    res.json({
        status: 'success',
        message: 'Usuario eliminado',
        data: { id: userId }
    });
}));

// GET - Obtener roles disponibles
router.get('/roles/list', asyncHandler(async (req, res) => {
    const roles = Object.entries(ROLES).map(([key, value]) => ({
        id: value,
        name: key.charAt(0).toUpperCase() + key.slice(1).toLowerCase(),
        permissions: PERMISSIONS[value] || {}
    }));

    res.json({
        status: 'success',
        message: 'Roles obtenidos',
        data: roles
    });
}));

// GET - Obtener permisos
router.get('/permissions/list', asyncHandler(async (req, res) => {
    res.json({
        status: 'success',
        message: 'Permisos obtenidos',
        data: PERMISSIONS
    });
}));

// POST - Crear nuevo rol (placeholder)
router.post('/roles', asyncHandler(async (req, res) => {
    res.status(201).json({
        status: 'success',
        message: 'Endpoint de creacion de rol no implementado (usa rbacConfig)',
        data: null
    });
}));

// GET - Obtener actividad de usuario
router.get('/:id/activity', asyncHandler(async (req, res) => {
    const tenantId = req.tenantId;
    const userId = toObjectId(req.params.id, 'userId');

    const events = await Event.findByEntity('user', userId, tenantId);

    res.json({
        status: 'success',
        message: 'Actividad de usuario obtenida',
        data: events
    });
}));

module.exports = router;
