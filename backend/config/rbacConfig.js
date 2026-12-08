/**
 * GProA - RBAC Configuration
 * backend/config/rbacConfig.js
 */

// Roles disponibles
const ROLES = {
    ADMIN: 'admin',
    SUPERVISOR: 'supervisor',
    WAREHOUSE: 'warehouse',
    SELLER: 'seller',
    AUDITOR: 'auditor'
};

// Permisos por rol
const PERMISSIONS = {
    [ROLES.ADMIN]: {
        users: ['create', 'read', 'update', 'delete'],
        inventory: ['create', 'read', 'update', 'delete'],
        sales: ['create', 'read', 'update', 'delete'],
        warehouse: ['create', 'read', 'update', 'delete'],
        reports: ['create', 'read', 'update', 'delete'],
        dashboard: ['read'],
        system: ['read', 'update'],
        alerts: ['create', 'read', 'update', 'delete'],
        analytics: ['create', 'read', 'update', 'delete']
    },
    [ROLES.SUPERVISOR]: {
        users: ['read'],
        inventory: ['create', 'read', 'update'],
        sales: ['create', 'read', 'update'],
        warehouse: ['create', 'read', 'update'],
        reports: ['create', 'read'],
        dashboard: ['read'],
        system: ['read'],
        alerts: ['read', 'update'],
        analytics: ['read', 'create']
    },
    [ROLES.WAREHOUSE]: {
        inventory: ['create', 'read', 'update'],
        warehouse: ['create', 'read', 'update'],
        reports: ['read'],
        dashboard: ['read'],
        system: ['read'],
        alerts: ['read', 'update'],
        analytics: []
    },
    [ROLES.SELLER]: {
        sales: ['create', 'read'],
        inventory: ['read'],
        dashboard: ['read'],
        system: ['read'],
        alerts: ['read'],
        analytics: []
    },
    [ROLES.AUDITOR]: {
        users: ['read'],
        inventory: ['read'],
        sales: ['read'],
        warehouse: ['read'],
        reports: ['read'],
        dashboard: ['read'],
        system: ['read'],
        alerts: ['read'],
        analytics: ['read']
    }
};

// Mapeo de prefijos de ruta a recursos
const RESOURCE_PREFIXES = [
    { prefix: '/api/inventory', resource: 'inventory' },
    { prefix: '/api/sales', resource: 'sales' },
    { prefix: '/api/warehouse', resource: 'warehouse' },
    { prefix: '/api/users', resource: 'users' },
    { prefix: '/api/reports', resource: 'reports' },
    { prefix: '/api/export', resource: 'reports' },
    { prefix: '/api/dashboard', resource: 'dashboard' },
    { prefix: '/api/alerts', resource: 'alerts' },
    { prefix: '/api/ai-analytics', resource: 'analytics' },
    { prefix: '/api/metrics', resource: 'system' },
    { prefix: '/api/health', resource: 'system' },
    { prefix: '/api/status', resource: 'system' },
    { prefix: '/api/ping', resource: 'system' }
];

// Verificar permiso
const hasPermission = (role, resource, action) => {
    const rolePermissions = PERMISSIONS[role];
    if (!rolePermissions) return false;

    const resourcePermissions = rolePermissions[resource];
    if (!resourcePermissions) return false;

    return resourcePermissions.includes(action);
};

// Obtener acción del método HTTP
const getActionFromMethod = (method) => {
    const methodActions = {
        GET: 'read',
        POST: 'create',
        PUT: 'update',
        PATCH: 'update',
        DELETE: 'delete'
    };
    return methodActions[method] || 'read';
};

// Resolver recurso por prefijo de ruta montada (fail-closed)
const resolveResource = (path) => {
    if (!path) return null;
    let cleanPath = path.split('?')[0];
    while (cleanPath.endsWith('/') && cleanPath.length > 1) {
        cleanPath = cleanPath.slice(0, -1);
    }
    for (const { prefix, resource } of RESOURCE_PREFIXES) {
        if (cleanPath === prefix || cleanPath.startsWith(prefix + '/')) {
            return resource;
        }
    }
    return null;
};

// Verificar acceso a endpoint (fail-closed: sin recurso = false)
const canAccessEndpoint = (role, method, path) => {
    const resource = resolveResource(path);
    if (!resource) {
        return false;
    }
    const action = getActionFromMethod(method);
    return hasPermission(role, resource, action);
};

// Obtener permisos del rol
const getRolePermissions = (role) => {
    return PERMISSIONS[role] || {};
};

// Obtener todos los roles
const getAllRoles = () => {
    return Object.values(ROLES);
};

module.exports = {
    ROLES,
    PERMISSIONS,
    RESOURCE_PREFIXES,
    hasPermission,
    canAccessEndpoint,
    resolveResource,
    getRolePermissions,
    getAllRoles
};
