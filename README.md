# CODAINI — Sistema de Gestión Empresarial

Plataforma web integral **Full-Stack** para la gestión operativa, comercial, financiera, de proyectos ágiles y talento humano de **CODAINI**, diseñada con arquitectura desacoplada (**React + TypeScript** en Frontend, **API REST PHP 8.2** en Backend, **MySQL / TiDB Cloud** en Base de Datos y microservicio complementario en **FastAPI / Python**), control de acceso basado en roles (**RBAC de 7 perfiles y 38 permisos**) y asistente empresarial con **Google Gemini IA**.

- **Aplicación en Producción (Frontend):** https://codaini-sistema-empresarial.vercel.app
- **API en Producción (Backend):** https://codaini-backend.onrender.com
- **Repositorio Oficial:** https://github.com/AndriuCM25/CODAINI-Sistema-empresarial

---

## Tabla de Contenidos

1. [Acerca de CODAINI](#-acerca-de-codaini)
2. [Objetivos del Sistema](#-objetivos-del-sistema)
3. [¿Para qué sirve y cómo funciona?](#-para-qué-sirve-y-cómo-funciona)
4. [Los 7 Perfiles RBAC y Control de Acceso](#-los-7-perfiles-rbac-y-control-de-acceso)
5. [Módulos y Funcionalidades](#-módulos-y-funcionalidades)
6. [Stack Tecnológico](#-stack-tecnológico)
7. [Modelo de Base de Datos (17 Tablas)](#-modelo-de-base-de-datos-17-tablas)
8. [Endpoints de la API REST](#-endpoints-de-la-api-rest)
9. [Estructura del Proyecto](#-estructura-del-proyecto)
10. [Ejecución en Entorno Local](#-ejecución-en-entorno-local)
11. [Despliegue en Producción (100% Gratuito)](#-despliegue-en-producción-100-gratuito)
12. [Credenciales de Acceso Demo](#-credenciales-de-acceso-demo)
13. [Seguridad y Trazabilidad](#-seguridad-y-trazabilidad)

---

## Acerca de CODAINI

**CODAINI** es una empresa orientada al sector tecnológico (actividad principal: programación informática, CIIU `6201`), dedicada al desarrollo de software, sistemas web, soporte tecnológico, comercialización de productos, capacitación tecnológica y soluciones digitales para empresas.

- **Misión:** Brindar soluciones y servicios tecnológicos de calidad que permitan atender las necesidades de los clientes, utilizando herramientas digitales y recursos tecnológicos de manera eficiente.
- **Visión:** Consolidarse como una empresa tecnológica reconocida por ofrecer soluciones eficientes, innovadoras y confiables en desarrollo, tecnología, comercialización y capacitación.

---

## Objetivos del Sistema

### Objetivo General
Centralizar y automatizar en una sola plataforma web la gestión integral de proyectos, clientes, talento humano, finanzas, comunicación interna e indicadores estratégicos de **CODAINI**, garantizando seguridad, persistencia total y acceso diferenciado según el rol de cada usuario.

### Objetivos Específicos
- **Controlar el acceso por perfil (RBAC):** Garantizar que cada colaborador interno, directivo o cliente externo consulte y opere únicamente los módulos y datos autorizados para su cargo.
- **Estandarizar la gestión de proyectos y tareas:** Organizar entregas mediante Sprints y tablero Kanban SCRUM con trazabilidad de responsables, fechas límite, progreso, repositorios y ramas de desarrollo.
- **Optimizar la administración de RR.HH.:** Registrar y supervisar asistencia diaria, fichas laborales (cargo y área) y programas de capacitación con control de participantes.
- **Fortalecer la gestión comercial y financiera:** Dar seguimiento a cartera de clientes, requerimientos comerciales, presupuestos de proyectos e ingresos/egresos.
- **Brindar visibilidad segura al cliente:** Permitir que cada cliente consulte en tiempo real el avance de **sus propios** proyectos, entregas autorizadas y solicitudes comerciales sin exponer información interna o de terceros.
- **Asegurar trazabilidad y analítica:** Registrar acciones críticas en bitácora de auditoría (`audit_logs`), exportar reportes en CSV y ofrecer asistencia inteligente mediante IA.

---

## ¿Para qué sirve y cómo funciona?

El sistema digitaliza el flujo completo de trabajo de una empresa de desarrollo y servicios tecnológicos, conectando todas las áreas en tiempo real sobre una base de datos relacional única:

```mermaid
flowchart LR
    U["Usuario (7 Perfiles RBAC)"] --> FE["Frontend SPA (React + Vite en Vercel)"]
    FE -->|"HTTPS + Bearer JWT"| BE["API REST (PHP 8.2 + Apache en Render)"]
    BE -->|"PDO + TLS/SSL"| DB["Base de Datos (TiDB Cloud / MySQL - 17 Tablas)"]
    BE -->|"Proxy Seguro"| AI["Google Gemini API"]
    BE -.->|"Opcional"| PY["Microservicio FastAPI (Python 8001)"]
```

1. **Autenticación y Sesión:** El usuario inicia sesión en React (`/login`). El Backend valida las credenciales con `password_verify` (Bcrypt), comprueba que la cuenta esté `Activo`, carga su perfil RBAC y sus permisos desde MySQL/TiDB y emite un token **JWT (`HS256`)** válido por 24 horas.
2. **Autorización Dinámica:** En cada petición HTTP, `AuthMiddleware` verifica el JWT, revalida el estado activo y permisos actualizados en la base de datos, y restringe tanto el acceso a la ruta como los registros visibles (aislamiento de datos por usuario o empresa cliente).
3. **Persistencia Completa:** Toda operación (cambios de perfil incluida foto, proyectos, miembros, sprints, movimientos en Kanban, recordatorios, mensajes internos, movimientos financieros, solicitudes comerciales, asistencias, capacitaciones y auditoría) persiste directamente en la base de datos.

---

## Los 7 Perfiles RBAC y Control de Acceso

El sistema organiza a sus usuarios en **1 perfil Administrador**, **5 perfiles internos de Trabajadores** y **1 perfil externo de Cliente** (independientes de los roles de la metodología Scrum usada para el desarrollo del software):

| # | Perfil (`rol_codigo`) | Tipo | Responsabilidades y Accesos Principales |
| :-: | :--- | :--- | :--- |
| 1 | **Gerente General** (`gerente_general`) | Administrador | Acceso total a todos los módulos, gestión de usuarios/roles, proyectos, finanzas, reportes y bitácora de auditoría. |
| 2 | **Jefe de Desarrollo** (`jefe_desarrollo`) | Interno | Creación y edición de proyectos, asignación de equipo, administración de Sprints, gestión total de tareas y visibilidad para clientes. |
| 3 | **Desarrollador de Software** (`desarrollador`) | Interno | Consulta de sus proyectos asignados (sin presupuestos), actualización de avance/fase/rama en sus tareas, asistencia propia y capacitaciones. |
| 4 | **Recursos Humanos** (`rrhh`) | Interno | Administración de cuentas internas, fichas laborales (`cargo`, `area`), supervisión/registro manual de asistencias y gestión completa de capacitaciones. |
| 5 | **Marketing y Ventas** (`marketing_ventas`) | Interno | CRUD de cartera de clientes, consulta de proyectos comerciales y gestión de requerimientos/propuestas comerciales. |
| 6 | **Contabilidad y Finanzas** (`contabilidad_finanzas`) | Interno | Consulta de presupuestos, gestión completa de ingresos/egresos (`movimientos_financieros`), revisión de asistencias y exportación de reportes financieros. |
| 7 | **Cliente** (`cliente`) | Externo | Dashboard privado, seguimiento de **sus propios proyectos** (`cliente_id`), tareas marcadas como entregas autorizadas (`visible_cliente = 1`) y envío de solicitudes. |

---

## Módulos y Funcionalidades

- **Dashboard Segmentado (`Dashboard.tsx` / `DashboardController.php`):** Muestra KPIs, gráficos de estado y actividad adaptados automáticamente según sea Gerente/Jefaturas, Desarrollador o Cliente externo.
- **Clientes (`Clientes.tsx` / `ClienteController.php`):** Registro, búsqueda, edición y eliminación de empresas cliente con validación de RUC único.
- **Comercial y Requerimientos (`Comercial.tsx` / `ComercialController.php`):** Embudo de solicitudes (`Nueva`, `En Evaluación`, `Propuesta Enviada`, `Aprobada`, `Rechazada`) conectado tanto al equipo de Ventas como a los clientes.
- **Proyectos (`Proyectos.tsx` / `ProyectoController.php`):** Gestión de proyectos con cliente, líder responsable, miembros asignados (`proyecto_miembros`), progreso real (0–100%), fechas, estado y presupuesto protegido por permiso.
- **Tablero SCRUM y Tareas (`Tareas.tsx` / `TareaController.php` / `SprintController.php`):**
  - Vistas **Kanban**, **Lista** y **Métricas** con creación y cambio de **Sprints**.
  - Registro persistente de tipo (`Historia`, `Bug`, `Tarea`, `Épica`, `Subtarea`), fase (`Backlog`, `Por hacer`, `En progreso`, `En revisión`, `Hecho`), repositorio Git, rama/feature, *story points*, etiquetas y bandera `visible_cliente`.
- **Contabilidad y Finanzas (`Finanzas.tsx` / `FinanzaController.php`):** Control de ingresos, egresos, cuentas por cobrar, balance neto y presupuestos por proyecto.
- **Usuarios y Personal (`Usuarios.tsx`, `Trabajadores.tsx` / `UsuarioController.php`):** Alta/edición/activación de usuarios con los 7 perfiles RBAC, vinculación de clientes a su empresa, edición de cargo/área e historial individual de asistencia.
- **Asistencias (`Asistencias.tsx` / `AsistenciaController.php`):** Marcación diaria de entrada/salida (detección automática de tardanza), consulta de historial propio y registro manual por RR.HH.
- **Capacitaciones (`Capacitaciones.tsx` / `CapacitacionController.php`):** Programación y edición de cursos, autoinscripción de trabajadores y control de asistencia por participante.
- **Recordatorios (`Recordatorios.tsx` / `RecordatorioController.php`):** Agenda personal por usuario con fecha, hora, prioridad y estado completado persistente en BD.
- **Mensajería Interna y Asistente IA (`Mensajeria.tsx` / `MensajeController.php` / `GeminiController.php`):** Canal general + mensajes directos entre usuarios reales de la empresa con refresco periódico, junto a un asistente empresarial impulsado por **Google Gemini**.
- **Reportes (`Reportes.tsx`):** Visualización de distribución real de proyectos y exportación a **CSV** de Proyectos, Tareas, Asistencias, Clientes y Finanzas según permisos.
- **Auditoría (`Auditoria.tsx` / `AuditoriaController.php`):** Bitácora persistente de inicios de sesión y operaciones CRUD en el sistema.
- **Mi Perfil y Configuración (`Perfil.tsx`, `Configuracion.tsx`):** Edición de datos personales, foto de perfil persistente en BD, cambio de tema Claro/Oscuro y exportación de perfil.

---

## Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React `18.3.1`, TypeScript `5.4.5`, Vite `5.2.0`, Tailwind CSS `3.4.3`, React Router `6.22.3`, Axios `1.6.8`, Recharts `2.12.3`, Framer Motion `11.0.28`, Lucide React `0.363.0`, SweetAlert2 `11.10.8` |
| **Backend API** | PHP `8.2`, PDO (`pdo_mysql`), Apache (`mod_rewrite`, `mod_headers`), `firebase/php-jwt` (`^6.8`) + HS256 nativo, `vlucas/phpdotenv` (`^5.5`), cURL (Gemini Proxy) |
| **Base de Datos** | MySQL / TiDB Cloud (`utf8mb4_unicode_ci`, 17 tablas relacionales) |
| **Microservicio Extra** | Python `3.9+`, FastAPI, Uvicorn, Pydantic (`Backend/services_python/`) |
| **Infraestructura** | Docker (`php:8.2-apache`), Vercel (Frontend), Render (Backend), TiDB Cloud Starter (BD) |

---

## Modelo de Base de Datos (17 Tablas)

Definido en [Backend/database/schema.sql](Backend/database/schema.sql) (instalación nueva) y [Backend/database/migration_v2.sql](Backend/database/migration_v2.sql) (migración desde v1):

- **RBAC y Acceso:** `roles`, `permisos`, `rol_permiso`, `usuarios`
- **Gestión Operativa y SCRUM:** `clientes`, `proyectos`, `proyecto_miembros`, `sprints`, `tareas`
- **Talento Humano:** `asistencias`, `capacitaciones`, `capacitacion_participantes`
- **Finanzas, Comercial y Productividad:** `movimientos_financieros`, `solicitudes_comerciales`, `recordatorios`, `mensajes`, `audit_logs`

---

## Endpoints de la API REST

Definidos en [Backend/routes/api.php](Backend/routes/api.php):

- **Salud:** `GET /`, `GET /api`, `GET /api/health`
- **Autenticación y Perfil:** `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/profile`, `PUT /api/profile`
- **Roles y Usuarios:** `GET /api/roles`, `GET|POST /api/usuarios`, `GET|PUT|DELETE /api/usuarios/{id}`
- **Clientes y Comercial:** `GET|POST /api/clientes`, `GET|PUT|DELETE /api/clientes/{id}`, `GET|POST /api/comercial/solicitudes`, `PUT|DELETE /api/comercial/solicitudes/{id}`
- **Proyectos, Sprints y Tareas:** `GET|POST /api/proyectos`, `GET|PUT|DELETE /api/proyectos/{id}`, `GET|POST /api/sprints`, `PUT|DELETE /api/sprints/{id}`, `GET|POST /api/tareas`, `GET|PUT|DELETE /api/tareas/{id}`
- **Asistencias y Capacitaciones:** `GET|POST /api/asistencias`, `POST /api/asistencias/entrada`, `POST /api/asistencias/salida`, `GET /api/asistencias/mi-historial`, `GET|POST /api/capacitaciones`, `GET|PUT|DELETE /api/capacitaciones/{id}`, `GET|POST /api/capacitaciones/{id}/participantes`, `PUT /api/capacitaciones/{id}/participantes/{usuarioId}`
- **Dashboard, Finanzas, Recordatorios, Mensajes, Auditoría e IA:** `GET /api/dashboard`, `GET|POST /api/finanzas`, `PUT|DELETE /api/finanzas/{id}`, `GET|POST /api/recordatorios`, `PUT|DELETE /api/recordatorios/{id}`, `GET /api/mensajes/contactos`, `GET|POST /api/mensajes`, `GET /api/auditoria`, `POST /api/gemini/chat`

---

## Estructura del Proyecto

```text
CODAINI-Sistema-empresarial/
├── Backend/
│   ├── config/             # database.php (PDO + SSL opcional), cors.php, jwt.php
│   ├── controllers/        # 15 controladores REST (Auth, Usuario, Proyecto, Tarea, Finanza, Comercial, etc.)
│   ├── database/           # schema.sql (v2 completo) y migration_v2.sql
│   ├── middleware/         # AuthMiddleware.php (JWT + RBAC) y CorsMiddleware.php
│   ├── models/             # Usuario, Cliente, Proyecto, Tarea, Asistencia, Capacitacion
│   ├── routes/api.php      # Enrutador REST central
│   ├── services_python/    # Microservicio FastAPI complementario (puerto 8001)
│   ├── utils/              # JWT.php, Response.php, Audit.php
│   ├── Dockerfile          # Contenedor PHP 8.2 + Apache para Render/Koyeb
│   ├── .htaccess           # Reescritura Apache y bloqueo de archivos sensibles
│   ├── composer.json       # php-jwt, phpdotenv
│   └── index.php           # Front Controller
└── Frontend/
    ├── public/             # Logos e imágenes estáticas
    ├── src/
    │   ├── components/     # layout (Sidebar, Navbar), dashboard, scrum (Kanban), tables, ui
    │   ├── context/        # AuthContext.tsx (sesión + can/canAny) y ThemeContext.tsx
    │   ├── pages/          # 18 vistas (Dashboard, Proyectos, Tareas, Finanzas, Comercial, Auditoría, etc.)
    │   ├── routes/         # ProtectedRoute.tsx
    │   ├── services/       # api.ts y adapters.ts
    │   ├── types/          # Tipos TypeScript y contratos API
    │   └── utils/          # themeClasses.ts y swalTheme.ts
    ├── vercel.json         # Reescritura SPA para React Router
    ├── package.json        # Dependencias y scripts Vite
    └── vite.config.ts      # Proxy /api -> 127.0.0.1:8000 en desarrollo
```

---

## Ejecución en Entorno Local

### Requisitos previos
- **PHP >= 8.0** (con extensiones `pdo_mysql` y `curl`)
- **MySQL / MariaDB** (por ejemplo mediante XAMPP)
- **Node.js >= 18.x** y **npm**
- *(Opcional)* **Composer** y **Python 3.9+**

### 1. Base de datos
Inicia MySQL (XAMPP) e importa [Backend/database/schema.sql](Backend/database/schema.sql):
```powershell
C:\xampp\mysql\bin\mysql.exe -u root < Backend/database/schema.sql
```
*(Si ya tenías la versión v1 en local, ejecuta [Backend/database/migration_v2.sql](Backend/database/migration_v2.sql) en su lugar).*

### 2. Configurar variables de entorno
- Copia `Backend/.env.example` a `Backend/.env` y verifica `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_NAME=codaini_db`, `DB_USER=root`, `DB_PASS=`, `DB_SSL=false` y `JWT_SECRET`.
- Copia `Frontend/.env.example` a `Frontend/.env` con `VITE_API_URL=http://127.0.0.1:8000/api`.

### 3. Levantar Backend y Frontend
En dos terminales desde la raíz del proyecto:

```powershell
# Terminal 1 — Backend PHP
php -S 127.0.0.1:8000 -t Backend Backend/index.php
```

```powershell
# Terminal 2 — Frontend React + Vite
cd Frontend
npm install
npm run dev
```

Abre **http://localhost:5173** en tu navegador.

*(Opcional) Microservicio Python:*
```powershell
cd Backend/services_python
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

---

## Despliegue en Producción (100% Gratuito)

1. **Base de datos en TiDB Cloud (Starter Free):**
   - Crea un clúster `MySQL Compatible` en AWS (`us-east-1`).
   - Ejecuta [Backend/database/schema.sql](Backend/database/schema.sql) en el **SQL Editor** y obtén `Host`, `Port` (`4000`), `User` y `Password`.
2. **Backend en Render (Web Service Free con Docker):**
   - Conecta este repo en rama `main`, **Root Directory:** `Backend`, **Runtime:** `Docker`.
   - Configura variables de entorno: `APP_ENV=production`, `APP_DEBUG=false`, `DB_HOST`, `DB_PORT=4000`, `DB_NAME=codaini_db`, `DB_USER`, `DB_PASS`, `DB_SSL=true`, `JWT_SECRET`, `JWT_EXPIRE=86400`, `JWT_ALGO=HS256`, `CORS_ALLOWED_ORIGINS`, y opcionalmente `GEMINI_API_KEY`.
3. **Frontend en Vercel (Free):**
   - Importa el repo en rama `main`, **Root Directory:** `Frontend`, **Framework:** `Vite`.
   - Configura `VITE_API_URL=https://tu-backend.onrender.com/api` (sin `/` al final).
   - Actualiza `CORS_ALLOWED_ORIGINS` en Render con la URL final de Vercel.

---

## Credenciales de Acceso Demo

Las cuentas semilla creadas por [Backend/database/schema.sql](Backend/database/schema.sql) y [Backend/database/migration_v2.sql](Backend/database/migration_v2.sql) son:

| Perfil RBAC | Correo Electrónico | Contraseña |
| :--- | :--- | :--- |
| **1. Gerente General (Administrador)** | `admin@codaini.com` | `admin123` |
| **2. Jefe de Desarrollo** | `jefe.desarrollo@codaini.com` | `trabajador123` |
| **3. Desarrollador de Software** | `trabajador@codaini.com` | `trabajador123` |
| **4. Recursos Humanos** | `rrhh@codaini.com` | `trabajador123` |
| **5. Marketing y Ventas** | `marketing@codaini.com` | `trabajador123` |
| **6. Contabilidad y Finanzas** | `finanzas@codaini.com` | `trabajador123` |
| **7. Cliente (Externo)** | `cliente@codaini.com` | `cliente123` |

*(También permanece activo el usuario desarrollador adicional `maria.gomez@codaini.com` / `trabajador123`).*

---

## Seguridad y Trazabilidad

- Contraseñas cifradas con **Bcrypt** (`PASSWORD_BCRYPT`).
- Autenticación **JWT HS256** con revalidación en base de datos del estado `Activo` y permisos RBAC en cada petición.
- Registro público cerrado (`POST /api/auth/register` exige permiso `usuarios.crear`) y protección contra escalada de privilegios hacia `gerente_general`.
- Proxy IA (`/api/gemini/chat`) protegido por autenticación y permiso `ia.usar` (la `GEMINI_API_KEY` nunca se expone al navegador).
- Bloqueo de acceso web directo a `.env`, `.git` y archivos de Composer mediante [Backend/.htaccess](Backend/.htaccess) y exclusión de secretos en [Backend/.dockerignore](Backend/.dockerignore).
- Registro automático de operaciones relevantes en `audit_logs`.
