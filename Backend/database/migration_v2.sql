-- =====================================================================
-- CODAINI - Migración v2: RBAC (7 Perfiles) + Persistencia Completa
-- Compatible con TiDB Cloud, MariaDB y MySQL 8
-- Ejecutar una sola vez sobre la base de datos codaini_db existente.
-- =====================================================================

USE codaini_db;

-- ---------------------------------------------------------------------
-- 1. TABLAS RBAC: roles, permisos, rol_permiso
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    tipo ENUM('admin', 'trabajador', 'cliente') NOT NULL,
    descripcion VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permisos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(80) NOT NULL UNIQUE,
    modulo VARCHAR(50) NOT NULL,
    descripcion VARCHAR(200) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rol_permiso (
    rol_id INT NOT NULL,
    permiso_id INT NOT NULL,
    PRIMARY KEY (rol_id, permiso_id),
    CONSTRAINT fk_rp_rol FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_rp_permiso FOREIGN KEY (permiso_id) REFERENCES permisos(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. AMPLIACIÓN DE TABLA usuarios
-- ---------------------------------------------------------------------
ALTER TABLE usuarios
    ADD COLUMN apellidos VARCHAR(120) NULL AFTER nombre,
    ADD COLUMN rol_id INT NULL AFTER rol,
    ADD COLUMN cargo VARCHAR(100) NULL AFTER telefono,
    ADD COLUMN area VARCHAR(100) NULL AFTER cargo,
    ADD COLUMN cliente_id INT NULL AFTER area,
    ADD COLUMN foto_perfil LONGTEXT NULL AFTER cliente_id;

ALTER TABLE usuarios
    ADD CONSTRAINT fk_usuarios_rol FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE usuarios
    ADD CONSTRAINT fk_usuarios_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------
-- 3. AMPLIACIÓN DE proyectos + TABLA proyecto_miembros
-- ---------------------------------------------------------------------
ALTER TABLE proyectos
    ADD COLUMN progreso TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER estado;

CREATE TABLE IF NOT EXISTS proyecto_miembros (
    id INT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id INT NOT NULL,
    usuario_id INT NOT NULL,
    rol_en_proyecto VARCHAR(80) NOT NULL DEFAULT 'Desarrollador',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pm_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_pm_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
    UNIQUE KEY uk_proyecto_usuario (proyecto_id, usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. TABLA sprints + AMPLIACIÓN DE tareas (SCRUM + visibilidad cliente)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sprints (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    objetivo VARCHAR(255) NULL,
    proyecto_id INT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    estado ENUM('Planificado', 'Activo', 'Completado') NOT NULL DEFAULT 'Planificado',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_sprints_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE tareas
    ADD COLUMN sprint_id INT NULL AFTER proyecto_id,
    ADD COLUMN fase ENUM('Backlog', 'Por hacer', 'En progreso', 'En revisión', 'Hecho') NOT NULL DEFAULT 'Por hacer' AFTER estado,
    ADD COLUMN tipo ENUM('Historia', 'Bug', 'Tarea', 'Épica', 'Subtarea') NOT NULL DEFAULT 'Tarea' AFTER fase,
    ADD COLUMN repositorio VARCHAR(255) NULL AFTER tipo,
    ADD COLUMN feature VARCHAR(150) NULL AFTER repositorio,
    ADD COLUMN story_points INT NULL AFTER feature,
    ADD COLUMN etiquetas VARCHAR(255) NULL AFTER story_points,
    ADD COLUMN visible_cliente TINYINT(1) NOT NULL DEFAULT 0 AFTER etiquetas;

ALTER TABLE tareas
    ADD CONSTRAINT fk_tareas_sprint FOREIGN KEY (sprint_id) REFERENCES sprints(id) ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------
-- 5. NUEVOS MÓDULOS PERSISTENTES: recordatorios, mensajes, finanzas, comercial, auditoría
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recordatorios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    descripcion TEXT NULL,
    fecha DATE NOT NULL,
    hora TIME NULL,
    prioridad ENUM('Baja', 'Media', 'Alta') NOT NULL DEFAULT 'Media',
    completado TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_rec_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX idx_rec_usuario (usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mensajes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    remitente_id INT NOT NULL,
    destinatario_id INT NULL,
    contenido TEXT NOT NULL,
    leido TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_msg_remitente FOREIGN KEY (remitente_id) REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_msg_destinatario FOREIGN KEY (destinatario_id) REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX idx_msg_remitente (remitente_id),
    INDEX idx_msg_destinatario (destinatario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movimientos_financieros (
    id INT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id INT NULL,
    tipo ENUM('Ingreso', 'Egreso') NOT NULL,
    categoria VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    monto DECIMAL(12, 2) NOT NULL,
    fecha DATE NOT NULL,
    estado ENUM('Pendiente', 'Pagado', 'Anulado') NOT NULL DEFAULT 'Pendiente',
    registrado_por INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_fin_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_fin_usuario FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_fin_tipo (tipo),
    INDEX idx_fin_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS solicitudes_comerciales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cliente_id INT NULL,
    titulo VARCHAR(180) NOT NULL,
    descripcion TEXT NULL,
    monto_estimado DECIMAL(12, 2) NULL,
    estado ENUM('Nueva', 'En Evaluación', 'Propuesta Enviada', 'Aprobada', 'Rechazada') NOT NULL DEFAULT 'Nueva',
    responsable_id INT NULL,
    creado_por INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_sol_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_sol_resp FOREIGN KEY (responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_sol_creador FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_sol_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NULL,
    accion VARCHAR(60) NOT NULL,
    modulo VARCHAR(60) NOT NULL,
    registro_id INT NULL,
    detalle VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_audit_modulo (modulo),
    INDEX idx_audit_fecha (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. SEMILLA DE LOS 7 ROLES Y PERMISOS RBAC
-- ---------------------------------------------------------------------
INSERT INTO roles (id, codigo, nombre, tipo, descripcion) VALUES
(1, 'gerente_general',       'Gerente General',                   'admin',      'Administrador total del sistema empresarial'),
(2, 'jefe_desarrollo',       'Jefe de Desarrollo',                'trabajador', 'Líder de proyectos, asignación de tareas y entregas'),
(3, 'desarrollador',         'Desarrollador de Software',         'trabajador', 'Ejecución y seguimiento técnico de tareas asignadas'),
(4, 'rrhh',                  'Responsable de Recursos Humanos',   'trabajador', 'Gestión de personal, asistencias y capacitaciones'),
(5, 'marketing_ventas',      'Responsable de Marketing y Ventas', 'trabajador', 'Gestión de clientes y requerimientos comerciales'),
(6, 'contabilidad_finanzas', 'Responsable de Contabilidad',       'trabajador', 'Control presupuestal, movimientos financieros y reportes'),
(7, 'cliente',               'Cliente',                           'cliente',    'Seguimiento de sus proyectos y entregas autorizadas')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), tipo = VALUES(tipo), descripcion = VALUES(descripcion);

INSERT INTO permisos (codigo, modulo, descripcion) VALUES
('dashboard.ver',           'dashboard',      'Acceso al panel principal'),
('usuarios.ver',            'usuarios',       'Listar y consultar usuarios'),
('usuarios.crear',          'usuarios',       'Crear usuarios'),
('usuarios.editar',         'usuarios',       'Editar usuarios'),
('usuarios.eliminar',       'usuarios',       'Eliminar usuarios'),
('trabajadores.ver',        'trabajadores',   'Ver directorio de trabajadores'),
('trabajadores.gestionar',  'trabajadores',   'Editar cargo, área e historial del personal'),
('clientes.ver',            'clientes',       'Ver cartera de clientes'),
('clientes.crear',          'clientes',       'Registrar clientes'),
('clientes.editar',         'clientes',       'Editar clientes'),
('clientes.eliminar',       'clientes',       'Eliminar clientes'),
('proyectos.ver_todos',     'proyectos',      'Ver todos los proyectos de la empresa'),
('proyectos.ver_propios',   'proyectos',      'Ver proyectos asignados o propios'),
('proyectos.crear',         'proyectos',      'Crear nuevos proyectos'),
('proyectos.editar',        'proyectos',      'Editar proyectos, fechas y progreso'),
('proyectos.eliminar',      'proyectos',      'Eliminar proyectos'),
('proyectos.ver_presupuesto','proyectos',     'Visualizar presupuestos económicos'),
('tareas.ver_todas',        'tareas',         'Ver todas las tareas del sistema'),
('tareas.ver_propias',      'tareas',         'Ver tareas asignadas o autorizadas'),
('tareas.crear',            'tareas',         'Crear nuevas tareas'),
('tareas.editar_todas',     'tareas',         'Editar y reasignar cualquier tarea'),
('tareas.editar_propias',   'tareas',         'Actualizar estado y avance de tareas asignadas'),
('tareas.eliminar',         'tareas',         'Eliminar tareas'),
('sprints.gestionar',       'tareas',         'Crear y administrar sprints'),
('asistencias.ver_todas',   'asistencias',    'Ver asistencias de todo el personal'),
('asistencias.ver_propias', 'asistencias',    'Ver historial propio de asistencia'),
('asistencias.marcar',      'asistencias',    'Marcar entrada y salida diaria'),
('asistencias.gestionar',   'asistencias',    'Registrar o corregir asistencias de terceros'),
('capacitaciones.ver',      'capacitaciones', 'Ver catálogo de capacitaciones'),
('capacitaciones.gestionar','capacitaciones', 'Crear, editar y eliminar capacitaciones'),
('capacitaciones.inscribirse','capacitaciones','Inscribirse en capacitaciones'),
('finanzas.ver',            'finanzas',       'Consultar movimientos financieros y presupuestos'),
('finanzas.gestionar',      'finanzas',       'Registrar, editar y anular movimientos financieros'),
('comercial.ver',           'comercial',      'Ver solicitudes y requerimientos comerciales'),
('comercial.gestionar',     'comercial',      'Crear, actualizar y dar seguimiento comercial'),
('reportes.ver',            'reportes',       'Ver estadísticas y exportar reportes'),
('auditoria.ver',           'auditoria',      'Consultar bitácora de auditoría del sistema'),
('ia.usar',                 'mensajeria',     'Utilizar el asistente empresarial IA')
ON DUPLICATE KEY UPDATE modulo = VALUES(modulo), descripcion = VALUES(descripcion);

-- Limpiar y asignar matriz exacta rol_permiso
DELETE FROM rol_permiso;

-- 1. Gerente General: todos los permisos
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 1, id FROM permisos;

-- 2. Jefe de Desarrollo / Líder de Proyectos
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 2, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'trabajadores.ver', 'clientes.ver',
    'proyectos.ver_todos', 'proyectos.crear', 'proyectos.editar', 'proyectos.ver_presupuesto',
    'tareas.ver_todas', 'tareas.crear', 'tareas.editar_todas', 'tareas.eliminar', 'sprints.gestionar',
    'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse',
    'comercial.ver', 'reportes.ver', 'ia.usar'
);

-- 3. Desarrollador de Software
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 3, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'trabajadores.ver',
    'proyectos.ver_propios',
    'tareas.ver_propias', 'tareas.editar_propias',
    'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse',
    'ia.usar'
);

-- 4. Responsable de Recursos Humanos
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 4, id FROM permisos WHERE codigo IN (
    'dashboard.ver',
    'usuarios.ver', 'usuarios.crear', 'usuarios.editar',
    'trabajadores.ver', 'trabajadores.gestionar',
    'asistencias.ver_todas', 'asistencias.ver_propias', 'asistencias.marcar', 'asistencias.gestionar',
    'capacitaciones.ver', 'capacitaciones.gestionar', 'capacitaciones.inscribirse',
    'reportes.ver', 'ia.usar'
);

-- 5. Responsable de Marketing y Ventas
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 5, id FROM permisos WHERE codigo IN (
    'dashboard.ver',
    'clientes.ver', 'clientes.crear', 'clientes.editar', 'clientes.eliminar',
    'proyectos.ver_todos', 'proyectos.ver_presupuesto',
    'comercial.ver', 'comercial.gestionar',
    'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse',
    'reportes.ver', 'ia.usar'
);

-- 6. Responsable de Contabilidad y Finanzas
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 6, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'trabajadores.ver', 'clientes.ver',
    'proyectos.ver_todos', 'proyectos.ver_presupuesto',
    'asistencias.ver_todas', 'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse',
    'finanzas.ver', 'finanzas.gestionar',
    'reportes.ver', 'ia.usar'
);

-- 7. Cliente (Externo)
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 7, id FROM permisos WHERE codigo IN (
    'dashboard.ver',
    'proyectos.ver_propios',
    'tareas.ver_propias',
    'comercial.ver', 'comercial.gestionar',
    'ia.usar'
);

-- ---------------------------------------------------------------------
-- 7. MIGRAR USUARIOS EXISTENTES + CREAR DEMO DE LOS 7 PERFILES
-- ---------------------------------------------------------------------
UPDATE usuarios SET rol_id = 1, cargo = 'Gerente General', area = 'Dirección' WHERE id = 1;
UPDATE usuarios SET rol_id = 3, cargo = 'Desarrollador Full Stack', area = 'Tecnología' WHERE id = 2;
UPDATE usuarios SET rol_id = 3, cargo = 'Diseñadora UI/UX & Frontend', area = 'Tecnología' WHERE id = 3;
UPDATE usuarios SET rol_id = 7, cargo = 'Contacto Cliente', area = 'Externo', cliente_id = 1 WHERE id = 4;

-- Perfiles internos adicionales (clave: trabajador123)
INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, rol_id, telefono, cargo, area, estado)
VALUES
('Andriu', 'Cárdenas', 'jefe.desarrollo@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 2, '+51 941111222', 'Jefe de Desarrollo', 'Tecnología', 'Activo'),
('Lucía', 'Vargas', 'rrhh@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 4, '+51 942222333', 'Responsable de RR.HH.', 'Recursos Humanos', 'Activo'),
('Sofía', 'Mendoza', 'marketing@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 5, '+51 943333444', 'Responsable de Marketing y Ventas', 'Comercial', 'Activo'),
('Ricardo', 'Paredes', 'finanzas@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 6, '+51 944444555', 'Contador General', 'Contabilidad y Finanzas', 'Activo')
ON DUPLICATE KEY UPDATE rol_id = VALUES(rol_id), cargo = VALUES(cargo), area = VALUES(area);

-- ---------------------------------------------------------------------
-- 8. DATOS INICIALES PARA SPRINTS, PROYECTOS, MIEMBROS Y NUEVOS MÓDULOS
-- ---------------------------------------------------------------------
UPDATE proyectos SET progreso = 65 WHERE id = 1;
UPDATE proyectos SET progreso = 15 WHERE id = 2;
UPDATE proyectos SET progreso = 100 WHERE id = 3;

INSERT IGNORE INTO proyecto_miembros (proyecto_id, usuario_id, rol_en_proyecto) VALUES
(1, 2, 'Desarrollador Backend'),
(1, 3, 'Desarrollador Frontend'),
(2, 3, 'Desarrollador Frontend'),
(3, 2, 'Desarrollador Full Stack');

INSERT INTO sprints (id, nombre, objetivo, proyecto_id, fecha_inicio, fecha_fin, estado) VALUES
(1, 'Sprint 1', 'Establecer base del sistema y BD', 1, '2026-10-01', '2026-10-14', 'Completado'),
(2, 'Sprint 2', 'Módulos core y autenticación JWT', 1, '2026-10-15', '2026-10-28', 'Completado'),
(3, 'Sprint 3', 'Dashboard, RBAC y persistencia total', 1, '2026-11-01', '2026-12-20', 'Activo'),
(4, 'Sprint 4', 'Reportes financieros y mejoras UX', 2, '2026-12-21', '2027-01-10', 'Planificado')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), estado = VALUES(estado);

UPDATE tareas SET sprint_id = 1, fase = 'Hecho', tipo = 'Historia', story_points = 5, visible_cliente = 1 WHERE id = 1;
UPDATE tareas SET sprint_id = 3, fase = 'En progreso', tipo = 'Historia', story_points = 8, repositorio = 'https://github.com/AndriuCM25/CODAINI-Sistema-empresarial', feature = 'feat/auth-jwt', visible_cliente = 1 WHERE id = 2;
UPDATE tareas SET sprint_id = 3, fase = 'Por hacer', tipo = 'Tarea', story_points = 5, feature = 'feat/dashboard-ui', visible_cliente = 0 WHERE id = 3;
UPDATE tareas SET sprint_id = 4, fase = 'Backlog', tipo = 'Historia', story_points = 3, feature = 'feat/ecommerce-ui', visible_cliente = 1 WHERE id = 4;

INSERT IGNORE INTO movimientos_financieros (id, proyecto_id, tipo, categoria, descripcion, monto, fecha, estado, registrado_por) VALUES
(1, 1, 'Ingreso', 'Facturación Proyecto', 'Adelanto 50% Sistema ERP y Facturación', 12500.00, '2026-11-05', 'Pagado', 1),
(2, 1, 'Egreso', 'Infraestructura Cloud', 'Servidores y certificados anuales', 1450.00, '2026-11-12', 'Pagado', 1),
(3, 2, 'Ingreso', 'Facturación Proyecto', 'Cuota inicial Portal E-commerce B2B', 5000.00, '2026-12-01', 'Pendiente', 1);

INSERT IGNORE INTO solicitudes_comerciales (id, cliente_id, titulo, descripcion, monto_estimado, estado, responsable_id, creado_por) VALUES
(1, 1, 'Módulo adicional de inventario multi-almacén', 'Solicitud de ampliación para conectar 3 almacenes en Lima y Arequipa.', 8500.00, 'En Evaluación', 1, 4),
(2, 2, 'Integración con pasarela Culqi / Niubiz', 'Requerimiento comercial para pagos con tarjeta en el portal B2B.', 4200.00, 'Propuesta Enviada', 1, 1);
