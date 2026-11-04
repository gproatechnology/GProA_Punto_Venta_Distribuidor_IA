# Domain Design Document - Inventory

---

## 1. Responsabilidades del Dominio

- Gestión de productos maestros
- Control de stock en tiempo real
- Kardex (movimientos de inventario)
- Ajustes de inventario
- Gestión de lotes y fechas de vencimiento
- Generación de alertas de inventario

---

## 2. Entidades

### Product
- **product_id** (PK)
- **tenantId** (FK) - Multiempresa
- **sku** - Código único por tenant
- **name**
- **normalized_name**
- **description**
- **category**
- **brand**
- **unit_cost**
- **isDeleted**
- **deletedAt**
- **deletedBy**

### Stock
- **stock_id** (PK)
- **tenantId** (FK)
- **product_id** (FK)
- **warehouse_id** (FK) - Ubicación física
- **quantity** - Cantidad actual
- **reserved_quantity** - Reservado para pedidos
- **available_quantity** - Calculado (quantity - reserved)

### Kardex (InventoryMovement)
- **movement_id** (PK)
- **tenantId** (FK)
- **product_id** (FK)
- **warehouse_id** (FK)
- **type** - ENTRADA/SALIDA/ TRANSFERENCIA/ AJUSTE
- **quantity**
- **reference_id** - Referencia a documento
- **reference_type** - SALE/PURCHASE/TRANSFER/ADJUSTMENT
- **user_id** (FK)
- **timestamp**

### Batch (Lote)
- **batch_id** (PK)
- **tenantId** (FK)
- **product_id** (FK)
- **batch_number** - Número de lote
- **expiration_date** - Fecha vencimiento
- **manufacturing_date**
- **initial_quantity**
- **remaining_quantity**

### Adjustment
- **adjustment_id** (PK)
- **tenantId** (FK)
- **product_id** (FK)
- **warehouse_id** (FK)
- **type** - INGRESO/EGRESO
- **quantity_before**
- **quantity_after**
- **difference** - quantity_after - quantity_before
- **reason**
- **user_id** (FK)
- **timestamp**

### Alert
- **alert_id** (PK)
- **tenantId** (FK)
- **product_id** (FK)
- **warehouse_id** (FK)
- **type** - STOCK_BAJO/ STOCK_CERO/ VENCIMIENTO/ SOBRESTOCK
- **threshold**
- **current_value**
- **status** - ACTIVA/ RESUELTA/ ARCHIVADA
- **resolved_at**
- **resolved_by**

---

## 3. Value Objects

### ProductIdentity
- SKU + tenantId

### StockLevel
- quantity + reserved_quantity + available_quantity

### MovementReference
- reference_id + reference_type

### Price
- value + currency + effective_date

---

## 4. Eventos del Dominio

| Evento | Trigger | Payload clave |
|--------|---------|---------------|
| PRODUCT_CREATED | Creación producto | product_id, sku, tenantId |
| PRODUCT_UPDATED | Modificación | product_id, changed_fields |
| STOCK_INCREASED | Entrada inventario | product_id, warehouse_id, quantity, reference |
| STOCK_DECREASED | Salida inventario | product_id, warehouse_id, quantity, reference |
| BATCH_CREATED | Registro lote | batch_id, product_id, expiration_date |
| BATCH_EXPIRED | Fecha vencida | batch_id, product_id |
| ADJUSTMENT_RECORDED | Ajuste realizado | adjustment_id, product_id, difference |
| ALERT_TRIGGERED | Umbral alcanzado | alert_id, product_id, type, current_value |
| ALERT_RESOLVED | Alerta solucionada | alert_id, resolved_by |

---

## 5. Casos de Uso

### UC-INV-001: Registrar Producto
- Validar SKU único por tenant
- Crear registro de producto
- Generar evento PRODUCT_CREATED

### UC-INV-002: Actualizar Producto
- Validar pertenencia al tenant
- Aplicar cambios
- Generar evento PRODUCT_UPDATED

### UC-INV-003: Consultar Productos
- Filtrar por tenantId
- Paginar resultados
- Incluir metadata de stock

### UC-INV-004: Registrar Entrada Stock
- Validar producto existente
- Actualizar stock disponible
- Crear registro Kardex
- Generar evento STOCK_INCREASED

### UC-INV-005: Registrar Salida Stock
- Validar stock disponible
- Reservar stock temporalmente
- Crear registro Kardex
- Generar evento STOCK_DECREASED

### UC-INV-006: Realizar Ajuste Inventario
- Validar stock actual
- Calcular diferencia
- Actualizar stock
- Crear registro Adjustment
- Generar evento ADJUSTMENT_RECORDED

### UC-INV-007: Gestionar Lotes
- Crear lote con fechas
- Asociar a movimientos
- Alertar vencimientos

### UC-INV-008: Evaluar Alertas
- Revisar umbrales definidos
- Crear alertas nuevas
- Notificar cambios críticos

---

## 6. Reglas de Negocio

### RN-INV-001: SKU único por tenant
El SKU debe ser único dentro del scope del tenantId.

### RN-INV-002: Stock no negativo
El stock disponible nunca puede ser negativo. Validar antes de operaciones de salida.

### RN-INV-003: Transaccionalidad
Todas las operaciones de stock deben ser transaccionales (MongoDB Session).

### RN-INV-004: Soft delete
Productos no se eliminan físicamente. Se marca isDeleted=true.

### RN-INV-005: Audit trail obligatorio
Cada movimiento genera evento auditado.

### RN-INV-006: Reserva automática
Las ventas generan reserva automática. Si operación se cancela, liberar reserva.

### RN-INV-007: Vencimiento crítico
Productos con lote vencido deben generar alerta inmediata.

---

## 7. Relaciones con Otros Dominios

```mermaid
graph TD
    Inventory[Inventory] -->|referencia| Warehouse[Warehouse]
    Inventory -->|consume| Sales[Sales]
    Inventory -->|genera| Audit[Audit]
    Inventory -->|alimenta| Analytics[Analytics]
    User[User] -->|autoriza| Inventory
```

- **Warehouse**: Ubicaciones de stock, transferencias
- **Sales**: Disminuye stock en ventas
- **Audit**: Registra todos los eventos
- **Analytics**: KPIs de rotación, vida útil
- **User**: Roles que operan sobre inventario

---

## 8. Riesgos Arquitectónicos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Concurrencia stock | Alto | Usar transacciones con locks optimistas |
| Consistency entre Kardex y Stock | Alto | Atomicidad garantizada por Session |
| Performance consultas stock | Medio | Índices compuestos (tenantId, product_id) |
| Integridad lotes vencidos | Medio | Verificación automática periódica |
| Escalamiento multiempresa | Alto | Particionamiento por tenantId |

---

## 9. KPIs

| KPI | Fórmula | Frecuencia |
|-----|---------|------------|
| Rotación inventario | Ventas 30d / Stock promedio | Diario |
| Días de inventario | Stock actual / (Ventas diarias) | Diario |
| % Productos críticos | Productos < umbral / Total | Diario |
| Vencimientos próximos | Lotes < 30 días | Diario |
| Exactitud inventario | Diferencia físico/sistema | Semanal |
| Costo inventario | Suma(unit_cost * quantity) | Diario |

---

## 10. Preparación para IA Futura

### Features para Machine Learning

- **Históricos de venta** por SKU/tenant
- **Patrones estacionales** por categoría
- **Correlación precios vs demanda**
- **Detección anomalías** en movimientos
- **Predicción de reabastecimiento**
- **Clasificación automática** de productos
- **Optimización de niveles de stock**

### Metadata recomendado

- seasonal_factor (histórico)
- trend_direction (ascendente/decreciente)
- volatility_score (desviación estándar)
- lead_time_avg (días promedio reposición)
- demand_pattern (estacional/constante/variable)