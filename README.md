# Clínica Odontológica Sonrisa Sana — Web Mockup

Mockup web interactivo para el **agendamiento de citas en línea y gestión clínica** de la Clínica Odontológica **Sonrisa Sana**.

> **Estado del proyecto:** Prototipo frontend estático (HTML, CSS y JavaScript vanilla) con persistencia local en el navegador mediante `localStorage` (`sonrisa_sana_db_v1`) y datos iniciales de prueba.

---

## Estructura de archivos subidos

```text
WEB_MOCKUP/
├── index.html       # Estructura principal (Portal Público + Intranet por roles)
├── styles.css       # Estilos generales, tarjetas, stepper, modales y tablas
├── js/
│   ├── app.js       # Lógica de la aplicación, validaciones, vistas y persistencia en localStorage
│   └── db_seed.js   # Datos iniciales de prueba (SEED_DATA)
└── README.md        # Documentación del repositorio
```

---

## Funcionalidades implementadas en el mockup

### 1. Portal Público del Paciente (sin login requerido)
- **Reserva de citas en línea (Wizard de 4 pasos):**
  1. Selección de especialidad (Odontología General, Ortodoncia, Endodoncia, Implantología).
  2. Selección de cirujano dentista.
  3. Selección de fecha y bloque horario disponible.
  4. Registro/validación de datos del paciente (incluyendo validación de RUT) y comprobante de reserva.
- **Autogestión de citas:** sección para cancelar o reagendar citas existentes.

### 2. Intranet Privada (acceso por roles autenticados)
- **Secretaría:**
  - Agenda diaria consolidada y búsqueda rápida por RUT o nombre.
  - Registro y gestión de pacientes.
  - Caja y emisión de comprobantes de pago.
- **Odontólogo:**
  - Agenda diaria filtrada por estado de atención.
  - Box clínico y ficha electrónica: Odontograma FDI + evolución clínica, recetas médicas, presupuestos multisesión e historial clínico.
- **Administrador:**
  - Dashboard analítico y de ingresos.
  - Gestión de usuarios y roles.
  - Simulador de recordatorios automáticos (cron job).

---

## Persistencia y datos de prueba

- Todos los datos se almacenan localmente en `localStorage` bajo la clave `sonrisa_sana_db_v1`.
- Incluye utilidades para **exportar** e **importar** respaldos en formato JSON y **restaurar** los datos iniciales definidos en `js/db_seed.js`.
- Las credenciales de demostración para los distintos roles (`Administrador`, `Secretaria`, `Odontologo`) se encuentran definidas en `js/db_seed.js` (`SEED_DATA.USUARIO`).

---

## Cómo ejecutarlo localmente

Al ser un proyecto estático sin dependencias de compilación:

1. Clona este repositorio:
   ```bash
   git clone https://github.com/Chito0o/Sonrisa_sana.git
   ```
2. Abre directamente el archivo `index.html` en tu navegador web (o sírvelo con una extensión como *Live Server* en VS Code).
