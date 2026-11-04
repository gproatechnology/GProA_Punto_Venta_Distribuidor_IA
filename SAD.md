# System Architecture Document (SAD)

*GProA Punto Venta Distribuidor IA*

---

## 1. Bounded Contexts

```mermaid
graph TB
    subgraph Inventory Context [📦 Inventory Context]
        INV[Product<br/>Stock<br/>Kardex<br/>Batch<br/>Alert]
    end

    subgraph Warehouse Context [🏭 Warehouse Context]
        WH[Warehouse<br/>Location<br/>Reception<br/>Transfer<br/>Picking<br/>Return]
    end

    subgraph Sales Context [💰 Sales Context]
        SAL[Sale<br/>SaleItem<br/>Payment<br/>Cancellation<br/>Return]
    end

    subgraph User Context [👤 User Context]
        USR[User<br/>Role<br/>Permission<br/>Session<br/>UserProfile]
    end

    subgraph Audit Context [📝 Audit Context]
        AUD[Event<br/>AuditTrail]
    end

    subgraph Analytics Context [📊 Analytics Context]
        ANL[Dashboard<br/>KPIMetric<br/>ReportTemplate<br/>ReportSchedule]
    end
```

Cada contexto tiene:
- **Aggregate root** como entry point
- **Dentro de contexto**: consistencia fuerte
- **Entre contextos**: consistencia eventual

---

## 2. Context Map

```mermaid
graph LR
    USR <-->|RBAC| INV
    USR <-->|RBAC| WH
    USR <-->|RBAC| SAL
    USR <-->|Generates| AUD

    INV <-->|Events| AUD
    WH <-->|Events| AUD
    SAL <-->|Events| AUD

    INV <-->|Data| ANL
    WH <-->|Data| ANL
    SAL <-->|Data| ANL
    AUD <-->|Data| ANL
```

**Patrones de integración:**
- **ACL (Anti-Corruption Layer)**: User context protege integridad RBAC
- **Customer-Supplier**: Analytics consume datos de otros contexts
- **Conformist**: Warehouse depende de Inventory para stock operations

---

## 3. Relaciones entre Dominios

```mermaid
graph TD
    Inventory <-->|Stock Sync| Warehouse
    Sales -->|Reservation| Inventory
    Sales -->|Trigger| Warehouse
    User -->|Authorizes| Inventory
    User -->|Authorizes| Sales
    User -->|Authorizes| Warehouse
    Audit <-- Tracks -- All
    Analytics <-- Reads --> All
```

### Flujo de dependencias:
1. **User** es el único dominio con inbound de auth
2. **Inventory** es consumido por Sales y Warehouse
3. **Audit** es downstream de todos (cross-cutting)
4. **Analytics** es downstream de todos (read-only)

---

## 4. Event Flow

```mermaid
sequenceDiagram
    participant Sales as Sales Context
    participant INV as Inventory Context
    participant WH as Warehouse Context
    participant AUD as Audit Context
    participant ANL as Analytics Context

    rect rgb(200, 200, 255)
        Sales->>INV: Reserve Stock
        Note over INV: Stock reserved
    end

    rect rgb(200, 255, 200)
        Sales->>AUD: SALE_CREATED
        Sales->>AUD: PAYMENT_RECEIVED
        INV->>AUD: STOCK_DECREASED
    end

    rect rgb(255, 255, 200)
        WH->>INV: Update Stock
        WH->>AUD: WAREHOUSE_TRANSFERRED
        INV->>AUD: STOCK_INCREASED
    end

    rect rgb(255, 200, 200)
        AUD->>ANL: Event Stream
        INV->>ANL: KPI Metrics
        WH->>ANL: KPI Metrics
        Sales->>ANL: KPI Metrics
    end
```

### Event Schema (Who-What-When-Where-Why):
```json
{
  "eventId": "uuid",
  "tenantId": "string",
  "eventType": "PRODUCT_CREATED|STOCK_INCREASED|...",
  "entityType": "product|stock|sale|...",
  "entityId": "string",
  "userId": "string",
  "timestamp": "ISO-8601",
  "metadata": {
    "ip": "string",
    "userAgent": "string",
    "correlationId": "uuid",
    "reason": "string"
  }
}
```

---

## 5. Ownership de Entidades

| Entidad | Owner Context | Solo Lectura |
|---------|---------------|--------------|
| Product | Inventory | Sales, Warehouse, Analytics |
| Stock | Inventory | Sales, Warehouse, Analytics |
| Kardex | Inventory | Sales, Warehouse, Analytics |
| Batch | Inventory | Sales, Warehouse |
| Alert | Inventory | Analytics |
| Warehouse | Warehouse | Inventory |
| Reception | Warehouse | Audit |
| Transfer | Warehouse | Audit, Analytics |
| Picking | Warehouse | Sales, Audit |
| Sale | Sales | Warehouse, Audit, Analytics |
| Payment | Sales | Audit |
| User | User | All (auth) |
| Role | User | All (auth) |
| Event | Audit | Analytics |
| AuditTrail | Audit | Analytics |
| Dashboard | Analytics | User |
| KPIMetric | Analytics | User |

---

## 6. Multiempresa (SaaS)

### Tenant Isolation

```mermaid
graph TD
    subgraph TenantA [Tenant A]
        TA_INV[Inventory]
        TA_SAL[Sales]
        TA_WH[Warehouse]
    end

    subgraph TenantB [Tenant B]
        TB_INV[Inventory]
        TB_SAL[Sales]
        TB_WH[Warehouse]
    end

    style TenantA fill:#e1f5fe
    style TenantB fill:#e1f5fe
```

### Estrategia:
- **tenantId** en TODAS las entidades
- **Índice compuesto** (tenantId, entityId)
- **Query filters** automáticos en middleware
- **Separación lógica** (no física) por tenant
- **Super-admin** sin tenant scope

---

## 7. Seguridad

### Capas de Seguridad

```mermaid
graph LR
    Client[Client] -->|HTTPS| LB[Load Balancer]
    LB -->|Rate Limit| API[API Gateway]
    API -->|JWT Verify| AUTH[Auth Middleware]
    AUTH -->|RBAC Check| RBAC[RBAC Layer]
    RBAC -->|Validate| APP[Application]

    style AUTH fill:#ffecb3
    style RBAC fill:#ffccbc
```

### Authorization Matrix

| Rol | Products | Sales | Warehouse | Users |
|-----|----------|-------|-----------|-------|
| **Admin** | CRUD | CRUD | CRUD | CRUD |
| **Supervisor** | RUD | CRUD | RUD | R |
| **Warehouse** | R | - | CRUD | R |
| **Seller** | R | CRUD | - | R |
| **Auditor** | R | R | R | R |

### Security Rules (del SDD):
1. Toda ruta → validación de permisos
2. Password → hash bcrypt/scrypt
3. Session → HTTPS + token rotation
4. IP tracking → en metadata de eventos
5. MFA → futura implementación

---

## 8. Observabilidad

### Health Checks

```mermaid
graph LR
    HC[/health] --> DB[(Database)]
    HC --> CACHE[(Cache)]
    HC --> QUEUE[(Queue)]

    subgraph Metrics [/metrics]
        M[Prometheus<br/>Exporter]
        M -->|time_response| M1
        M -->|memory_usage| M2
        M -->|ops_per_minute| M3
        M -->|errors| M4
        M -->|sales_per_hour| M5
    end
```

### Métricas Core (del SDD):

| Métrica | Descripción | Alerta |
|---------|-------------|--------|
| time_response | Latencia p95 | > 500ms |
| memory_usage | Uso RAM/CPU | > 80% |
| ops_per_minute | Operaciones | Baseline +/- 30% |
| errors | Error rate | > 5% |
| sales_per_hour | Tendencia | Baseline |

### Logging Strategy:
- **Structured logs** (JSON)
- **Correlation ID** por request
- **Event-driven** logging
- **No PII** en logs productivos

---

## 9. APIs Conceptuales

### Rutas principales (del SDD):

```mermaid
graph TB
    API[/api/v1/] --> Products[/products]
    API --> Sales[/sales]
    API --> Warehouse[/warehouse]
    API --> Users[/users]
    API --> Auth[/auth]
    API --> Reports[/reports]

    Products -->|GET| P1[/{id}]
    Products -->|POST| P2[/create]
    Products -->|PUT| P3[/{id}]

    Sales -->|GET| S1[/{id}]
    Sales -->|POST| S2[/create]
    Sales -->|POST| S3[/{id}/cancel]
```

### API Standards:
- Versionado: `/api/v1/`
- Content-Type: `application/json`
- Response envelope: `{ data, meta, error }`
- Error format: `{ code, message, details }`
- Pagination: `page, limit, total, hasNext`
- Filtering: `tenantId scope automático`

---

## 10. Estrategia de Escalabilidad

### Horizontal Scaling

```mermaid
graph TB
    subgraph Load Balancer Tier
        LB[Load Balancer]
    end

    subgraph API Tier
        API1[API Instance 1]
        API2[API Instance 2]
        APIn[API Instance N]
    end

    subgraph Data Tier
        DB[(MongoDB Cluster)]
        CACHE[(Redis Cluster)]
    end

    LB --> API1
    LB --> API2
    LB --> APIn

    API1 --> DB
    API2 --> DB
    APIn --> DB

    API1 --> CACHE
    API2 --> CACHE
    APIn --> CACHE
```

### Estrategias:

| Nivel | Estrategia | Tecnología |
|-------|------------|------------|
| **API** | Stateless, horizontal | Containerization |
| **Database** | Sharding por tenantId | MongoDB Sharding |
| **Cache** | Redis cluster | Session + queries |
| **Events** | Outbox pattern | MongoDB + Queue |
| **Reports** | Async jobs | Background workers |
| **Analytics** | Materialized views | Aggregation pipeline |

### Escalado de lectura:
- Read replicas para queries analíticas
- Cache de productos frecuentes
- Pagination obligatoria
- Projection para minimizar payload

### Escalado de escritura:
- Write concern configurado
- Transacciones atómicas (Session)
- Retry logic exponencial
- Deadlock detection

---

## Arquitectura Lógica Completa

```mermaid
graph TB
    subgraph Presentation Layer
        UI[Dashboard UI]
    end

    subgraph API Layer
        API[FastAPI/Express]
        AUTH[Auth & RBAC]
        VALID[Validation]
    end

    subgraph Service Layer
        SRV_INV[Inventory Service]
        SRV_WH[Warehouse Service]
        SRV_SAL[Sales Service]
        SRV_USR[User Service]
        SRV_AUD[Audit Service]
        SRV_ANL[Analytics Service]
    end

    subgraph Domain Layer
        INV[Inventory Context]
        WH[Warehouse Context]
        SAL[Sales Context]
        USR[User Context]
        AUD[Audit Context]
        ANL[Analytics Context]
    end

    subgraph Persistence Layer
        DB[(MongoDB)]
        CACHE[(Redis)]
    end

    UI --> API
    API --> AUTH
    AUTH --> VALID
    VALID --> SRV_INV
    VALID --> SRV_WH
    VALID --> SRV_SAL
    VALID --> SRV_USR
    VALID --> SRV_AUD
    VALID --> SRV_ANL

    SRV_INV --> INV
    SRV_WH --> WH
    SRV_SAL --> SAL
    SRV_USR --> USR
    SRV_AUD --> AUD
    SRV_ANL --> ANL

    INV --> DB
    WH --> DB
    SAL --> DB
    USR --> DB
    AUD --> DB
    ANL --> DB
```

---

## Readiness Checklist

- [x] Bounded contexts definidos
- [x] Event flow diseñado
- [x] Multiempresa soportado
- [x] Seguridad por RBAC
- [x] Observabilidad planificada
- [x] APIs versionadas
- [x] Estrategia escalabilidad

**Listo para fase de estructura de carpetas.**