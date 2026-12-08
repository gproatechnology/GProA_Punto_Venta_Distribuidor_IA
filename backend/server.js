/**
 * GProA - Sistema de Punto de Venta Distribuidor IA
 * server.js - Servidor principal Express (Enterprise)
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

// Importar conexión a MongoDB
const { connectDB, closeDB } = require('./models/db');

// Importar middlewares
const {
    handleError,
    notFound,
    requestLogger,
    sanitizeInput,
    corsMiddleware,
    rateLimitMiddleware
} = require('./middlewares/errorMiddleware');
const { authenticate, rbacMiddleware } = require('./middlewares/authMiddleware');
const { validateTenant } = require('./middlewares/tenantMiddleware');
const { auditMiddleware } = require('./middlewares/auditMiddleware');

// Importar rutas
const inventoryRoutes = require('./routes/inventoryRoutes');
const salesRoutes = require('./routes/salesRoutes');
const usersRoutes = require('./routes/usersRoutes');
const authRoutes = require('./routes/authRoutes');
const warehouseRoutes = require('./routes/warehouseRoutes');
const reportsRoutes = require('./routes/reportsRoutes');
const aiAnalyticsRoutes = require('./routes/aiAnalyticsRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const systemRoutes = require('./routes/systemRoutes');
const alertRoutes = require('./routes/alertRoutes');
const exportRoutes = require('./routes/exportRoutes');

// Swagger
const swaggerUi = require('swagger-ui-express');
const { swaggerSpec } = require('./config/swaggerConfig');

// Inicializar aplicación
const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// ============ MIDDLEWARE ============
app.use(corsMiddleware);
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(sanitizeInput);
app.use(rateLimitMiddleware({ windowMs: 60000, maxRequests: 100 }));
app.use(auditMiddleware);

// Logger
app.use(requestLogger);

// ============ RUTAS ESTÁTICAS ============
app.use(express.static(path.join(__dirname, '../frontend')));

// ============ RUTAS PÚBLICAS (sin JWT) ============
app.use('/api', systemRoutes);
app.use('/api/auth', authRoutes);

// ============ RUTA RAÍZ ============
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ============ RUTAS PROTEGIDAS (auth + tenant + RBAC) ============
const protected = [authenticate, validateTenant, rbacMiddleware];

app.use('/api/inventory', protected, inventoryRoutes);
app.use('/api/sales', protected, salesRoutes);
app.use('/api/users', protected, usersRoutes);
app.use('/api/warehouse', protected, warehouseRoutes);
app.use('/api/reports', protected, reportsRoutes);
app.use('/api/ai-analytics', protected, aiAnalyticsRoutes);
app.use('/api/dashboard', protected, dashboardRoutes);
app.use('/api/alerts', protected, alertRoutes);
app.use('/api/export', protected, exportRoutes);


// ============ MANEJO DE ERRORES ============
app.use(notFound);
app.use(handleError);

// ============ INICIAR SERVIDOR ============
const startServer = async () => {
    try {
        await connectDB();

        const server = app.listen(PORT, () => {
            console.log('\n========================================');
            console.log('?? GProA Sistema de Punto de Venta');
            console.log('?? Versión 1.0.0 - Enterprise');
            console.log('========================================');
            console.log(`? Servidor corriendo en puerto ${PORT}`);
            console.log(`?? Ambiente: ${NODE_ENV}`);
            console.log(`?? URL: http://localhost:${PORT}`);
            console.log(`?? Health Check: http://localhost:${PORT}/api/health`);
            console.log(`?? Dashboard: http://localhost:${PORT}/api/dashboard/metrics`);
            console.log('========================================\n');
        });

        return server;
    } catch (error) {
        console.error('Error al iniciar servidor:', error);
        process.exit(1);
    }
};

startServer();

// ============ GRACEFUL SHUTDOWN ============
process.on('SIGTERM', async () => {
    console.log('SIGTERM: Cerrando servidor...');
    await closeDB();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT: Cerrando servidor...');
    await closeDB();
    process.exit(0);
});

// ============ EXCEPCIONES ============
process.on('uncaughtException', (error) => {
    console.error('Excepción no capturada:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Promesa rechazada:', reason);
});

module.exports = app;
