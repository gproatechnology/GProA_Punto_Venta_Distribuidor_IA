/**
 * GProA - Rutas de Autenticación
 * backend/routes/authRoutes.js
 *
 * POST /api/auth/login  (público)
 * POST /api/auth/register (protegido: authenticate + validateTenant + authorize ADMIN)
 * GET  /api/auth/me     (protegido: authenticate + validateTenant)
 */

const express = require('express');
const router = express.Router();
const authService = require('../services/authService');
const { asyncHandler, ValidationError } = require('../utils/errors');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { validateTenant } = require('../middlewares/tenantMiddleware');
const { validate } = require('../utils/validator');
const { ROLES } = require('../config/rbacConfig');

// POST /api/auth/login - público, x-tenant-id opcional
router.post('/login',
    validate({
        email: { required: true, type: 'email' },
        password: { required: true, type: 'string', min: 1 }
    }),
    asyncHandler(async (req, res) => {
        const { email, password } = req.body;
        const tenantId = req.headers['x-tenant-id'] || null;
        const { token, user } = await authService.login(email, password, tenantId);
        res.json({
            status: 'success',
            message: 'Inicio de sesión exitoso',
            data: { token, user }
        });
    })
);

// POST /api/auth/register - protegido, solo ADMIN
router.post('/register',
    authenticate,
    validateTenant,
    authorize('admin'),
    validate({
        email: { required: true, type: 'email' },
        password: { required: true, type: 'string', min: 6 },
        role: { required: false, enum: Object.values(ROLES) }
    }),
    asyncHandler(async (req, res) => {
        const { tenantId } = req;
        const { email, firstName, lastName, phone, department, password, role, status } = req.body;
        const user = await authService.register(tenantId, {
            email, firstName, lastName, phone, department, password, role, status
        }, req.user.id);
        res.status(201).json({
            status: 'success',
            message: 'Usuario registrado exitosamente',
            data: user
        });
    })
);

// GET /api/auth/me - perfil del usuario autenticado
router.get('/me',
    authenticate,
    validateTenant,
    asyncHandler(async (req, res) => {
        const profile = await authService.getProfile(req.tenantId, req.user.id);
        res.json({
            status: 'success',
            message: 'Perfil obtenido',
            data: profile
        });
    })
);

module.exports = router;
