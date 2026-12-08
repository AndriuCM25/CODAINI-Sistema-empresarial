<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Middleware\AuthMiddleware;
use PDO;

class RecordatorioController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        $user = AuthMiddleware::authenticate();
        $stmt = $this->db->prepare("
            SELECT id, usuario_id, titulo, descripcion, fecha, hora, prioridad, completado, created_at
            FROM recordatorios
            WHERE usuario_id = :uid
            ORDER BY completado ASC, fecha ASC, hora ASC
        ");
        $stmt->execute([':uid' => (int)$user['id']]);
        Response::success($stmt->fetchAll());
    }

    public function store(): void
    {
        $user = AuthMiddleware::authenticate();
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $titulo = trim($input['titulo'] ?? '');
        $fecha = $input['fecha'] ?? date('Y-m-d');
        if (empty($titulo)) {
            Response::error('El título del recordatorio es obligatorio.', 422);
        }

        $stmt = $this->db->prepare("
            INSERT INTO recordatorios (usuario_id, titulo, descripcion, fecha, hora, prioridad, completado)
            VALUES (:uid, :titulo, :descripcion, :fecha, :hora, :prioridad, :completado)
        ");
        $stmt->execute([
            ':uid'         => (int)$user['id'],
            ':titulo'      => $titulo,
            ':descripcion' => $input['descripcion'] ?? null,
            ':fecha'       => $fecha,
            ':hora'        => !empty($input['hora']) ? $input['hora'] : '09:00:00',
            ':prioridad'   => in_array($input['prioridad'] ?? '', ['Baja', 'Media', 'Alta'], true) ? $input['prioridad'] : 'Media',
            ':completado'  => !empty($input['completado']) ? 1 : 0,
        ]);

        $id = (int)$this->db->lastInsertId();
        $row = $this->db->query("SELECT * FROM recordatorios WHERE id = {$id}")->fetch();
        Response::success($row, 'Recordatorio creado correctamente', 201);
    }

    public function update(int $id): void
    {
        $user = AuthMiddleware::authenticate();
        $stmt = $this->db->prepare("SELECT * FROM recordatorios WHERE id = :id AND usuario_id = :uid LIMIT 1");
        $stmt->execute([':id' => $id, ':uid' => (int)$user['id']]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound('Recordatorio no encontrado.');
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $fields = [];
        $params = [':id' => $id, ':uid' => (int)$user['id']];

        foreach (['titulo', 'descripcion', 'fecha', 'hora', 'prioridad', 'completado'] as $f) {
            if (array_key_exists($f, $input)) {
                $fields[] = "{$f} = :{$f}";
                $params[":{$f}"] = $f === 'completado' ? (!empty($input[$f]) ? 1 : 0) : $input[$f];
            }
        }
        if (!empty($fields)) {
            $upd = $this->db->prepare("UPDATE recordatorios SET " . implode(', ', $fields) . " WHERE id = :id AND usuario_id = :uid");
            $upd->execute($params);
        }

        $row = $this->db->query("SELECT * FROM recordatorios WHERE id = {$id}")->fetch();
        Response::success($row, 'Recordatorio actualizado');
    }

    public function delete(int $id): void
    {
        $user = AuthMiddleware::authenticate();
        $stmt = $this->db->prepare("DELETE FROM recordatorios WHERE id = :id AND usuario_id = :uid");
        $stmt->execute([':id' => $id, ':uid' => (int)$user['id']]);
        Response::success(null, 'Recordatorio eliminado');
    }
}
