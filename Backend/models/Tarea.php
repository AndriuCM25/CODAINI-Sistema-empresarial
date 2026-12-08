<?php

namespace App\Models;

use App\Config\Database;
use PDO;

class Tarea
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getAll(?int $proyectoId = null, ?array $user = null): array
    {
        $conditions = [];
        $params = [];

        if ($proyectoId !== null) {
            $conditions[] = 't.proyecto_id = :proyecto_id';
            $params[':proyecto_id'] = $proyectoId;
        }

        if ($user !== null) {
            $rolCodigo = $user['rol_codigo'] ?? '';
            if ($rolCodigo === 'cliente' || ($user['rol'] ?? '') === 'Cliente') {
                if (empty($user['cliente_id'])) {
                    return [];
                }
                $conditions[] = 'p.cliente_id = :cliente_id AND t.visible_cliente = 1';
                $params[':cliente_id'] = (int)$user['cliente_id'];
            } elseif (!in_array('tareas.ver_todas', $user['permisos'] ?? [], true) && ($user['rol'] ?? '') !== 'Administrador') {
                $conditions[] = '(t.asignado_a = :uid OR p.responsable_id = :uid2 OR EXISTS (SELECT 1 FROM proyecto_miembros pm WHERE pm.proyecto_id = t.proyecto_id AND pm.usuario_id = :uid3))';
                $params[':uid'] = (int)$user['id'];
                $params[':uid2'] = (int)$user['id'];
                $params[':uid3'] = (int)$user['id'];
            }
        }

        $where = !empty($conditions) ? 'WHERE ' . implode(' AND ', $conditions) : '';

        $sql = "
            SELECT 
                t.id, t.proyecto_id, t.sprint_id, t.titulo, t.descripcion, t.asignado_a,
                t.prioridad, t.estado, t.fase, t.tipo, t.repositorio, t.feature,
                t.story_points, t.etiquetas, t.visible_cliente, t.fecha_vencimiento,
                t.created_at, t.updated_at,
                p.nombre AS proyecto_nombre,
                s.nombre AS sprint_nombre,
                CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS asignado_nombre
            FROM tareas t
            LEFT JOIN proyectos p ON t.proyecto_id = p.id
            LEFT JOIN sprints s ON t.sprint_id = s.id
            LEFT JOIN usuarios u ON t.asignado_a = u.id
            {$where}
            ORDER BY t.id DESC
        ";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $sql = "
            SELECT 
                t.id, t.proyecto_id, t.sprint_id, t.titulo, t.descripcion, t.asignado_a,
                t.prioridad, t.estado, t.fase, t.tipo, t.repositorio, t.feature,
                t.story_points, t.etiquetas, t.visible_cliente, t.fecha_vencimiento,
                t.created_at, t.updated_at,
                p.nombre AS proyecto_nombre,
                p.cliente_id AS proyecto_cliente_id,
                p.responsable_id AS proyecto_responsable_id,
                s.nombre AS sprint_nombre,
                CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS asignado_nombre
            FROM tareas t
            LEFT JOIN proyectos p ON t.proyecto_id = p.id
            LEFT JOIN sprints s ON t.sprint_id = s.id
            LEFT JOIN usuarios u ON t.asignado_a = u.id
            WHERE t.id = :id
            LIMIT 1
        ";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id]);
        $result = $stmt->fetch();
        return $result ?: null;
    }

    public function create(array $data): int
    {
        $etiquetas = $data['etiquetas'] ?? null;
        if (is_array($etiquetas)) {
            $etiquetas = implode(',', array_filter(array_map('trim', $etiquetas)));
        }

        $fase = $data['fase'] ?? 'Por hacer';
        $estado = $data['estado'] ?? ($fase === 'Hecho' ? 'Completada' : ($fase === 'En progreso' || $fase === 'En revisión' ? 'En progreso' : 'Pendiente'));

        $sql = "
            INSERT INTO tareas (proyecto_id, sprint_id, titulo, descripcion, asignado_a, prioridad, estado, fase, tipo, repositorio, feature, story_points, etiquetas, visible_cliente, fecha_vencimiento)
            VALUES (:proyecto_id, :sprint_id, :titulo, :descripcion, :asignado_a, :prioridad, :estado, :fase, :tipo, :repositorio, :feature, :story_points, :etiquetas, :visible_cliente, :fecha_vencimiento)
        ";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            ':proyecto_id'       => $data['proyecto_id'],
            ':sprint_id'         => !empty($data['sprint_id']) ? (int)$data['sprint_id'] : null,
            ':titulo'            => $data['titulo'],
            ':descripcion'       => $data['descripcion'] ?? null,
            ':asignado_a'        => !empty($data['asignado_a']) ? (int)$data['asignado_a'] : null,
            ':prioridad'         => $data['prioridad'] ?? 'Media',
            ':estado'            => $estado,
            ':fase'              => $fase,
            ':tipo'              => $data['tipo'] ?? 'Tarea',
            ':repositorio'       => $data['repositorio'] ?? null,
            ':feature'           => $data['feature'] ?? null,
            ':story_points'      => isset($data['story_points']) && $data['story_points'] !== '' ? (int)$data['story_points'] : null,
            ':etiquetas'         => $etiquetas ?: null,
            ':visible_cliente'   => !empty($data['visible_cliente']) ? 1 : 0,
            ':fecha_vencimiento' => $data['fecha_vencimiento'] ?? null,
        ]);

        return (int)$this->db->lastInsertId();
    }

    public function update(int $id, array $data): bool
    {
        $fields = [];
        $params = [':id' => $id];

        if (isset($data['etiquetas']) && is_array($data['etiquetas'])) {
            $data['etiquetas'] = implode(',', array_filter(array_map('trim', $data['etiquetas'])));
        }

        if (isset($data['fase']) && !isset($data['estado'])) {
            $data['estado'] = $data['fase'] === 'Hecho'
                ? 'Completada'
                : (in_array($data['fase'], ['En progreso', 'En revisión'], true) ? 'En progreso' : 'Pendiente');
        }

        $allowed = [
            'proyecto_id', 'sprint_id', 'titulo', 'descripcion', 'asignado_a',
            'prioridad', 'estado', 'fase', 'tipo', 'repositorio', 'feature',
            'story_points', 'etiquetas', 'visible_cliente', 'fecha_vencimiento'
        ];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = "{$field} = :{$field}";
                if ($field === 'visible_cliente') {
                    $params[":{$field}"] = !empty($data[$field]) ? 1 : 0;
                } elseif (in_array($field, ['sprint_id', 'asignado_a', 'story_points'], true)) {
                    $params[":{$field}"] = ($data[$field] !== null && $data[$field] !== '') ? (int)$data[$field] : null;
                } else {
                    $params[":{$field}"] = $data[$field];
                }
            }
        }

        if (empty($fields)) {
            return false;
        }

        $sql = "UPDATE tareas SET " . implode(', ', $fields) . " WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        return $stmt->execute($params);
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare("DELETE FROM tareas WHERE id = :id");
        return $stmt->execute([':id' => $id]);
    }
}
