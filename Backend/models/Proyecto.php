<?php

namespace App\Models;

use App\Config\Database;
use PDO;

class Proyecto
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getAll(?array $user = null, bool $includePresupuesto = true): array
    {
        $where = '';
        $params = [];

        if ($user !== null) {
            $rolCodigo = $user['rol_codigo'] ?? '';
            if ($rolCodigo === 'cliente' || ($user['rol'] ?? '') === 'Cliente') {
                if (empty($user['cliente_id'])) {
                    return [];
                }
                $where = 'WHERE p.cliente_id = :cliente_id';
                $params[':cliente_id'] = (int)$user['cliente_id'];
            } elseif (!in_array('proyectos.ver_todos', $user['permisos'] ?? [], true) && ($user['rol'] ?? '') !== 'Administrador') {
                $where = 'WHERE (p.responsable_id = :uid OR EXISTS (SELECT 1 FROM proyecto_miembros pm WHERE pm.proyecto_id = p.id AND pm.usuario_id = :uid2) OR EXISTS (SELECT 1 FROM tareas t WHERE t.proyecto_id = p.id AND t.asignado_a = :uid3))';
                $params[':uid'] = (int)$user['id'];
                $params[':uid2'] = (int)$user['id'];
                $params[':uid3'] = (int)$user['id'];
            }
        }

        $sql = "
            SELECT 
                p.id, p.nombre, p.descripcion, p.cliente_id, p.responsable_id,
                p.fecha_inicio, p.fecha_fin_estimada, p.presupuesto, p.estado, p.progreso,
                p.created_at, p.updated_at,
                c.nombre_empresa AS cliente_nombre,
                CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS responsable_nombre
            FROM proyectos p
            LEFT JOIN clientes c ON p.cliente_id = c.id
            LEFT JOIN usuarios u ON p.responsable_id = u.id
            {$where}
            ORDER BY p.id DESC
        ";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        foreach ($rows as &$row) {
            if (!$includePresupuesto) {
                unset($row['presupuesto']);
            }
            $row['miembros'] = $this->getMiembros((int)$row['id']);
        }

        return $rows;
    }

    public function findById(int $id, bool $includePresupuesto = true): ?array
    {
        $sql = "
            SELECT 
                p.id, p.nombre, p.descripcion, p.cliente_id, p.responsable_id,
                p.fecha_inicio, p.fecha_fin_estimada, p.presupuesto, p.estado, p.progreso,
                p.created_at, p.updated_at,
                c.nombre_empresa AS cliente_nombre,
                CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS responsable_nombre
            FROM proyectos p
            LEFT JOIN clientes c ON p.cliente_id = c.id
            LEFT JOIN usuarios u ON p.responsable_id = u.id
            WHERE p.id = :id
            LIMIT 1
        ";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id]);
        $result = $stmt->fetch();
        if (!$result) {
            return null;
        }
        if (!$includePresupuesto) {
            unset($result['presupuesto']);
        }
        $result['miembros'] = $this->getMiembros($id);
        return $result;
    }

    public function canUserAccess(array $user, int $proyectoId): bool
    {
        if (($user['rol'] ?? '') === 'Administrador' || in_array('proyectos.ver_todos', $user['permisos'] ?? [], true)) {
            return true;
        }
        if (($user['rol_codigo'] ?? '') === 'cliente' || ($user['rol'] ?? '') === 'Cliente') {
            if (empty($user['cliente_id'])) {
                return false;
            }
            $stmt = $this->db->prepare("SELECT 1 FROM proyectos WHERE id = :id AND cliente_id = :cid LIMIT 1");
            $stmt->execute([':id' => $proyectoId, ':cid' => (int)$user['cliente_id']]);
            return (bool)$stmt->fetchColumn();
        }
        $stmt = $this->db->prepare("
            SELECT 1 FROM proyectos p
            WHERE p.id = :id AND (
                p.responsable_id = :uid
                OR EXISTS (SELECT 1 FROM proyecto_miembros pm WHERE pm.proyecto_id = p.id AND pm.usuario_id = :uid2)
                OR EXISTS (SELECT 1 FROM tareas t WHERE t.proyecto_id = p.id AND t.asignado_a = :uid3)
            )
            LIMIT 1
        ");
        $stmt->execute([':id' => $proyectoId, ':uid' => (int)$user['id'], ':uid2' => (int)$user['id'], ':uid3' => (int)$user['id']]);
        return (bool)$stmt->fetchColumn();
    }

    public function getMiembros(int $proyectoId): array
    {
        $stmt = $this->db->prepare("
            SELECT u.id, u.nombre, u.apellidos, u.cargo, pm.rol_en_proyecto
            FROM proyecto_miembros pm
            INNER JOIN usuarios u ON pm.usuario_id = u.id
            WHERE pm.proyecto_id = :proyecto_id
            ORDER BY u.nombre ASC
        ");
        $stmt->execute([':proyecto_id' => $proyectoId]);
        return $stmt->fetchAll();
    }

    public function syncMiembros(int $proyectoId, array $miembrosIds): void
    {
        $del = $this->db->prepare("DELETE FROM proyecto_miembros WHERE proyecto_id = :pid");
        $del->execute([':pid' => $proyectoId]);

        $ins = $this->db->prepare("
            INSERT IGNORE INTO proyecto_miembros (proyecto_id, usuario_id, rol_en_proyecto)
            VALUES (:pid, :uid, 'Desarrollador')
        ");
        foreach ($miembrosIds as $uid) {
            $uidInt = (int)$uid;
            if ($uidInt > 0) {
                $ins->execute([':pid' => $proyectoId, ':uid' => $uidInt]);
            }
        }
    }

    public function create(array $data): int
    {
        $estado = $data['estado'] ?? 'Pendiente';
        if ($estado === 'En progreso') {
            $estado = 'En Progreso';
        }
        $progreso = isset($data['progreso']) ? max(0, min(100, (int)$data['progreso'])) : ($estado === 'Completado' ? 100 : ($estado === 'En Progreso' ? 30 : 0));

        $sql = "
            INSERT INTO proyectos (nombre, descripcion, cliente_id, responsable_id, fecha_inicio, fecha_fin_estimada, presupuesto, estado, progreso)
            VALUES (:nombre, :descripcion, :cliente_id, :responsable_id, :fecha_inicio, :fecha_fin_estimada, :presupuesto, :estado, :progreso)
        ";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            ':nombre'              => $data['nombre'],
            ':descripcion'         => $data['descripcion'] ?? null,
            ':cliente_id'          => $data['cliente_id'],
            ':responsable_id'      => $data['responsable_id'] ?? null,
            ':fecha_inicio'        => $data['fecha_inicio'],
            ':fecha_fin_estimada'  => $data['fecha_fin_estimada'] ?? null,
            ':presupuesto'         => $data['presupuesto'] ?? 0.00,
            ':estado'              => $estado,
            ':progreso'            => $progreso,
        ]);

        $id = (int)$this->db->lastInsertId();
        if (!empty($data['miembros_ids']) && is_array($data['miembros_ids'])) {
            $this->syncMiembros($id, $data['miembros_ids']);
        }
        return $id;
    }

    public function update(int $id, array $data): bool
    {
        $fields = [];
        $params = [':id' => $id];

        if (isset($data['estado']) && $data['estado'] === 'En progreso') {
            $data['estado'] = 'En Progreso';
        }

        $allowed = ['nombre', 'descripcion', 'cliente_id', 'responsable_id', 'fecha_inicio', 'fecha_fin_estimada', 'presupuesto', 'estado', 'progreso'];
        foreach ($allowed as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = "{$field} = :{$field}";
                $params[":{$field}"] = $field === 'progreso' ? max(0, min(100, (int)$data[$field])) : $data[$field];
            }
        }

        $updated = false;
        if (!empty($fields)) {
            $sql = "UPDATE proyectos SET " . implode(', ', $fields) . " WHERE id = :id";
            $stmt = $this->db->prepare($sql);
            $updated = $stmt->execute($params);
        }

        if (isset($data['miembros_ids']) && is_array($data['miembros_ids'])) {
            $this->syncMiembros($id, $data['miembros_ids']);
            $updated = true;
        }

        return $updated;
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare("DELETE FROM proyectos WHERE id = :id");
        return $stmt->execute([':id' => $id]);
    }
}
