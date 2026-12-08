<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Middleware\AuthMiddleware;
use PDO;

class MensajeController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    /**
     * GET /api/mensajes/contactos
     */
    public function contactos(): void
    {
        $user = AuthMiddleware::authenticate();
        $isCliente = ($user['rol_codigo'] ?? '') === 'cliente' || ($user['rol'] ?? '') === 'Cliente';

        // Clientes solo ven contacto general / equipo coordinador; internos ven todo el equipo activo
        if ($isCliente) {
            $stmt = $this->db->prepare("
                SELECT u.id, u.nombre, u.apellidos, u.foto_perfil, COALESCE(r.nombre, u.rol) AS rol
                FROM usuarios u
                LEFT JOIN roles r ON u.rol_id = r.id
                WHERE u.estado = 'Activo' AND u.id != :uid AND r.codigo IN ('gerente_general', 'jefe_desarrollo', 'marketing_ventas')
                ORDER BY u.nombre ASC
            ");
        } else {
            $stmt = $this->db->prepare("
                SELECT u.id, u.nombre, u.apellidos, u.foto_perfil, COALESCE(r.nombre, u.rol) AS rol
                FROM usuarios u
                LEFT JOIN roles r ON u.rol_id = r.id
                WHERE u.estado = 'Activo' AND u.id != :uid
                ORDER BY u.nombre ASC
            ");
        }
        $stmt->execute([':uid' => (int)$user['id']]);
        Response::success($stmt->fetchAll());
    }

    /**
     * GET /api/mensajes
     */
    public function index(): void
    {
        $user = AuthMiddleware::authenticate();
        $uid = (int)$user['id'];
        $conId = isset($_GET['con_id']) && $_GET['con_id'] !== 'todos' ? (int)$_GET['con_id'] : null;

        if ($conId === null) {
            $stmt = $this->db->query("
                SELECT m.id, m.remitente_id, m.destinatario_id, m.contenido, m.leido, m.created_at,
                       CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS remitente_nombre,
                       COALESCE(r.nombre, u.rol) AS remitente_rol
                FROM mensajes m
                INNER JOIN usuarios u ON m.remitente_id = u.id
                LEFT JOIN roles r ON u.rol_id = r.id
                WHERE m.destinatario_id IS NULL
                ORDER BY m.created_at ASC, m.id ASC
                LIMIT 200
            ");
            Response::success($stmt->fetchAll());
            return;
        }

        // Marcar como leídos los mensajes entrantes de esta conversación
        $mark = $this->db->prepare("UPDATE mensajes SET leido = 1 WHERE remitente_id = :con AND destinatario_id = :uid AND leido = 0");
        $mark->execute([':con' => $conId, ':uid' => $uid]);

        $stmt = $this->db->prepare("
            SELECT m.id, m.remitente_id, m.destinatario_id, m.contenido, m.leido, m.created_at,
                   CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS remitente_nombre,
                   COALESCE(r.nombre, u.rol) AS remitente_rol
            FROM mensajes m
            INNER JOIN usuarios u ON m.remitente_id = u.id
            LEFT JOIN roles r ON u.rol_id = r.id
            WHERE (m.remitente_id = :uid1 AND m.destinatario_id = :con1)
               OR (m.remitente_id = :con2 AND m.destinatario_id = :uid2)
            ORDER BY m.created_at ASC, m.id ASC
            LIMIT 200
        ");
        $stmt->execute([':uid1' => $uid, ':con1' => $conId, ':con2' => $conId, ':uid2' => $uid]);
        Response::success($stmt->fetchAll());
    }

    /**
     * POST /api/mensajes
     */
    public function store(): void
    {
        $user = AuthMiddleware::authenticate();
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $contenido = trim($input['contenido'] ?? '');
        if (empty($contenido)) {
            Response::error('El contenido del mensaje es obligatorio.', 422);
        }

        $dest = $input['destinatario_id'] ?? null;
        $destId = ($dest !== null && $dest !== '' && $dest !== 'todos') ? (int)$dest : null;

        $stmt = $this->db->prepare("
            INSERT INTO mensajes (remitente_id, destinatario_id, contenido, leido)
            VALUES (:rem, :dest, :cont, 0)
        ");
        $stmt->execute([
            ':rem'  => (int)$user['id'],
            ':dest' => $destId,
            ':cont' => $contenido,
        ]);

        $id = (int)$this->db->lastInsertId();
        $row = $this->db->query("
            SELECT m.id, m.remitente_id, m.destinatario_id, m.contenido, m.leido, m.created_at,
                   CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS remitente_nombre,
                   COALESCE(r.nombre, u.rol) AS remitente_rol
            FROM mensajes m
            INNER JOIN usuarios u ON m.remitente_id = u.id
            LEFT JOIN roles r ON u.rol_id = r.id
            WHERE m.id = {$id}
        ")->fetch();

        Response::success($row, 'Mensaje enviado', 201);
    }
}
