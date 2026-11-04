# Repository Design Document v2 (RDD)

*GProA Punto Venta Distribuidor IA - Strict Architecture Edition*

---

## 1. Reglas Estrictas de Dependencias entre Capas

### Layer Architecture (Clean Architecture)

```mermaid
graph TD
    subgraph PRESENTATION [Presentation Layer]
        API[API Routes]
        WEB[Web UI]
    end

    subgraph APPLICATION [Application Layer]
        SVC[Services]
        DTO[DTOs]
    end

    subgraph DOMAIN [Domain Layer]
        ENT[Entities]
        VAL[Value Objects]
        REP[Repositories<br/>Interfaces]
    end

    subgraph INFRASTRUCTURE [Infrastructure Layer]
        PERS[Persistence<br/>Implementations]
        EXT[External Services]
        EVT[Event Bus]
    end

    PRESENTATION --> APPLICATION
    APPLICATION --> DOMAIN
    DOMAIN -.->|Dependency<br/>Injection| INFRASTRUCTURE
    PRESENTATION -.->|DI| INFRASTRUCTURE
```

### Dependency Rule:
**Las dependencias fluir SOLO hacia adentro.**
- Domain: No conoce a Infrastructure
- Application: Solo conoce a Domain e Infrastructure (vía interfaces)
- Infrastructure: Implementa interfaces de Domain

### Prohibiciones de Dependencias:

| De Capa | A Capa | Permitido | Razon |
|---------|--------|-----------|-------|
| Presentation | Infrastructure | ❌ | Rompe Clean Architecture |
| Application | Presentation | ❌ | Capa incorrecta |
| Domain | Application | ❌ | Domain es core |
| Infrastructure | Infrastructure | ⚠️ Solo entre módulos | EVITA strong coupling |

---

## 2. Definición Formal de Repository Layer

### Repository Pattern Obligatorio

```
src/
└── inventory/
    ├── domain/
    │   ├── entities/
    │   │   └── product.entity.js
    │   ├── repositories/
    │   │   └── product.repository.interface.js  ← INTERFACE
    │   └── value-objects/
    │       └── sku.vo.js
    └── infrastructure/
        └── persistence/
            └── product.repository.js          ← IMPLEMENTATION
```

### Interface Contract (regla de oro):
```javascript
// product.repository.interface.js
class ProductRepository {
  async create(product) { throw new Error('Not implemented') }
  async findById(id, tenantId) { throw new Error('Not implemented') }
  async findBySku(sku, tenantId) { throw new Error('Not implemented') }
  async update(id, data) { throw new Error('Not implemented') }
  async delete(id, deletedBy) { throw new Error('Not implemented') }
}
```

### Implementaciones permitidas:
- `product.mongoose.repository.js`
- `product.memory.repository.js` (testing)
- `product.mock.repository.js` (development)

---

## 3. Separación Domain Models vs Persistence Models vs DTOs

### Domain Model (Pure Business Logic)

```
src/inventory/
├── domain/
│   └── entities/
│       └── product.entity.js
```
- **Sin framework dependencies**
- **Sin MongoDB schema**
- **Validaciones de negocio puras**

### Persistence Model (MongoDB Schema)

```
src/inventory/
└── infrastructure/
    └── persistence/
        ├── schemas/
        │   └── product.schema.js
        └── mappers/
            └── product.mapper.js
```
- **Mongoose schema**
- **Transforma a/de Domain Model**
- **Contiene indexes MongoDB**

### DTO (Data Transfer Object)

```
src/inventory/
└── application/
    └── dtos/
        ├── create-product.dto.js
        ├── update-product.dto.js
        └── product-response.dto.js
```
- **Validación Joi/Zod**
- **No tiene lógica de negocio**
- **Transforma request/response**

### Flow de transformación:
```mermaid
graph LR
    REQ[Request JSON] --> DTO[DTO Validator]
    DTO --> DOM[Domain Entity]
    DOM --> PERS[Persistence Mapper]
    PERS --> MONGO[MongoDB Document]
```

---

## 4. Límites de Cada Dominio (Bounded Context Enforcement)

### Regla de Límite Estricto

```mermaid
graph TB
    subgraph INVENTORY_CONTEXT [Inventory Bounded Context]
        INV_ENT[Entities]
        INV_SRV[Services]
        INV_REPO[Repositories]
    end

    subgraph SALES_CONTEXT [Sales Bounded Context]
        SAL_ENT[Entities]
        SAL_SRV[Services]
        SAL_REPO[Repositories]
    end

    subgraph FORBIDDEN [❌ PROHIBIDO]
        INV_SRV --X SAL_ENT
        SAL_SRV --X INV_REPO
    end

    subgraph ALLOWED [✅ PERMITIDO]
        INV_SRV -->|Event| BUS[Event Bus]
        BUS --> SAL_SRV
    end
```

### Within Context (Permitido):
- Entity → Repository (mismo contexto)
- Service → Entity (mismo contexto)
- DTO → Service (mismo contexto)

### Cross Context (Prohibido):
- ❌ `SalesService` acceder `ProductRepository` directamente
- ❌ `WarehouseController` importar `SaleEntity`
- ❌ `SalesEntity` referenciar `WarehouseModel`

### Alternative for Cross Context:
- **Domain Events** (asíncrono)
- **Application Events** (sincrónico, con contrato)

---

## 5. Prohibición de Cross-Domain Direct Calls

### Lista Negra de Invocaciones Directas

| Invocación | Estado | Alternativa |
|------------|--------|-------------|
| `inventory.service.js` import `sales/db` | ❌ | Event: SALE_CREATED |
| `sales.controller.js` llama `warehouse.model` | ❌ | Event: PICKING_NEEDED |
| `warehouse.service.js` actualiza `sales.stock` | ❌ | Event: STOCK_UPDATED |
| `analytics.service.js` lee directo `sales.collection` | ⚠️ Solo KPIs agregados | Repository pattern |

### Anti-Patterns Prohibidos:
```javascript
// ❌ MAL: Cross-domain directo
const sale = await Sale.findById(id);
await Product.updateStock(sale.productId, -sale.qty);

// ✅ BIEN: Vía evento
EventBus.publish('STOCK_DECREASED', { productId, qty });
```

---

## 6. Estrategia de Comunicación entre Dominios

### Event-Driven Communication

```mermaid
graph LR
    subgraph EVENT_BUS [Event Bus - MONGODB ou MENSAGEM]
        EVT[events<br/>collection]
    end

    SUB[Sales] -->|Publish| EVT
    WH[Warehouse] -->|Subscribe| EVT
    INV[Inventory] -->|Subscribe| EVT
    ANL[Analytics] -->|Subscribe| EVT
```

### Comunicación Asíncrona (Default):

| Evento | Productor | Consumidor |
|--------|-----------|------------|
| SALE_CREATED | Sales | Inventory, Analytics |
| STOCK_UPDATED | Inventory | Sales, Analytics |
| WAREHOUSE_TRANSFERRED | Warehouse | Inventory, Analytics |
| USER_LOGIN | User | Analytics, Audit |

### Comunicación Sincrónica (Excepciones únicamente):

```mermaid
graph LR
    SVC[Service A] --"contract interface"| SVC_B[Service B]
```

Solo para operaciones críticas que requieren respuesta inmediata, usando:
- Interface contracts
- Abstract factories
- Nunca imports directos

---

## 7. AI Module como Bounded Context Independiente

### AI como Microservice Independiente

```mermaid
graph TB
    subgraph AI_CONTEXT [AI Bounded Context]
        AI_SVC[AI Services]
        ML[ML Models]
        FEAT[Feature Store]
        TRAIN[Training Pipeline]
    end

    subgraph EVENT_INTEGRATION
        EVT[Event Bus]
    end

    INV[Inventory] -->|Publish| EVT
    SAL[Sales] -->|Publish| EVT
    WH[Warehouse] -->|Publish| EVT
    EVT -->|Subscribe| AI_SVC
```

### AI Context Internal:
```
src/ai/
├── application/
│   ├── use-cases/
│   │   ├── predict-demand.js
│   │   ├── detect-anomalies.js
│   │   └── forecast-inventory.js
│   └── dtos/
├── domain/
│   ├── entities/
│   │   └── prediction.entity.js
│   ├── models/
│   │   └── ml-model.interface.js
│   └── services/
├── infrastructure/
│   ├── ml/
│   │   ├── demand-predictor.py  ← Python microservice
│   │   └── model-registry/
│   └── feature-store/
└── interfaces/
    └── http/
        └── ai.routes.js
```

### AI Deployment:
- **Python microservice independiente** (no en Node.js)
- **Comunicación vía HTTP/gRPC**
- **Event-driven training**
- **Feature store compartido**

---

## 8. Infra/ Estructura Obligatoria

### Infra Layer (No opcional)

```
infrastructure/
├── docker/
│   ├── mongodb/
│   ├── redis/
│   ├── api/
│   └── ai/
├── kubernetes/
│   ├── base/
│   ├── production/
│   └── staging/
├── migrations/
│   ├── indexes/
│   ├── seeds/
│   └── transforms/
├── terraform/
│   ├── main.tf
│   └── modules/
└── scripts/
    ├── backup.sh
    ├── restore.sh
    └── migrate.sh
```

### Regla de Infra:
- **Infrastructure NO es opcional**
- **Debe seguir DDD structure**
- **Separation of concerns estricta**
- **Documentado en RDD**

---

## 9. Estrategia de Configuración por Entorno

### Environment Configuration Hierarchy

```mermaid
graph TB
    subgraph CONFIG_LAYER [Configuration Layers]
        DEFAULT[Default Values]
        ENV[.env files]
        PROCESS[Process Env]
        VAULT[Vault/Secrets]
    end

    DEFAULT --> ENV
    ENV --> PROCESS
    PROCESS --> VAULT
```

### .env Structure:

| Archivo | Uso | Encriptado |
|---------|-----|------------|
| .env.development | Local dev | No |
| .env.staging | Staging env | Variables sensibles en Vault |
| .env.production | Production | Vault obligatorio |
| .env.test | Testing | No |

### Config Classes:

```
src/config/
├── environments/
│   ├── development.js
│   ├── production.js
│   └── test.js
├── database.config.js
├── redis.config.js
├── jwt.config.js
└── index.js
```

---

## 10. Estrategia de Migraciones y Seeds

### Migrations Structure

```
migrations/
├── indexes/
│   ├── 001-product-sku-index.js
│   ├── 002-tenant-isolation-indexes.js
│   └── 003-events-indexes.js
├── seeds/
│   ├── 001-default-roles.js
│   ├── 002-default-permissions.js
│   └── 003-system-config.js
└── transforms/
    ├── 001-add-tenant-to-existing.js
    └── 002-normalize-skus.js
```

### Execution Pipeline:
1. **Indexes** → Antes de aplicación
2. **Seeds** → Después de indexes
3. **Transforms** → Con feature flags

### Versioning:
- Timestamp-based: `20240115103000-descriptive-name.js`
- Rollback implementado
- Idempotency garantizada

---

## 11. Estrategia de Testing por Capa

### Testing Strategy Matrix

```mermaid
graph TB
    subgraph UNIT_TESTS [Unit Tests - 70%]
        DOM[Domain Logic]
        REPO[Repository Mocks]
    end

    subgraph INTEGRATION_TESTS [Integration - 20%]
        DB[Database]
        API[API Routes]
    end

    subgraph E2E_TESTS [E2E - 10%]
        FLOW[Business Flows]
    end

    subgraph CONTRACT_TESTS [Contract - Cross context]
        EVT[Event Contracts]
    end
```

### Test Structure:

| Capa | Tipo | Cobertura | Archivo |
|------|------|-----------|---------|
| Domain | Unit | 100% | `*.entity.test.js` |
| Repository | Integration | 90% | `*.repository.test.js` |
| Service | Unit + Integration | 85% | `*.service.test.js` |
| API | Integration | 80% | `*.routes.test.js` |
| E2E | E2E | Critical paths | `flow.test.js` |

### Testing Rules:
- **Mocks**: Solo para external services
- **Stubs**: Solo para repositorios en unit tests
- **Nunca tests cross context directo**

---

## 12. Reglas de Acoplamiento Permitidas y Prohibidas

### Acoplamiento Permitido (Low Coupling)

| De | A | Tipo | Comentario |
|----|---|------|------------|
| Presentation | Application | ✅ | Loose coupling via interfaces |
| Application | Domain | ✅ | Dependency injection |
| Domain | Domain | ✅ | Mismo contexto |
| Infrastructure | Domain | ✅ | Implementa interfaces |

### Acoplamiento Prohibido (Tight Coupling)

| De | A | Estado | Razon |
|----|---|--------|-------|
| Presentation | Infrastructure | ❌ | Viola Clean Architecture |
| Application | Infrastructure | ❌ | Solo via interfaces |
| Domain | Infrastructure | ❌ | Solo inversión de dependencias |
| Context A | Context B directo | ❌ | Usar Event Bus |

### Coupling Score Targets:
- **Afferent Couplings (Ca)**: < 5 por módulo
- **Efferent Couplings (Ce)**: < 10 por módulo
- **Instability (I)**: 0.0 - 0.3 (stable core)

---

## Readiness Checklist

| Rule | Status |
|------|--------|
| Layer dependencies flow IN | ✅ |
| Repository pattern obligatorio | ✅ |
| Domain/Persistence/DTO separation | ✅ |
| Bounded context enforcement | ✅ |
| Cross-domain calls prohibido | ✅ |
| Event-driven communication | ✅ |
| AI como context indep | ✅ |
| Infra/ no opcional | ✅ |
| Config por entorno | ✅ |
| Migrations estructuradas | ✅ |
| Testing por capa | ✅ |
| Acoplamiento regulado | ✅ |

**Esperando validación antes de generar skeleton.**