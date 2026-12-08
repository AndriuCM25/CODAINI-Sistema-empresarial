<?php

namespace App\Models;

use App\Config\Database;
use PDO;

class Usuario
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getAll(): array
    {
        $stmt = $this->db->query("
            SELECT 
                u.id, u.nombre, u.apellidos, u.email, u.rol, u.rol_id,
                u.telefono, u.cargo, u.area, u.cliente_id, u.foto_perfil,
                u.estado, u.created_at, u.updated_at,
                r.codigo AS rol_codigo, r.nombre AS rol_nombre, r.tipo AS rol_tipo,
                c.nombre_empresa AS cliente_empresa
            FROM usuarios u
            LEFT JOIN roles r ON u.rol_id = r.id
            LEFT JOIN clientes c ON u.cliente_id = c.id
            ORDER BY u.id DESC
        ");
        return $stmt->fetchAll();
    }

    public function getDirectory(): array
    {
        $stmt = $this->db->query("
            SELECT 
                u.id, u.nombre, u.apellidos, u.email, u.rol, u.rol_id,
                u.telefono, u.cargo, u.area, u.foto_perfil, u.estado,
                r.codigo AS rol_codigo, r.nombre AS rol_nombre, r.tipo AS rol_tipo
            FROM usuarios u
            LEFT JOIN roles r ON u.rol_id = r.id
            WHERE u.estado = 'Activo' AND (u.rol != 'Cliente' OR r.tipo != 'cliente')
            ORDER BY u.nombre ASC
        ");
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare("
            SELECT 
                u.id, u.nombre, u.apellidos, u.email, u.rol, u.rol_id,
                u.telefono, u.cargo, u.area, u.cliente_id, u.foto_perfil,
                u.estado, u.created_at, u.updated_at,
                r.codigo AS rol_codigo, r.nombre AS rol_nombre, r.tipo AS rol_tipo,
                c.nombre_empresa AS cliente_empresa
            FROM usuarios u
            LEFT JOIN roles r ON u.rol_id = r.id
            LEFT JOIN clientes c ON u.cliente_id = c.id
            WHERE u.id = :id 
            LIMIT 1
        ");
        $stmt->execute([':id' => $id]);
        $result = $stmt->fetch();
        return $result ?: null;
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare("
            SELECT 
                u.id, u.nombre, u.apellidos, u.email, u.password_hash, u.rol, u.rol_id,
                u.telefono, u.cargo, u.area, u.cliente_id, u.foto_perfil,
                u.estado, u.created_at,
                r.codigo AS rol_codigo, r.nombre AS rol_nombre, r.tipo AS rol_tipo
            FROM usuarios u
            LEFT JOIN roles r ON u.rol_id = r.id
            WHERE u.email = :email 
            LIMIT 1
        ");
        $stmt->execute([':email' => $email]);
        $result = $stmt->fetch();
        return $result ?: null;
    }

    public function getRoles(): array
    {
        $stmt = $this->db->query("SELECT id, codigo, nombre, tipo, descripcion FROM roles ORDER BY id ASC");
        return $stmt->fetchAll();
    }

    public function getPermisosByRolId(int $rolId): array
    {
        $stmt = $this->db->prepare("
            SELECT p.codigo
            FROM permisos p
            INNER JOIN rol_permiso rp ON rp.permiso_id = p.id
            WHERE rp.rol_id = :rol_id
        ");
        $stmt->execute([':rol_id' => $rolId]);
        return $stmt->fetchAll(PDO::FETCH_COLUMN) ?: [];
    }

    public function resolveRole(array $data): array
    {
        if (!empty($data['rol_id'])) {
            $stmt = $this->db->prepare("SELECT id, codigo, nombre, tipo FROM roles WHERE id = :id LIMIT 1");
            $stmt->execute([':id' => (int)$data['rol_id']]);
            $r = $stmt->fetch();
            if ($r) {
                return [
                    'rol_id' => (int)$r['id'],
                    'rol'    => $r['tipo'] === 'admin' ? 'Administrador' : ($r['tipo'] === 'cliente' ? 'Cliente' : 'Trabajador'),
                ];
            }
        }

        if (!empty($data['rol_codigo'])) {
            $stmt = $this->db->prepare("SELECT id, codigo, nombre, tipo FROM roles WHERE codigo = :codigo LIMIT 1");
            $stmt->execute([':codigo' => $data['rol_codigo']]);
            $r = $stmt->fetch();
            if ($r) {
                return [
                    'rol_id' => (int)$r['id'],
                    'rol'    => $r['tipo'] === 'admin' ? 'Administrador' : ($r['tipo'] === 'cliente' ? 'Cliente' : 'Trabajador'),
                ];
            }
        }

        $legacyRol = $data['rol'] ?? 'Trabajador';
        $rolId = match ($legacyRol) {
            'Administrador' => 1,
            'Cliente'       => 7,
            default         => 3,
        };

        return [
            'rol_id' => $rolId,
            'rol'    => in_array($legacyRol, ['Administrador', 'Trabajador', 'Cliente'], true) ? $legacyRol : 'Trabajador',
        ];
    }

    public function create(array $data): int
    {
        $resolved = $this->resolveRole($data);

        $stmt = $this->db->prepare("
            INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, rol_id, telefono, cargo, area, cliente_id, foto_perfil, estado)
            VALUES (:nombre, :apellidos, :email, :password_hash, :rol, :rol_id, :telefono, :cargo, :area, :cliente_id, :foto_perfil, :estado)
        ");

        $stmt->execute([
            ':nombre'        => $data['nombre'],
            ':apellidos'     => $data['apellidos'] ?? null,
            ':email'         => $data['email'],
            ':password_hash' => password_hash($data['password'], PASSWORD_BCRYPT),
            ':rol'           => $resolved['rol'],
            ':rol_id'        => $resolved['rol_id'],
            ':telefono'      => $data['telefono'] ?? null,
            ':cargo'         => $data['cargo'] ?? null,
            ':area'          => $data['area'] ?? null,
            ':cliente_id'    => !empty($data['cliente_id']) ? (int)$data['cliente_id'] : null,
            ':foto_perfil'   => $data['foto_perfil'] ?? null,
            ':estado'        => $data['estado'] ?? 'Activo',
        ]);

        return (int)$this->db->lastInsertId();
    }

    public function update(int $id, array $data): bool
    {
        $fields = [];
        $params = [':id' => $id];

        if (isset($data['nombre'])) {
            $fields[] = 'nombre = :nombre';
            $params[':nombre'] = $data['nombre'];
        }
        if (array_key_exists('apellidos', $data)) {
            $fields[] = 'apellidos = :apellidos';
            $params[':apellidos'] = $data['apellidos'];
        }
        if (isset($data['email'])) {
            $fields[] = 'email = :email';
            $params[':email'] = $data['email'];
        }
        if (!empty($data['password'])) {
            $fields[] = 'password_hash = :password_hash';
            $params[':password_hash'] = password_hash($data['password'], PASSWORD_BCRYPT);
        }
        if (isset($data['rol_id']) || isset($data['rol_codigo']) || isset($data['rol'])) {
            $resolved = $this->resolveRole($data);
            $fields[] = 'rol = :rol';
            $params[':rol'] = $resolved['rol'];
            $fields[] = 'rol_id = :rol_id';
            $params[':rol_id'] = $resolved['rol_id'];
        }
        if (array_key_exists('telefono', $data)) {
            $fields[] = 'telefono = :telefono';
            $params[':telefono'] = $data['telefono'];
        }
        if (array_key_exists('cargo', $data)) {
            $fields[] = 'cargo = :cargo';
            $params[':cargo'] = $data['cargo'];
        }
        if (array_key_exists('area', $data)) {
            $fields[] = 'area = :area';
            $params[':area'] = $data['area'];
        }
        if (array_key_exists('cliente_id', $data)) {
            $fields[] = 'cliente_id = :cliente_id';
            $params[':cliente_id'] = !empty($data['cliente_id']) ? (int)$data['cliente_id'] : null;
        }
        if (array_key_exists('foto_perfil', $data)) {
            $fields[] = 'foto_perfil = :foto_perfil';
            $params[':foto_perfil'] = $data['foto_perfil'];
        }
        if (isset($data['estado'])) {
            $fields[] = 'estado = :estado';
            $params[':estado'] = $data['estado'];
        }

        if (empty($fields)) {
            return false;
        }

        $sql = "UPDATE usuarios SET " . implode(', ', $fields) . " WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        return $stmt->execute($params);
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare("DELETE FROM usuarios WHERE id = :id");
        return $stmt->execute([':id' => $id]);
    }
}
