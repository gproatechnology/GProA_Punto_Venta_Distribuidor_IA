# Domain Design Document - Audit

---

## 1. Responsabilidades del Dominio

- Event Logging (quién, qué, cuándo, dónde, por qué)
- Historial de cambios
- Trazabilidad completa
- Cumplimiento normativo

---

## 2. Entidades

### Event
- **event_id** (PK)
- **tenantId** (FK) - Multiempresa
- **eventType** - Enum de eventos
- **entityType** - products/sales/users/etc
- **entityId** - ID del registro afectado
- **userId** (FK) - Quién realizó la acción
- **action** - CREATE/UPDATE/DELETE/TRANSFER
- **timestamp** - ISO datetime
- **metadata** - JSON con detalles

### AuditTrail
- **trail_id** (PK)
- **tenantId** (FK)
- **entityType**
- **entityId**
- **field_changed**
- **old_value**
- **new_value**
- **changed_by** (FK)
- **changed_at**

---

## 3. Value Objects

### EventMetadata
- correlation_id + request_id + ip_address + user_agent

### WhoWhatWhenWhereWhy
- userId + action + timestamp + location + reason

---

## 4. Eventos del Dominio

| Evento | Trigger | Payload clave |
|--------|---------|---------------|
| EVENT_LOGGED | Registro evento | event_id, eventType, entityId |
| TRAIL_RECORDED | Cambio campo | trail_id, field_changed |

---

## 5. Casos de Uso

### UC-AUD-001: Registrar Evento
- Capturar Who-What-When-Where-Why
- Almacenar en collection de eventos
- Indexar por tenantId

### UC-AUD-002: Consultar Historial
- Filtrar por entityType/entityId
- Paginar resultados
- Exportar logs

### UC-AUD-003: Exportar Auditoría
- Generar reporte CSV/JSON
- Rango de fechas
- Filtros por tipo

### UC-AUD-004: Buscar Cambios
- Por usuario, fecha, campo
- Cross-reference múltiples entidades

---

## 6. Reglas de Negocio

### RN-AUD-001: Inmutable
Una vez registrado, el evento no se modifica.

### RN-AUD-002: 100% operaciones
Toda acción debe generar evento.

### RN-AUD-003: Tenant scope
Solo ver eventos del tenant.

### RN-AUD-004: Retención
Mantener logs mínimo 2 años.

### RN-AUD-005: Índices
Indexar por tenantId, timestamp, eventType.

---

## 7. Relaciones con Otros Dominios

```mermaid
graph TD
    Audit[Audit] -->|trackea| Inventory[Inventory]
    Audit -->|trackea| Sales[Sales]
    Audit -->|trackea| Warehouse[Warehouse]
    Audit -->|trackea| User[User]
    Audit -->|alimenta| Analytics[Analytics]
```

- **Inventory/Sales/Warehouse/User**: Emiten eventos
- **Analytics**: Usa eventos para KPIs

---

## 8. Riesgos Arquitectónicos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Performance escritura | Alto | Async logging |
| Volumen de datos | Alto | Partition por fecha |
| Cumplimiento legal | Alto | Retención garantizada |
| Tampering logs | Alto | Append-only + hash chain |

---

## 9. KPIs

| KPI | Fórmula | Frecuencia |
|-----|---------|------------|
| Eventos/hora | Total eventos / Hora | Diario |
| % Operaciones auditadas | Auditadas / Total | Diario |
| Errores detectados | Por tipo | Diario |

---

## 10. Preparación para IA Futura

- **Detección anomalías** en patrones de auditoría
- **Clustering comportamiento** usuarios
- **Predicción fraude** por acceso sospechoso
- **Análisis secuencias** operativas
- **Detección drift** operaciones