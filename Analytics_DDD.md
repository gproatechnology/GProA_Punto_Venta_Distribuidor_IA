# Domain Design Document - Analytics

---

## 1. Responsabilidades del Dominio

- KPIs operacionales
- Dashboards empresariales
- Reportes exportables
- Predicciones (ML)
- Analítica de negocio

---

## 2. Entidades

### Dashboard
- **dashboard_id** (PK)
- **tenantId** (FK) - Multiempresa
- **name**
- **widgets** - JSON configuración
- **owner_user_id** (FK)
- **is_public** - Boolean
- **created_at**

### KPIMetric
- **metric_id** (PK)
- **tenantId** (FK)
- **name** - Rotación, Ventas, etc
- **value**
- **target**
- **unit**
- **calculated_at**
- **type** - ACTUAL/PREDICTED

### ReportTemplate
- **template_id** (PK)
- **tenantId** (FK)
- **name**
- **query_definition** - JSON
- **columns** - JSON
- **created_by** (FK)

### ReportSchedule
- **schedule_id** (PK)
- **tenantId** (FK)
- **template_id** (FK)
- **cron_expression**
- **recipients** - Array emails
- **format** - PDF/EXCEL/CSV

---

## 3. Value Objects

### DateRange
- start_date + end_date

### Aggregation
- SUM/AVG/COUNT/MIN/MAX

### Prediction
- predicted_value + confidence_interval

---

## 4. Eventos del Dominio

| Evento | Trigger | Payload clave |
|--------|---------|---------------|
| DASHBOARD_VIEWED | Usuario visualiza | dashboard_id, user_id |
| REPORT_GENERATED | Generar reporte | report_id, template |
| PREDICTION_RUN | Ejecutar modelo | model_name, accuracy |

---

## 5. Casos de Uso

### UC-ANL-001: Calcular KPI
- Ejecutar query agregada
- Almacenar histórico
- Generar evento

### UC-ANL-002: Renderizar Dashboard
- Cargar widgets configurados
- Ejecutar queries KPIs
- Retornar datos actualizados

### UC-ANL-003: Generar Reporte
- Ejecutar query definida
- Exportar formato seleccionado
- Generar evento

### UC-ANL-004: Programar Reporte
- Guardar schedule
- Programar job cron
- Enviar notificaciones

### UC-ANL-005: Ejecutar Predicción
- Ejecutar modelo ML
- Guardar resultado
- Generar alertas si threshold

---

## 6. Reglas de Negocio

### RN-ANL-001: Tenant isolation
Solo ver data del propio tenant.

### RN-ANL-002: Cache KPIs
Calcular KPIs cada X minutos, no en tiempo real.

### RN-ANL-003: Templates globales
Permitir templates predefinidos + custom.

### RN-ANL-004: SLA reportes
Reportes < 1 minuto para datasets estándar.

---

## 7. Relaciones con Otros Dominios

```mermaid
graph TD
    Analytics[Analytics] -->|lee| Inventory[Inventory]
    Analytics -->|lee| Sales[Sales]
    Analytics -->|lee| Audit[Audit]
    Analytics -->|programa| User[User.notifications]
```

- **Inventory/Sales**: Fuente de datos
- **Audit**: Histórico para tendencias
- **User**: Dashboards personales

---

## 8. Riesgos Arquitectónicos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Performance queries | Alto | Materialized views |
| Cache inconsistencia | Medio | TTL + refresh |
| Volumen histórico | Alto | Archiving + partition |
| ML latency | Medio | Async predictions |

---

## 9. KPIs

| KPI | Fórmula | Frecuencia |
|-----|---------|------------|
| Dashboard views | Vistas / Día | Diario |
| Report generation time | Avg generación | Diario |
| Prediction accuracy | Actual vs Predicted | Diario |
| Data freshness | Lag datos | Hora |

---

## 10. Preparación para IA Futura

### Modelos ML planeados:

1. **Predicción demanda**
   - Features: histórico ventas, estacionalidad, precios, promociones
   - Output: forecast qty por SKU/día

2. **Rotación inventario**
   - Features: ventas 90d, proveedor, categoría
   - Output: score rotación 0-100

3. **Detección anomalías**
   - Features: patrones históricos, desviaciones
   - Output: alerta con confidence

4. **Recomendación reorden**
   - Features: lead time, demanda, stock actual
   - Output: qty recompra, urgencia

5. **Clasificación ABC**
   - Features: valor, rotación, margen
   - Output: A/B/C categoría

### Datos históricos requeridos:
- Daily sales por SKU
- Stock levels históricos
- Lead times proveedores
- Precios históricos
- Patrones estacionales