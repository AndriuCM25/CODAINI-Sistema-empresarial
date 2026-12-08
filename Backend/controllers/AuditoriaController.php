<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Middleware\AuthMiddleware;
use PDO;

class AuditoriaController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        AuthMiddleware::requirePermission('auditoria.ver');
        $stmt = $this->db->query("
            SELECT a.*,
                   CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS usuario_nombre,
                   COALESCE(r.nombre, u.rol) AS usuario_rol
            FROM audit_logs a
            LEFT JOIN usuarios u ON a.usuario_id = u.id
            LEFT JOIN roles r ON u.rol_id = r.id
            ORDER BY a.id DESC
            LIMIT 100
        ");
        Response::success($stmt->fetchAll());
    }
}
