# Technical Architecture Document (TAD)

*GProA Punto Venta Distribuidor IA*

---

## 1. Arquitectura Física

```mermaid
graph TB
    subgraph Internet
        CLIENT[External Clients]
    end

    subgraph DMZ
        LB[Load Balancer<br/>NGINX/HAProxy]
    end

    subgraph Application Tier
        API1[API Server 1]
        API2[API Server 2]
        APIn[API Server N]
    end

    subgraph Cache Tier
        REDIS1[(Redis Cluster 1)]
        REDIS2[(Redis Cluster 2)]
    end

    subgraph Data Tier
        MONGO1[(MongoDB Primary)]
        MONGO2[(MongoDB Secondary)]
        MONGO3[(MongoDB Secondary)]
    end

    subgraph Monitoring
        PROM[Prometheus]
        GRAF[Grafana]
        ALERT[AlertManager]
    end

    CLIENT --> LB
    LB --> API1
    LB --> API2
    LB --> APIn

    API1 --> REDIS1
    API2 --> REDIS1
    APIn --> REDIS2

    API1 --> MONGO1
    API2 --> MONGO2
    APIn --> MONGO3

    PROM --> API1
    PROM --> API2
    PROM --> APIn

    GRAF --> PROM
    ALERT --> PROM
```

### Componentes Físicos:

| Componente | Función | Replicación |
|------------|---------|-------------|
| API Servers | Express.js stateless | Horizontal (N) |
| MongoDB | Persistencia | Replica set (3) |
| Redis | Cache + Sessions | Cluster (2+) |
| Load Balancer | Distribución tráfico | Activo/Pasivo |

---

## 2. Stack Tecnológico Definitivo

### Backend
- **Runtime**: Node.js 20.x LTS
- **Framework**: Express.js 4.x
- **Database**: MongoDB 7.x
- **ODM**: Mongoose 8.x
- **Cache**: Redis 7.x (ioredis)
- **Auth**: JWT + bcrypt
- **Validation**: Joi/Zod
- **Logging**: Winston + Morgan

### DevOps
- **Container**: Docker
- **Orquestación**: Docker Compose (dev) / Kubernetes (prod)
- **CI/CD**: GitHub Actions
- **Monitoring**: Prometheus + Grafana
- **Docs**: Swagger/OpenAPI 3.x

### Frontend (futuro)
- **Framework**: React 18 + Vite
- **State**: Zustand
- **Query**: React Query
- **Charts**: Recharts

---

## 3. Estrategia MongoDB

### Base de Datos Multiempresa

```mermaid
graph TB
    subgraph GProA_DB [Database: gproa_platform]
        PRODUCTS[products]
        STOCK[stock]
        KARDEX[inventory_movements]
        BATCHES[batches]
        ALERTS[alerts]
        WAREHOUSES[warehouses]
        LOCATIONS[locations]
        RECEPTIONS[receptions]
        TRANSFERS[transfers]
        PICKINGS[pickings]
        SALES[sales]
        SALE_ITEMS[sale_items]
        PAYMENTS[payments]
        USERS[users]
        ROLES[roles]
        PERMISSIONS[permissions]
        EVENTS[events]
        AUDIT_TRAILS[audit_trails]
        DASHBOARDS[dashboards]
        KPI_METRICS[kpi_metrics]
    end
```

### Configuración:
- **DB Name**: `gproa_platform`
- **Collections**: Plural, snake_case
- **Naming Convention**: `{entity}_id` como PK
- **Timestamps**: `createdAt`, `updatedAt` automáticos

---

## 4. Estrategia de Índices

### Índices Obligatorios (tenantId scope)

```javascript
// Pattern: { tenantId: 1, field: 1 }
// Unique indexes para unicidad condicionada

// Products
db.products.createIndex({ tenantId: 1, sku: 1 }, { unique: true })
db.products.createIndex({ tenantId: 1, normalized_name: 1 })

// Stock
db.stock.createIndex({ tenantId: 1, product_id: 1 }, { unique: true })

// Kardex
db.inventory_movements.createIndex({ tenantId: 1, product_id: 1, timestamp: -1 })

// Sales
db.sales.createIndex({ tenantId: 1, document_number: 1 }, { unique: true })
db.sales.createIndex({ tenantId: 1, createdAt: -1 })

// Events
db.events.createIndex({ tenantId: 1, timestamp: -1 })
db.events.createIndex({ tenantId: 1, eventType: 1 })
```

### Índices Compuestos para Queries Comunes:
- Tenant-first siempre
- Text search para productos
- Geospatial para warehouses (futuro)

---

## 5. Estrategia tenantId

### Inyección Automática

```mermaid
graph LR
    REQ[Request] --> MIDDLEWARE[Tenant Middleware]
    MIDDLEWARE -->|Extrae| TENANT[tenantId]
    MIDDLEWARE -->|Inyecta| SERVICE[Service Layer]
    SERVICE -->|Filtra| DB[Mongoose Query]
```

### Implementation:
1. **Middleware**: Extrae tenantId de JWT o header
2. **Scope Global**: Se inyecta automáticamente a queries
3. **Hook Pre**: Mongoose plugin para tenantId
4. **Super Admin**: Bypass tenant filter

### Multi-tenancy Pattern:
- **Shared Database, Shared Collections**
- **Logical Partitioning** via tenantId
- **No Schema Separation** (mantenimiento único)

---

## 6. Estrategia Transaccional

### MongoDB Sessions (del SDD)

```mermaid
sequenceDiagram
    participant Client
    participant Service
    participant MongoDB
    participant Session

    Client->>Service: POST /api/v1/sales
    Service->>MongoDB: startSession()
    Session->>Session: withTransaction()

    rect rgb(255, 235, 235)
        Session->>MongoDB: Create Sale
        Session->>MongoDB: Update Stock
        Session->>MongoDB: Create Kardex
        Session->>MongoDB: Emit Event
    end

    Session-->>Service: commit/rollback
    Service-->>Client: Response
```

### Operaciones Transaccionales (del SDD):
- Ventas
- Movimientos de inventario
- Transferencias
- Devoluciones

### Patrón:
```javascript
// Pseudocódigo de patrón
session = mongoose.startSession()
session.withTransaction(async () => {
    await Sale.create(doc, { session })
    await Stock.updateOne(filter, update, { session })
    await Kardex.create(movement, { session })
    await Event.create(event, { session })
})
```

---

## 7. Estrategia Event Store

### Outbox Pattern

```mermaid
graph LR
    SERVICE[Business Service] -->|1. Write Data| COLLECTION[Main Collection]
    SERVICE -->|2. Write Event| EVENTS[events Collection]
    EVENTS -->|3. Event Processor| HANDLER[Event Handlers]
    HANDLER -->|4. Update| OTHER[Other Collections]
```

### Modelo de Evento:
```json
{
  "_id": "ObjectId",
  "tenantId": "string",
  "eventId": "uuid",
  "eventType": "string",
  "entityType": "string",
  "entityId": "string",
  "userId": "string",
  "action": "string",
  "timestamp": "ISODate",
  "metadata": {
    "correlationId": "uuid",
    "ip": "string",
    "userAgent": "string",
    "reason": "string"
  }
}
```

### Consumiendo Eventos:
- **Change Streams** para procesamiento async
- **Debezium** (opcional) para CDC
- **Event Handlers** idempotentes

---

## 8. Estrategia Observabilidad

### Stack de Monitoreo

```mermaid
graph TB
    subgraph Metrics Collection
        APP[Application<br/>Prometheus Exporter]
        DB[MongoDB Exporter]
        RED[Redis Exporter]
    end

    subgraph Metrics Storage
        PROM[(Prometheus)]
    end

    subgraph Visualization
        GRAF[Grafana Dashboard]
    end

    subgraph Alerting
        ALERT[AlertManager]
        SMTP[SMTP/Email]
        SLACK[Slack Webhook]
    end

    APP --> PROM
    DB --> PROM
    RED --> PROM

    PROM --> GRAF
    PROM --> ALERT
    ALERT --> SMTP
    ALERT --> SLACK
```

### Endpoints de Observabilidad (del SDD):
- `GET /health` - Basic health check
- `GET /health/database` - DB connectivity
- `GET /system/status` - Full system status
- `GET /metrics` - Prometheus metrics

### Métricas (del SDD):
```
http_request_duration_seconds
http_requests_total
mongodb_operation_duration_seconds
mongodb_connections
redis_commands_processed
memory_usage_bytes
cpu_usage_percent
sales_hourly_count
```

---

## 9. Estrategia Docker

### Docker Compose Dev

```yaml
version: '3.8'
services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      - NODE_ENV=development
      - DATABASE_URL=mongodb://mongo:27017/gproa_platform
    depends_on: [mongo, redis]

  mongo:
    image: mongo:7
    ports: ["27017:27017"]
    volumes: ["mongo_data:/data/db"]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

volumes:
  mongo_data:
```

### Multi-stage Build:
```
Stage 1: Builder (npm install, compile)
Stage 2: Production (only dist + node_modules)
```

### Variables de Entorno:
- `DATABASE_URL` - MongoDB connection
- `REDIS_URL` - Cache connection
- `JWT_SECRET` - Auth secret
- `NODE_ENV` - environment

---

## 10. Estrategia CI/CD

```mermaid
graph LR
    GIT[Git Push] --> CI[GitHub Actions]
    CI -->|Test| TEST[Run Tests]
    CI -->|Lint| LINT[ESLint]
    CI -->|Security| SEC[Security Scan]
    CI -->|Build| BUILD[Docker Build]

    BUILD -->|Success| REG[Docker Registry]
    REG -->|Deploy| K8S[Kubernetes Deploy]

    K8S --> STAGING[Staging]
    K8S --> PROD[Production]
```

### Pipeline Stages:
1. **Lint**: ESLint + Prettier
2. **Test**: Unit + Integration
3. **Security**: npm audit + Snyk
4. **Build**: Docker multi-stage
5. **Deploy**: Staging → Production

### Branches:
- `main` - Production
- `develop` - Development
- `feature/*` - Features

---

## 11. Estrategia Backup

### Backup MongoDB

```mermaid
graph LR
    MONGO[MongoDB Primary] -->|Daily dump| STORAGE[Storage]
    MONGO -->|Oplog| REPLICA[Replica Set]

    subgraph Retention
        STORAGE -->|7 days| RECENT[Recent Backups]
        STORAGE -->|30 days| MONTH[Monthly Archive]
    end
```

### Backup Types:
- **Daily**: `mongodump` completo
- **Hourly**: Oplog (point-in-time recovery)
- **Retention**: 7 días (diarios), 30 días (mensuales)

### Recovery:
- **RTO**: < 30 minutos
- **RPO**: < 1 hora
- **Automated restore** scripts

---

## 12. Estrategia Testing

### Pirámide de Tests

```mermaid
graph TB
    subgraph Unit Tests [Unit - 70%]
        UT1[Models]
        UT2[Services]
        UT3[Utils]
    end

    subgraph Integration Tests [Integration - 25%]
        IT1[API Routes]
        IT2[Database]
        IT3[External APIs]
    end

    subgraph E2E Tests [E2E - 5%]
        E2E[Full Flow Tests]
    end
```

### Test Strategy:
- **Jest** (unit)
- **Supertest** (integration)
- **Docker Compose** (test DB)
- **Coverage**: >80% branches

### Test Data:
- Factories para seeds
- Cleanup automático
- Tenant isolation en tests

---

## 13. Estrategia API Versioning

### Version Pattern

```mermaid
graph LR
    API[/api/] --> V1[/v1/]
    V1 --> PRODUCTS[/products]
    V1 --> SALES[/sales]
    V1 --> WAREHOUSE[/warehouse]
    V1 --> USERS[/users]
```

### Versioning Strategy:
- **URI Versioning**: `/api/v1/products`
- **No Header Versioning**
- **Backward Compatible**: Minor changes sin version bump
- **Breaking Changes**: Major version (v2)

### Deprecation Policy:
- v1 soportado 12 meses después de v2
- Headers `Deprecation` y `Sunset`

---

## 14. Estrategia RBAC

### Middleware Architecture

```mermaid
graph LR
    REQ[Request] --> AUTH[Auth Middleware]
    AUTH -->|Extract JWT| PAYLOAD[JWT Payload]
    PAYLOAD --> RBAC{RBAC Check}
    RBAC -->|Allow| HANDLER[Route Handler]
    RBAC -->|Deny| FORBIDDEN[403 Forbidden]
```

### Permisos Basados en:
- **Resource**: products/sales/warehouse/users
- **Action**: CREATE/READ/UPDATE/DELETE
- **Scope**: ALL/OWN_TENANT

### Verificación:
```javascript
// Pseudocódigo
const permissions = {
  ADMIN: ['*:*'],
  SUPERVISOR: ['products:*', 'sales:*', 'warehouse:*'],
  WAREHOUSE: ['products:read', 'warehouse:*'],
  SELLER: ['products:read', 'sales:*'],
  AUDITOR: ['*:read']
}
```

---

## 15. Estrategia IA Futura

### IA Operacional (del SDD)

```mermaid
graph TB
    subgraph IA Layer
        ML[IA Engine<br/>Python microservice]
        TRAIN[Model Training<br/>Scheduled]
        PREDICT[Prediction API]
    end

    subgraph Data Sources
        INV[Inventory Data]
        SAL[Sales Data]
        WH[Warehouse Data]
        AUD[Audit Data]
    end

    INV --> ML
    SAL --> ML
    WH --> ML
    AUD --> ML

    ML --> PREDICT
    TRAIN --> ML
```

### Casos de Uso (del SDD):
1. **Predicción ventas** - LSTM time series
2. **Predicción inventario** - ABC analysis + demand forecast
3. **Detección anomalías** - Isolation Forest
4. **Análisis operacional** - Clustering operaciones
5. **OCR documentos** - Tesseract/wizard
6. **Recomendaciones** - Collaborative filtering

### Preparación de Datos:
- **Feature Store**: Views materializadas
- **Training Pipeline**: Airflow/DAG
- **Model Registry**: MLflow
- **API Endpoint**: `/api/v1/ai/predictions`

---

## Readiness Assessment

| Área | Status |
|------|--------|
| Arquitectura Física | ✅ Definida |
| Stack Tecnológico | ✅ Congelado |
| MongoDB Strategy | ✅ Indexado |
| tenantId Pattern | ✅ Middleware |
| Transaccionalidad | ✅ MongoDB Sessions |
| Event Store | ✅ Outbox Pattern |
| Observabilidad | ✅ Stack completo |
| Docker Strategy | ✅ Compose definido |
| CI/CD Pipeline | ✅ GitHub Actions |
| Backup Plan | ✅ Retention policy |
| Testing Strategy | ✅ Pirámide definida |
| API Versioning | ✅ URI versioning |
| RBAC System | ✅ Resource/Action |
| IA Layer | ✅ Future-ready |

**Listo para generar estructura de carpetas.**