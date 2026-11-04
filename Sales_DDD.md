# Domain Design Document - Sales

---

## 1. Responsabilidades del Dominio

- Gestión de ventas (documentos)
- Cancelaciones de ventas
- Devoluciones de ventas
- Métodos de pago
- Facturación electrónica
- Histórico de ventas

---

## 2. Entidades

### Sale
- **sale_id** (PK)
- **tenantId** (FK) - Multiempresa
- **document_number** - Número único por tenant
- **customer_id** (FK)
- **warehouse_id** (FK)
- **status** - PENDIENTE/PROCESANDO/COMPLETA/CANCELADA/DEVUELTA
- **subtotal**
- **tax**
- **discount**
- **total**
- **payment_status** - PENDIENTE/PARCIAL/PAGADO
- **created_by** (FK)
- **created_at**
- **completed_at**

### SaleItem
- **sale_item_id** (PK)
- **tenantId** (FK)
- **sale_id** (FK)
- **product_id** (FK)
- **batch_id** (FK) - Opcional, para FIFO
- **quantity**
- **unit_price**
- **tax_rate**
- **discount**
- **total**

### Payment
- **payment_id** (PK)
- **tenantId** (FK)
- **sale_id** (FK)
- **method** - EFECTIVO/TARJETA/TRANSFERENCIA/CREDITO
- **amount**
- **reference** - Número de referencia
- **status** - PENDIENTE/PROCESANDO/COMPLETA/FALLIDA
- **created_by** (FK)

### Cancellation
- **cancellation_id** (PK)
- **tenantId** (FK)
- **sale_id** (FK)
- **reason**
- **user_id** (FK)
- **canceled_at**
- **restocked** - Boolean

### Return
- **sale_return_id** (PK)
- **tenantId** (FK)
- **sale_id** (FK)
- **items** - Array de items devueltos
- **total**
- **reason**
- **status** - PROCESANDO/COMPLETA
- **user_id** (FK)

---

## 3. Value Objects

### DocumentNumber
- Serie + número correlativo por tenant

### PriceBreakdown
- subtotal + tax + discount + total

### PaymentMethod
- Enum: EFECTIVO/TARJETA/TRANSFERENCIA/CREDITO

---

## 4. Eventos del Dominio

| Evento | Trigger | Payload clave |
|--------|---------|---------------|
| SALE_CREATED | Registro venta | sale_id, document_number, tenantId |
| SALE_ITEM_ADDED | Agregar item | sale_id, product_id, quantity |
| SALE_CANCELLED | Cancelar venta | sale_id, reason, restocked |
| PAYMENT_RECEIVED | Pago registrado | payment_id, sale_id, amount |
| PAYMENT_COMPLETED | Pago total | sale_id |
| RETURN_PROCESSED | Devolución venta | sale_return_id, items, total |

---

## 5. Casos de Uso

### UC-SAL-001: Crear Venta
- Validar cliente y warehouse
- Crear registro sale
- Generar evento SALE_CREATED
- Reservar stock temporalmente

### UC-SAL-002: Agregar Items
- Validar disponibilidad stock
- Calcular totales
- Generar evento SALE_ITEM_ADDED

### UC-SAL-003: Procesar Pago
- Registrar payment
- Validar monto total
- Actualizar estado pago
- Generar evento PAYMENT_RECEIVED

### UC-SAL-004: Completar Venta
- Confirmar stock (decrementar)
- Generar Kardex
- Actualizar status
- Generar evento SALE_COMPLETED

### UC-SAL-005: Cancelar Venta
- Validar estado permitido
- Revertir stock
- Generar evento SALE_CANCELLED

### UC-SAL-006: Procesar Devolución
- Validar venta origen
- Actualizar stock
- Generar evento RETURN_PROCESSED

---

## 6. Reglas de Negocio

### RN-SAL-001: Documento único por tenant
document_number debe ser único por tenantId.

### RN-SAL-002: Stock reservado previo
El stock se reserva al crear venta, se confirma al completar.

### RN-SAL-003: Cancelación reversa
Al cancelar, se revierte la reserva o se devuelve el stock.

### RN-SAL-004: Pago parcial permitido
Permitir múltiples pagos parciales. El total no puede exceder el total de venta.

### RN-SAL-005: No modificar ventas completadas
Solo cancelación o devolución permitida.

### RN-SAL-006: Factura electrónica
Venta COMPLETA debe generar factura (integración futura).

---

## 7. Relaciones con Otros Dominios

```mermaid
graph TD
    Sales[Sales] -->|consume stock| Inventory[Inventory]
    Sales -->|genera| Audit[Audit]
    Sales -->|dispara| Warehouse[Warehouse.Picking]
    Inventory -->|alimenta| Sales
    Payment[Payment Provider] -->|integra| Sales
```

- **Inventory**: Consulta y actualización de stock
- **Warehouse**: Picking para venta
- **Audit**: Trazabilidad ventas/pagos
- **Analytics**: Reportes de ventas

---

## 8. Riesgos Arquitectónicos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Stock inconsistente | Alto | Transacción atómica |
| Pagos duplicados | Alto | Idempotency key |
| Cancelaciones post-cierre | Medio | Workflow de autorización |
| Concurrencia ventas | Medio | Reserva previa + timeout |
| Integridad fiscal | Alto | Logs inmutables |

---

## 9. KPIs

| KPI | Fórmula | Frecuencia |
|-----|---------|------------|
| Ventas diarias | Suma total día | Diario |
| Ticket promedio | Total / Cantidad ventas | Diario |
| Ventas por hora | Agrupado por hora | Diario |
| % Cancelaciones | Canceladas / Total | Diario |
| Días cobranza | Pago - Venta | Semanal |

---

## 10. Preparación para IA Futura

- **Predicción ventas** por SKU/hora/día
- **Detección fraudes** en pagos
- **Clasificación comportamiento** clientes
- **Recomendación cross-sell**
- **Optimización precios**
- **Predicción método pago**
- **Detección anomalías** en devoluciones

### Metadata:
- customer_lifetime_value
- purchase_frequency
- avg_basket_size
- payment_preferences
- seasonal_buying_patterns
- churn_risk_score