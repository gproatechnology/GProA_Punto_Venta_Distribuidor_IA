# Domain Design Document - User

---

## 1. Responsabilidades del Dominio

- Gestión de usuarios
- Roles y permisos (RBAC)
- Sesiones activas
- Autenticación y autorización
- Perfiles de usuario

---

## 2. Entidades

### User
- **user_id** (PK)
- **tenantId** (FK) - Multiempresa
- **email** - Único por tenant
- **username** - Único por tenant
- **password_hash**
- **full_name**
- **phone**
- **status** - ACTIVO/INACTIVO/SUSPENDIDO
- **isDeleted**
- **deletedAt**
- **deletedBy**

### Role
- **role_id** (PK)
- **tenantId** (FK) - Null para roles globales
- **name** - ADMIN/SUPERVISOR/WAREHOUSE/SELLER/AUDITOR
- **description**
- **is_global** - Boolean (roles predefinidos)

### Permission
- **permission_id** (PK)
- **role_id** (FK)
- **resource** - products/sales/warehouse/users
- **action** - CREATE/READ/UPDATE/DELETE/*
- **scope** - ALL/OWN_TENANT

### Session
- **session_id** (PK)
- **tenantId** (FK)
- **user_id** (FK)
- **token_hash**
- **ip_address**
- **user_agent**
- **created_at**
- **expires_at**
- **revoked_at**

### UserProfile
- **profile_id** (PK)
- **user_id** (FK)
- **warehouse_id** (FK) - Opcional, para roles WAREHOUSE
- **preferences** - JSON
- **last_login**

---

## 3. Value Objects

### Credentials
- email/username + password

### Token
- access_token + refresh_token + expires_in

### RoleAssignment
- user_id + role_id

---

## 4. Eventos del Dominio

| Evento | Trigger | Payload clave |
|--------|---------|---------------|
| USER_CREATED | Alta usuario | user_id, email, tenantId |
| USER_UPDATED | Modificación | user_id, changed_fields |
| USER_LOGIN | Login exitoso | user_id, ip, user_agent |
| USER_LOGOUT | Logout | session_id |
| ROLE_ASSIGNED | Asignar rol | user_id, role_id |
| PERMISSION_CHANGED | Modificar permiso | permission_id |

---

## 5. Casos de Uso

### UC-USR-001: Crear Usuario
- Validar email único
- Hashear password
- Asignar rol por defecto
- Generar evento USER_CREATED

### UC-USR-002: Autenticar Usuario
- Verificar credenciales
- Generar tokens
- Crear session
- Generar evento USER_LOGIN

### UC-USR-003: Asignar Rol
- Validar rol existe
- Verificar no duplicado
- Generar evento ROLE_ASSIGNED

### UC-USR-004: Validar Permiso
- Verificar role-permission
- Aplicar tenant scope
- Aprobar/denegar

### UC-USR-005: Refrescar Token
- Validar refresh token
- Generar nuevo access token
- Extender sesión

---

## 6. Reglas de Negocio

### RN-USR-001: Email único por tenant
No se permite emails duplicados dentro del mismo tenant.

### RN-USR-002: Roles predefinidos
ADMIN, SUPERVISOR, WAREHOUSE, SELLER, AUDITOR son roles estándar.

### RN-USR-003: RBAC obligatorio
Toda ruta debe validar permiso antes de ejecutar acción.

### RN-USR-004: Password seguro
Mínimo 8 caracteres, hash bcrypt/scrypt.

### RN-USR-005: Sesión única opcional
Permitir configuración de sesiones múltiples o única.

### RN-USR-006: Password temporal
Al crear, generar password temporal que requiera cambio.

---

## 7. Relaciones con Otros Dominios

```mermaid
graph TD
    User[User] -->|autoriza| Inventory[Inventory]
    User -->|autoriza| Sales[Sales]
    User -->|autoriza| Warehouse[Warehouse]
    User -->|genera| Audit[Audit]
    Audit[Audit] -->|trackea| User
```

- **Inventory/Sales/Warehouse**: RBAC en todos los endpoints
- **Audit**: Eventos de usuario
- **Analytics**: Métricas de sesión/uso

---

## 8. Riesgos Arquitectónicos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Escalación privilegios | Alto | RBAC estricto + auditoría |
| Session hijacking | Alto | HTTPS + token rotation |
| Password compromise | Alto | Hash fuerte + expiración |
| Concurrencia usuarios | Bajo | Locking optimista |
| MFA faltante | Medio | Implementar MFA opcional |

---

## 9. KPIs

| KPI | Fórmula | Frecuencia |
|-----|---------|------------|
| Usuarios activos | Logins 30d | Diario |
| Tiempo sesión | Avg(session_duration) | Diario |
| % Administradores | Admins / Total | Semanal |
| Intentos fallidos login | Failed / Hora | Diario |

---

## 10. Preparación para IA Futura

- **Detección comportamiento anómalo** en logins
- **Riesgo fraude** por patrón de acceso
- **Recomendación roles** basado en actividad
- **Identidad comportamental** usuario
- **Detección cuentas comprometidas**
- **Predicción rotación usuarios**