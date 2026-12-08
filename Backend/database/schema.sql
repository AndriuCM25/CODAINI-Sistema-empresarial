-- =====================================================================
-- CODAINI - Sistema Empresarial
-- Script de Base de Datos Relacional Completo (v2 - RBAC + Persistencia Total)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS codaini_db 
    CHARACTER SET utf8mb4 
    COLLATE utf8mb4_unicode_ci;

USE codaini_db;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS solicitudes_comerciales;
DROP TABLE IF EXISTS movimientos_financieros;
DROP TABLE IF EXISTS mensajes;
DROP TABLE IF EXISTS recordatorios;
DROP TABLE IF EXISTS capacitacion_participantes;
DROP TABLE IF EXISTS capacitaciones;
DROP TABLE IF EXISTS asistencias;
DROP TABLE IF EXISTS tareas;
DROP TABLE IF EXISTS sprints;
DROP TABLE IF EXISTS proyecto_miembros;
DROP TABLE IF EXISTS proyectos;
DROP TABLE IF EXISTS rol_permiso;
DROP TABLE IF EXISTS permisos;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS clientes;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 1. TABLAS RBAC: roles, permisos, rol_permiso
-- ---------------------------------------------------------------------
CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    tipo ENUM('admin', 'trabajador', 'cliente') NOT NULL,
    descripcion VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permisos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(80) NOT NULL UNIQUE,
    modulo VARCHAR(50) NOT NULL,
    descripcion VARCHAR(200) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rol_permiso (
    rol_id INT NOT NULL,
    permiso_id INT NOT NULL,
    PRIMARY KEY (rol_id, permiso_id),
    CONSTRAINT fk_rp_rol FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_rp_permiso FOREIGN KEY (permiso_id) REFERENCES permisos(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. TABLA: clientes
-- ---------------------------------------------------------------------
CREATE TABLE clientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre_empresa VARCHAR(150) NOT NULL,
    ruc VARCHAR(20) NOT NULL UNIQUE,
    contacto_nombre VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    telefono VARCHAR(30) NULL,
    estado ENUM('Activo', 'Inactivo') NOT NULL DEFAULT 'Activo',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_clientes_ruc (ruc),
    INDEX idx_clientes_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. TABLA: usuarios
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    apellidos VARCHAR(120) NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('Administrador', 'Trabajador', 'Cliente') NOT NULL DEFAULT 'Trabajador',
    rol_id INT NULL,
    telefono VARCHAR(30) NULL,
    cargo VARCHAR(100) NULL,
    area VARCHAR(100) NULL,
    cliente_id INT NULL,
    foto_perfil LONGTEXT NULL,
    estado ENUM('Activo', 'Inactivo') NOT NULL DEFAULT 'Activo',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuarios_rol FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_usuarios_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_usuarios_email (email),
    INDEX idx_usuarios_rol (rol),
    INDEX idx_usuarios_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. TABLAS: proyectos y proyecto_miembros
-- ---------------------------------------------------------------------
CREATE TABLE proyectos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(180) NOT NULL,
    descripcion TEXT NULL,
    cliente_id INT NOT NULL,
    responsable_id INT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin_estimada DATE NULL,
    presupuesto DECIMAL(12, 2) DEFAULT 0.00,
    estado ENUM('Pendiente', 'En Progreso', 'Completado', 'Cancelado') NOT NULL DEFAULT 'Pendiente',
    progreso TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_proyectos_cliente FOREIGN KEY (cliente_id) 
        REFERENCES clientes(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_proyectos_responsable FOREIGN KEY (responsable_id) 
        REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_proyectos_estado (estado),
    INDEX idx_proyectos_cliente (cliente_id),
    INDEX idx_proyectos_responsable (responsable_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE proyecto_miembros (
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
-- 5. TABLAS: sprints y tareas
-- ---------------------------------------------------------------------
CREATE TABLE sprints (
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

CREATE TABLE tareas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id INT NOT NULL,
    sprint_id INT NULL,
    titulo VARCHAR(180) NOT NULL,
    descripcion TEXT NULL,
    asignado_a INT NULL,
    prioridad ENUM('Baja', 'Media', 'Alta') NOT NULL DEFAULT 'Media',
    estado ENUM('Pendiente', 'En progreso', 'Completada') NOT NULL DEFAULT 'Pendiente',
    fase ENUM('Backlog', 'Por hacer', 'En progreso', 'En revisión', 'Hecho') NOT NULL DEFAULT 'Por hacer',
    tipo ENUM('Historia', 'Bug', 'Tarea', 'Épica', 'Subtarea') NOT NULL DEFAULT 'Tarea',
    repositorio VARCHAR(255) NULL,
    feature VARCHAR(150) NULL,
    story_points INT NULL,
    etiquetas VARCHAR(255) NULL,
    visible_cliente TINYINT(1) NOT NULL DEFAULT 0,
    fecha_vencimiento DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_tareas_proyecto FOREIGN KEY (proyecto_id) 
        REFERENCES proyectos(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_tareas_sprint FOREIGN KEY (sprint_id)
        REFERENCES sprints(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_tareas_asignado FOREIGN KEY (asignado_a) 
        REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_tareas_proyecto (proyecto_id),
    INDEX idx_tareas_asignado (asignado_a),
    INDEX idx_tareas_estado (estado),
    INDEX idx_tareas_prioridad (prioridad)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. TABLAS: asistencias y capacitaciones
-- ---------------------------------------------------------------------
CREATE TABLE asistencias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    fecha DATE NOT NULL,
    hora_entrada TIME NULL,
    hora_salida TIME NULL,
    estado ENUM('Presente', 'Tarde', 'Ausente') NOT NULL DEFAULT 'Presente',
    observaciones VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_asistencias_usuario FOREIGN KEY (usuario_id) 
        REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
    UNIQUE KEY uk_asistencia_usuario_fecha (usuario_id, fecha),
    INDEX idx_asistencias_fecha (fecha),
    INDEX idx_asistencias_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE capacitaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tema VARCHAR(200) NOT NULL,
    instructor VARCHAR(150) NOT NULL,
    fecha DATE NOT NULL,
    hora TIME NOT NULL,
    estado ENUM('Programada', 'En curso', 'Completada', 'Cancelada') NOT NULL DEFAULT 'Programada',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_capacitaciones_fecha (fecha),
    INDEX idx_capacitaciones_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE capacitacion_participantes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    capacitacion_id INT NOT NULL,
    usuario_id INT NOT NULL,
    asistencia_estado ENUM('Pendiente', 'Asistió', 'Ausente', 'Justificado') NOT NULL DEFAULT 'Pendiente',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cap_part_capacitacion FOREIGN KEY (capacitacion_id) 
        REFERENCES capacitaciones(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_cap_part_usuario FOREIGN KEY (usuario_id) 
        REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
    UNIQUE KEY uk_participante_capacitacion (capacitacion_id, usuario_id),
    INDEX idx_part_asistencia (asistencia_estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. MÓDULOS PERSISTENTES: recordatorios, mensajes, finanzas, comercial, auditoría
-- ---------------------------------------------------------------------
CREATE TABLE recordatorios (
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

CREATE TABLE mensajes (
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

CREATE TABLE movimientos_financieros (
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

CREATE TABLE solicitudes_comerciales (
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

CREATE TABLE audit_logs (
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

-- =====================================================================
-- DATOS SEMILLA (7 ROLES + PERMISOS + USUARIOS + OPERACIÓN)
-- =====================================================================
INSERT INTO roles (id, codigo, nombre, tipo, descripcion) VALUES
(1, 'gerente_general',       'Gerente General',                   'admin',      'Administrador total del sistema empresarial'),
(2, 'jefe_desarrollo',       'Jefe de Desarrollo',                'trabajador', 'Líder de proyectos, asignación de tareas y entregas'),
(3, 'desarrollador',         'Desarrollador de Software',         'trabajador', 'Ejecución y seguimiento técnico de tareas asignadas'),
(4, 'rrhh',                  'Responsable de Recursos Humanos',   'trabajador', 'Gestión de personal, asistencias y capacitaciones'),
(5, 'marketing_ventas',      'Responsable de Marketing y Ventas', 'trabajador', 'Gestión de clientes y requerimientos comerciales'),
(6, 'contabilidad_finanzas', 'Responsable de Contabilidad',       'trabajador', 'Control presupuestal, movimientos financieros y reportes'),
(7, 'cliente',               'Cliente',                           'cliente',    'Seguimiento de sus proyectos y entregas autorizadas');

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
('ia.usar',                 'mensajeria',     'Utilizar el asistente empresarial IA');

INSERT INTO rol_permiso (rol_id, permiso_id) SELECT 1, id FROM permisos;

INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 2, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'trabajadores.ver', 'clientes.ver',
    'proyectos.ver_todos', 'proyectos.crear', 'proyectos.editar', 'proyectos.ver_presupuesto',
    'tareas.ver_todas', 'tareas.crear', 'tareas.editar_todas', 'tareas.eliminar', 'sprints.gestionar',
    'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse',
    'comercial.ver', 'reportes.ver', 'ia.usar'
);

INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 3, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'trabajadores.ver', 'proyectos.ver_propios',
    'tareas.ver_propias', 'tareas.editar_propias',
    'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse', 'ia.usar'
);

INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 4, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'usuarios.ver', 'usuarios.crear', 'usuarios.editar',
    'trabajadores.ver', 'trabajadores.gestionar',
    'asistencias.ver_todas', 'asistencias.ver_propias', 'asistencias.marcar', 'asistencias.gestionar',
    'capacitaciones.ver', 'capacitaciones.gestionar', 'capacitaciones.inscribirse',
    'reportes.ver', 'ia.usar'
);

INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 5, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'clientes.ver', 'clientes.crear', 'clientes.editar', 'clientes.eliminar',
    'proyectos.ver_todos', 'proyectos.ver_presupuesto',
    'comercial.ver', 'comercial.gestionar',
    'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse', 'reportes.ver', 'ia.usar'
);

INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 6, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'trabajadores.ver', 'clientes.ver',
    'proyectos.ver_todos', 'proyectos.ver_presupuesto',
    'asistencias.ver_todas', 'asistencias.ver_propias', 'asistencias.marcar',
    'capacitaciones.ver', 'capacitaciones.inscribirse',
    'finanzas.ver', 'finanzas.gestionar', 'reportes.ver', 'ia.usar'
);

INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT 7, id FROM permisos WHERE codigo IN (
    'dashboard.ver', 'proyectos.ver_propios', 'tareas.ver_propias',
    'comercial.ver', 'comercial.gestionar', 'ia.usar'
);

INSERT INTO clientes (id, nombre_empresa, ruc, contacto_nombre, email, telefono, estado) VALUES
(1, 'Innovatech Solutions S.A.C.', '20601234567', 'Carlos Rodríguez', 'contacto@innovatech.pe', '+51 934567890', 'Activo'),
(2, 'Distribuidora del Norte E.I.R.L.', '20509876543', 'Ana Martínez', 'ventas@distnorte.com', '+51 945678901', 'Activo'),
(3, 'Servicios Globales Perú S.A.', '20401122334', 'Roberto Silva', 'gerencia@serviciosglobales.pe', '+51 956789012', 'Activo');

INSERT INTO usuarios (id, nombre, apellidos, email, password_hash, rol, rol_id, telefono, cargo, area, cliente_id, estado) VALUES
(1, 'Administrador', 'CODAINI', 'admin@codaini.com', '$2y$10$RhaFrjuEys4ZzP9iJSaCEu5TydbGmw8tWOFxmrPUAA/QS17ByJkX.', 'Administrador', 1, '+51 987654321', 'Gerente General', 'Dirección', NULL, 'Activo'),
(2, 'Trabajador', 'CODAINI', 'trabajador@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 3, '+51 912345678', 'Desarrollador Full Stack', 'Tecnología', NULL, 'Activo'),
(3, 'María', 'Gómez', 'maria.gomez@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 3, '+51 923456789', 'Diseñadora UI/UX & Frontend', 'Tecnología', NULL, 'Activo'),
(4, 'Cliente', 'CODAINI', 'cliente@codaini.com', '$2y$10$MFVbQEcT.or.HO9IEG3XA.WXd4w60VMzRAYIQCNKSwZZj1BRMuQIW', 'Cliente', 7, '+51 934567890', 'Contacto Cliente', 'Externo', 1, 'Activo'),
(5, 'Andriu', 'Cárdenas', 'jefe.desarrollo@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 2, '+51 941111222', 'Jefe de Desarrollo', 'Tecnología', NULL, 'Activo'),
(6, 'Lucía', 'Vargas', 'rrhh@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 4, '+51 942222333', 'Responsable de RR.HH.', 'Recursos Humanos', NULL, 'Activo'),
(7, 'Sofía', 'Mendoza', 'marketing@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 5, '+51 943333444', 'Responsable de Marketing y Ventas', 'Comercial', NULL, 'Activo'),
(8, 'Ricardo', 'Paredes', 'finanzas@codaini.com', '$2y$10$9QO5hdCdf6RJI2SVJHGfteuy8S0KvUMJYJfKBcoQI0ShL.MSpCxM6', 'Trabajador', 6, '+51 944444555', 'Contador General', 'Contabilidad y Finanzas', NULL, 'Activo');

INSERT INTO proyectos (id, nombre, descripcion, cliente_id, responsable_id, fecha_inicio, fecha_fin_estimada, presupuesto, estado, progreso) VALUES
(1, 'Sistema ERP y Facturación Electrónica', 'Desarrollo de plataforma cloud empresarial para facturación SUNAT y control de stock.', 1, 2, '2025-01-15', '2025-06-30', 25000.00, 'En Progreso', 65),
(2, 'Portal Web E-commerce B2B', 'Tienda virtual con pasarela de pagos y sincronización con almacén.', 2, 3, '2025-02-01', '2025-05-15', 14500.00, 'Pendiente', 15),
(3, 'App Móvil de Gestión de Pedidos', 'Aplicación móvil en React Native para repartidores y supervisores.', 1, 2, '2024-10-01', '2025-01-10', 18000.00, 'Completado', 100);

INSERT INTO proyecto_miembros (proyecto_id, usuario_id, rol_en_proyecto) VALUES
(1, 2, 'Desarrollador Backend'),
(1, 3, 'Desarrollador Frontend'),
(2, 3, 'Desarrollador Frontend'),
(3, 2, 'Desarrollador Full Stack');

INSERT INTO sprints (id, nombre, objetivo, proyecto_id, fecha_inicio, fecha_fin, estado) VALUES
(1, 'Sprint 1', 'Establecer base del sistema y BD', 1, '2026-10-01', '2026-10-14', 'Completado'),
(2, 'Sprint 2', 'Módulos core y autenticación JWT', 1, '2026-10-15', '2026-10-28', 'Completado'),
(3, 'Sprint 3', 'Dashboard, RBAC y persistencia total', 1, '2026-11-01', '2026-12-20', 'Activo'),
(4, 'Sprint 4', 'Reportes financieros y mejoras UX', 2, '2026-12-21', '2027-01-10', 'Planificado');

INSERT INTO tareas (id, proyecto_id, sprint_id, titulo, descripcion, asignado_a, prioridad, estado, fase, tipo, repositorio, feature, story_points, visible_cliente, fecha_vencimiento) VALUES
(1, 1, 1, 'Diseño del esquema de base de datos MySQL', 'Creación de tablas relacionales y normalización para el ERP.', 2, 'Alta', 'Completada', 'Hecho', 'Historia', NULL, NULL, 5, 1, '2025-01-20'),
(2, 1, 3, 'Implementación de autenticación JWT', 'Endpoints de login y protección de rutas en PHP REST API.', 2, 'Alta', 'En progreso', 'En progreso', 'Historia', 'https://github.com/AndriuCM25/CODAINI-Sistema-empresarial', 'feat/auth-jwt', 8, 1, '2025-02-15'),
(3, 1, 3, 'Maquetación del Dashboard en React', 'Componentes visuales con Tailwind CSS y Recharts.', 3, 'Media', 'Pendiente', 'Por hacer', 'Tarea', NULL, 'feat/dashboard-ui', 5, 0, '2025-02-28'),
(4, 2, 4, 'Diseño UI/UX de catálogo y checkout', 'Prototipos en Figma y exportación de tokens de diseño.', 3, 'Media', 'Pendiente', 'Backlog', 'Historia', NULL, 'feat/ecommerce-ui', 3, 1, '2025-03-10');

INSERT INTO asistencias (usuario_id, fecha, hora_entrada, hora_salida, estado, observaciones) VALUES
(2, CURRENT_DATE(), '08:58:00', NULL, 'Presente', 'Ingreso puntual a guardia matutina'),
(3, CURRENT_DATE(), '09:12:00', NULL, 'Tarde', 'Retraso de 12 minutos por tráfico vehicular');

INSERT INTO capacitaciones (id, tema, instructor, fecha, hora, estado) VALUES
(1, 'Arquitectura Limpia y APIs REST con PHP', 'Ing. Andriu C.', '2025-03-20', '18:00:00', 'Programada'),
(2, 'Optimización y Rendimiento en React 19', 'Ing. Marcos V.', '2025-03-27', '18:30:00', 'Programada');

INSERT INTO capacitacion_participantes (capacitacion_id, usuario_id, asistencia_estado) VALUES
(1, 2, 'Pendiente'),
(1, 3, 'Pendiente');

INSERT INTO movimientos_financieros (id, proyecto_id, tipo, categoria, descripcion, monto, fecha, estado, registrado_por) VALUES
(1, 1, 'Ingreso', 'Facturación Proyecto', 'Adelanto 50% Sistema ERP y Facturación', 12500.00, '2026-11-05', 'Pagado', 1),
(2, 1, 'Egreso', 'Infraestructura Cloud', 'Servidores y certificados anuales', 1450.00, '2026-11-12', 'Pagado', 1),
(3, 2, 'Ingreso', 'Facturación Proyecto', 'Cuota inicial Portal E-commerce B2B', 5000.00, '2026-12-01', 'Pendiente', 1);

INSERT INTO solicitudes_comerciales (id, cliente_id, titulo, descripcion, monto_estimado, estado, responsable_id, creado_por) VALUES
(1, 1, 'Módulo adicional de inventario multi-almacén', 'Solicitud de ampliación para conectar 3 almacenes en Lima y Arequipa.', 8500.00, 'En Evaluación', 1, 4),
(2, 2, 'Integración con pasarela Culqi / Niubiz', 'Requerimiento comercial para pagos con tarjeta en el portal B2B.', 4200.00, 'Propuesta Enviada', 1, 1);
