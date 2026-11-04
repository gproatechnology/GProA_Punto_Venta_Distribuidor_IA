# Domain Design Document - Warehouse

---

## 1. Responsabilidades del Dominio

- Gestión de ubicaciones físicas (bodegas/almacenes)
- Recepción de mercancías
- Transferencias entre ubicaciones
- Operaciones de picking
- Devoluciones de mercancía
- Movimientos de inventario físico

---

## 2. Entidades

### Warehouse
- **warehouse_id** (PK)
- **tenantId** (FK) - Multiempresa
- **code** - Código único por tenant
- **name**
- **address**
- **type** - PRINCIPAL/ SATELITE/ VIRTUAL
- **isDeleted**
- **deletedAt**
- **deletedBy**

### Location
- **location_id** (PK)
- **tenantId** (FK)
- **warehouse_id** (FK)
- **code** - Código interno (ej: A-01-05)
- **name**
- **type** - ESTANTE/Zona/Área
- **capacity**

### Reception
- **reception_id** (PK)
- **tenantId** (FK)
- **warehouse_id** (FK)
- **supplier_id** (FK)
- **document_number**
- **status** - PENDIENTE/PARCIAL/COMPLETA/CANCELADA
- **expected_items**
- **received_items**
- **user_id** (FK)
- **created_at**
- **completed_at**

### Transfer
- **transfer_id** (PK)
- **tenantId** (FK)
- **source_warehouse_id** (FK)
- **target_warehouse_id** (FK)
- **status** - PENDIENTE/PROCESANDO/COMPLETA/CANCELADA
- **items_count**
- **user_id** (FK)
- **created_at**
- **shipped_at**
- **received_at**

### PickingOrder
- **picking_id** (PK)
- **tenantId** (FK)
- **warehouse_id** (FK)
- **reference_id** - Referencia a sale/order
- **status** - PENDIENTE/ASIGNADO/PROCESANDO/COMPLETO/CANCELADO
- **priority** - ALTA/MEDIA/BAJA
- **items_count**
- **user_id** (FK)
- **created_at**

### Return
- **return_id** (PK)
- **tenantId** (FK)
- **warehouse_id** (FK)
- **source_document** - Factura/orden origen
- **return_type** - CLIENTE/ PROVEEDOR
- **status** - RECIBIDO/PROCESANDO/COMPLETO
- **user_id** (FK)

---

## 3. Value Objects

### Address
- street + city + state + zip + country

### TransferItem
- product_id + quantity + batch_id

### ReceptionStatus
- status transitions (PENDIENTE → COMPLETA)

---

## 4. Eventos del Dominio

| Evento | Trigger | Payload clave |
|--------|---------|---------------|
| WAREHOUSE_CREATED | Alta bodega | warehouse_id, tenantId |
| WAREHOUSE_UPDATED | Modificación | warehouse_id, changes |
| RECEPTION_STARTED | Iniciar recepción | reception_id, document_number |
| RECEPTION_COMPLETED | Recepción finalizada | reception_id, items_received |
| TRANSFER_INITIATED | Crear transferencia | transfer_id, source, target |
| WAREHOUSE_TRANSFERRED | Transferencia completada | transfer_id, product_id, qty |
| PICKING_ASSIGNED | Asignar orden | picking_id, user_id |
| PICKING_COMPLETED | Finalizar picking | picking_id |
| RETURN_PROCESSED | Devolución procesada | return_id |

---

## 5. Casos de Uso

### UC-WH-001: Registrar Bodega
- Validar código único por tenant
- Crear locations por defecto
- Generar evento WAREHOUSE_CREATED

### UC-WH-002: Iniciar Recepción
- Asociar documento de compra
- Validar productos
- Generar evento RECEPTION_STARTED

### UC-WH-003: Procesar Recepción
- Actualizar stock
- Registrar Kardex
- Validar completitud
- Generar evento RECEPTION_COMPLETED

### UC-WH-004: Crear Transferencia
- Validar origen/destino
- Reservar stock origen
- Generar evento TRANSFER_INITIATED

### UC-WH-005: Ejecutar Transferencia
- Decrementar origen
- Incrementar destino
- Actualizar Kardex ambos lados
- Generar evento WAREHOUSE_TRANSFERRED

### UC-WH-006: Asignar Picking
- Validar disponibilidad stock
- Reservar productos
- Asignar operario
- Generar evento PICKING_ASSIGNED

### UC-WH-007: Procesar Devolución
- Validar documento origen
- Actualizar stock
- Generar evento RETURN_PROCESSED

---

## 6. Reglas de Negocio

### RN-WH-001: Una bodega principal obligatoria
Cada tenant debe tener una bodega marcada como PRINCIPAL.

### RN-WH-002: Transferencia atómica
Transferencia debe ser transaccional: todo o nada.

### RN-WH-003: Picking solo productos disponibles
No asignar picking a productos sin stock disponible.

### RN-WH-004: Recepción validada
No completar recepción si no concuerda cantidad recibida vs esperada.

### RN-WH-005: Devolución reversa
Devolución cliente incrementa stock; devolución proveedor decrementa.

### RN-WH-006: Multi-ubicación
Un producto puede existir en múltiples locations.

---

## 7. Relaciones con Otros Dominios

```mermaid
graph TD
    Warehouse[Warehouse] -->|actualiza| Inventory[Inventory]
    Warehouse -->|genera| Audit[Audit]
    Inventory -->|consulta| Warehouse
    Sales[Sales] -->|dispara| Warehouse
```

- **Inventory**: Actualización de stock
- **Sales**: Picking de pedidos
- **Audit**: Trazabilidad operaciones
- **User**: Operarios bodega (role WAREHOUSE)

---

## 8. Riesgos Arquitectónicos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Transferencia inconsistente | Alto | Transacción con Session |
| Stock negativo en origen | Alto | Validación previa + lock |
| Ubicaciones mal definidas | Medio | Templates de warehouse |
| Concurrencia picking | Medio | Reserva previa + timeout |
| Pérdida devoluciones | Medio | Flujo de confirmación |

---

## 9. KPIs

| KPI | Fórmula | Frecuencia |
|-----|---------|------------|
| Recepciones completas | Recepciones COMPLETA / Total | Diario |
| Tiempo picking | Completado - Asignado | Diario |
| Transferencias pendientes | Pendientes > 24h | Diario |
| Precisión picking | Correcto / Total | Diario |
| Rotación por bodega | Salidas / Inventario promedio | Semanal |

---

## 10. Preparación para IA Futura

- **Predicción demanda** por warehouse
- **Optimización rutas picking**
- **Detección errores recepción**
- **Recomendación reubicación**
- **Clasificación automática ubicaciones**
- **Predicción tiempo procesamiento**
- **Análisis capacidad utilizada**

### Metadata:
- avg_processing_time (recepciones/pick)
- location_efficiency (rotación por ubicación)
- transfer_frequency (patrones de traslado)
- seasonal_needs (picos estacionales)