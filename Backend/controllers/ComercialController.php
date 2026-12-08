<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;
use PDO;

class ComercialController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        $user = AuthMiddleware::requirePermission('comercial.ver');
        $isCliente = ($user['rol_codigo'] ?? '') === 'cliente' || ($user['rol'] ?? '') === 'Cliente';

        if ($isCliente) {
            if (empty($user['cliente_id'])) {
                Response::success([]);
                return;
            }
            $stmt = $this->db->prepare("
                SELECT s.*, c.nombre_empresa AS cliente_nombre,
                       CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS responsable_nombre
                FROM solicitudes_comerciales s
                LEFT JOIN clientes c ON s.cliente_id = c.id
                LEFT JOIN usuarios u ON s.responsable_id = u.id
                WHERE s.cliente_id = :cid OR s.creado_por = :uid
                ORDER BY s.id DESC
            ");
            $stmt->execute([':cid' => (int)$user['cliente_id'], ':uid' => (int)$user['id']]);
            Response::success($stmt->fetchAll());
            return;
        }

        $rows = $this->db->query("
            SELECT s.*, c.nombre_empresa AS cliente_nombre,
                   CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS responsable_nombre
            FROM solicitudes_comerciales s
            LEFT JOIN clientes c ON s.cliente_id = c.id
            LEFT JOIN usuarios u ON s.responsable_id = u.id
            ORDER BY s.id DESC
        ")->fetchAll();
        Response::success($rows);
    }

    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('comercial.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $titulo = trim($input['titulo'] ?? '');
        if (empty($titulo)) {
            Response::error('El título de la solicitud es obligatorio.', 422);
        }

        $isCliente = ($user['rol_codigo'] ?? '') === 'cliente' || ($user['rol'] ?? '') === 'Cliente';
        $clienteId = $isCliente ? ($user['cliente_id'] ?? null) : (!empty($input['cliente_id']) ? (int)$input['cliente_id'] : null);
        $estado = $isCliente ? 'Nueva' : ($input['estado'] ?? 'Nueva');

        $stmt = $this->db->prepare("
            INSERT INTO solicitudes_comerciales (cliente_id, titulo, descripcion, monto_estimado, estado, responsable_id, creado_por)
            VALUES (:cid, :titulo, :desc, :monto, :estado, :resp, :creador)
        ");
        $stmt->execute([
            ':cid'     => $clienteId,
            ':titulo'  => $titulo,
            ':desc'    => $input['descripcion'] ?? null,
            ':monto'   => isset($input['monto_estimado']) && $input['monto_estimado'] !== '' ? (float)$input['monto_estimado'] : null,
            ':estado'  => $estado,
            ':resp'    => !$isCliente && !empty($input['responsable_id']) ? (int)$input['responsable_id'] : null,
            ':creador' => (int)$user['id'],
        ]);

        $id = (int)$this->db->lastInsertId();
        $row = $this->db->query("SELECT s.*, c.nombre_empresa AS cliente_nombre FROM solicitudes_comerciales s LEFT JOIN clientes c ON s.cliente_id = c.id WHERE s.id = {$id}")->fetch();
        Audit::log($user['id'], 'CREATE', 'comercial', $id, "Solicitud: {$titulo}");
        Response::success($row, 'Solicitud comercial registrada', 201);
    }

    public function update(int $id): void
    {
        $user = AuthMiddleware::requirePermission('comercial.gestionar');
        $isCliente = ($user['rol_codigo'] ?? '') === 'cliente' || ($user['rol'] ?? '') === 'Cliente';
        if ($isCliente) {
            Response::forbidden('Solo el equipo comercial puede actualizar el estado de la solicitud.');
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $fields = [];
        $params = [':id' => $id];
        foreach (['cliente_id', 'titulo', 'descripcion', 'monto_estimado', 'estado', 'responsable_id'] as $f) {
            if (array_key_exists($f, $input)) {
                $fields[] = "{$f} = :{$f}";
                $params[":{$f}"] = (in_array($f, ['cliente_id', 'responsable_id', 'monto_estimado'], true) && $input[$f] === '') ? null : $input[$f];
            }
        }
        if (empty($fields)) {
            Response::error('No hay campos para actualizar.', 422);
        }

        $stmt = $this->db->prepare("UPDATE solicitudes_comerciales SET " . implode(', ', $fields) . " WHERE id = :id");
        $stmt->execute($params);

        $row = $this->db->query("SELECT s.*, c.nombre_empresa AS cliente_nombre FROM solicitudes_comerciales s LEFT JOIN clientes c ON s.cliente_id = c.id WHERE s.id = {$id}")->fetch();
        Audit::log($user['id'], 'UPDATE', 'comercial', $id, "Actualizó solicitud #{$id}");
        Response::success($row, 'Solicitud actualizada');
    }

    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('comercial.gestionar');
        $isCliente = ($user['rol_codigo'] ?? '') === 'cliente' || ($user['rol'] ?? '') === 'Cliente';
        if ($isCliente) {
            Response::forbidden('No puedes eliminar solicitudes.');
        }

        $stmt = $this->db->prepare("DELETE FROM solicitudes_comerciales WHERE id = :id");
        $stmt->execute([':id' => $id]);
        Audit::log($user['id'], 'DELETE', 'comercial', $id, "Eliminó solicitud #{$id}");
        Response::success(null, 'Solicitud eliminada');
    }
}
