<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;
use PDO;

class SprintController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        AuthMiddleware::requireAnyPermission(['tareas.ver_todas', 'tareas.ver_propias']);
        $stmt = $this->db->query("
            SELECT s.*, p.nombre AS proyecto_nombre
            FROM sprints s
            LEFT JOIN proyectos p ON s.proyecto_id = p.id
            ORDER BY s.id ASC
        ");
        Response::success($stmt->fetchAll());
    }

    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('sprints.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $nombre = trim($input['nombre'] ?? '');
        $fechaInicio = $input['fecha_inicio'] ?? $input['fechaInicio'] ?? date('Y-m-d');
        $fechaFin = $input['fecha_fin'] ?? $input['fechaFin'] ?? date('Y-m-d', strtotime('+14 days'));

        if (empty($nombre)) {
            Response::error('El nombre del sprint es obligatorio.', 422);
        }

        $stmt = $this->db->prepare("
            INSERT INTO sprints (nombre, objetivo, proyecto_id, fecha_inicio, fecha_fin, estado)
            VALUES (:nombre, :objetivo, :proyecto_id, :fecha_inicio, :fecha_fin, :estado)
        ");
        $stmt->execute([
            ':nombre'       => $nombre,
            ':objetivo'     => $input['objetivo'] ?? null,
            ':proyecto_id'  => !empty($input['proyecto_id']) ? (int)$input['proyecto_id'] : null,
            ':fecha_inicio' => $fechaInicio,
            ':fecha_fin'    => $fechaFin,
            ':estado'       => $input['estado'] ?? 'Planificado',
        ]);

        $id = (int)$this->db->lastInsertId();
        $row = $this->db->query("SELECT s.*, p.nombre AS proyecto_nombre FROM sprints s LEFT JOIN proyectos p ON s.proyecto_id = p.id WHERE s.id = {$id}")->fetch();
        Audit::log($user['id'], 'CREATE', 'sprints', $id, "Creó {$nombre}");

        Response::success($row, 'Sprint creado correctamente', 201);
    }

    public function update(int $id): void
    {
        $user = AuthMiddleware::requirePermission('sprints.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $fields = [];
        $params = [':id' => $id];
        foreach (['nombre', 'objetivo', 'proyecto_id', 'fecha_inicio', 'fecha_fin', 'estado'] as $f) {
            if (array_key_exists($f, $input)) {
                $fields[] = "{$f} = :{$f}";
                $params[":{$f}"] = $f === 'proyecto_id' && empty($input[$f]) ? null : $input[$f];
            }
        }
        if (empty($fields)) {
            Response::error('No se enviaron campos para actualizar.', 422);
        }

        $stmt = $this->db->prepare("UPDATE sprints SET " . implode(', ', $fields) . " WHERE id = :id");
        $stmt->execute($params);

        $row = $this->db->query("SELECT s.*, p.nombre AS proyecto_nombre FROM sprints s LEFT JOIN proyectos p ON s.proyecto_id = p.id WHERE s.id = {$id}")->fetch();
        Audit::log($user['id'], 'UPDATE', 'sprints', $id, "Actualizó sprint #{$id}");
        Response::success($row, 'Sprint actualizado correctamente');
    }

    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('sprints.gestionar');
        $stmt = $this->db->prepare("DELETE FROM sprints WHERE id = :id");
        $stmt->execute([':id' => $id]);
        Audit::log($user['id'], 'DELETE', 'sprints', $id, "Eliminó sprint #{$id}");
        Response::success(null, 'Sprint eliminado correctamente');
    }
}
