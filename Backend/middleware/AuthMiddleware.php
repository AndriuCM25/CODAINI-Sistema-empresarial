<?php

namespace App\Middleware;

use App\Config\Database;
use App\Utils\JWT;
use App\Utils\Response;
use PDO;

class AuthMiddleware
{
    private static ?array $authenticatedUser = null;

    /**
     * Valida el JWT y carga el perfil real + permisos RBAC desde la BD
     */
    public static function authenticate(): array
    {
        if (self::$authenticatedUser !== null) {
            return self::$authenticatedUser;
        }

        $token = JWT::getBearerToken();

        if (!$token) {
            Response::unauthorized('Token de autorización no proporcionado en la cabecera.');
        }

        $decoded = JWT::decode($token);

        if (!$decoded || empty($decoded['id'])) {
            Response::unauthorized('El token proporcionado es inválido o ha expirado.');
        }

        $db = Database::getConnection();
        $stmt = $db->prepare("
            SELECT 
                u.id, u.nombre, u.apellidos, u.email, u.rol, u.rol_id,
                u.telefono, u.cargo, u.area, u.cliente_id, u.estado,
                r.codigo AS rol_codigo, r.nombre AS rol_nombre, r.tipo AS rol_tipo
            FROM usuarios u
            LEFT JOIN roles r ON u.rol_id = r.id
            WHERE u.id = :id
            LIMIT 1
        ");
        $stmt->execute([':id' => (int)$decoded['id']]);
        $userRow = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$userRow) {
            Response::unauthorized('La cuenta asociada al token ya no existe.');
        }

        if ($userRow['estado'] !== 'Activo') {
            Response::forbidden('Tu cuenta se encuentra inactiva. Contacta al administrador.');
        }

        // Fallback si un usuario antiguo aún no tiene rol_id asignado
        $rolId = $userRow['rol_id'] ? (int)$userRow['rol_id'] : self::fallbackRolId($userRow['rol']);
        $rolCodigo = $userRow['rol_codigo'] ?: self::fallbackRolCodigo($userRow['rol']);
        $rolNombre = $userRow['rol_nombre'] ?: $userRow['rol'];
        $rolTipo = $userRow['rol_tipo'] ?: strtolower($userRow['rol'] === 'Administrador' ? 'admin' : ($userRow['rol'] === 'Cliente' ? 'cliente' : 'trabajador'));

        $permStmt = $db->prepare("
            SELECT p.codigo
            FROM permisos p
            INNER JOIN rol_permiso rp ON rp.permiso_id = p.id
            WHERE rp.rol_id = :rol_id
        ");
        $permStmt->execute([':rol_id' => $rolId]);
        $permisos = $permStmt->fetchAll(PDO::FETCH_COLUMN) ?: [];

        self::$authenticatedUser = [
            'id'         => (int)$userRow['id'],
            'nombre'     => $userRow['nombre'],
            'apellidos'  => $userRow['apellidos'],
            'email'      => $userRow['email'],
            'rol'        => $userRow['rol'],
            'rol_id'     => $rolId,
            'rol_codigo' => $rolCodigo,
            'rol_nombre' => $rolNombre,
            'rol_tipo'   => $rolTipo,
            'cliente_id' => $userRow['cliente_id'] ? (int)$userRow['cliente_id'] : null,
            'permisos'   => $permisos,
        ];

        return self::$authenticatedUser;
    }

    /**
     * Valida que el usuario tenga alguno de los roles permitidos (legacy o código RBAC)
     */
    public static function authorize(array $allowedRoles): array
    {
        $user = self::authenticate();
        $rolLegacy = $user['rol'] ?? '';
        $rolCodigo = $user['rol_codigo'] ?? '';

        if (!in_array($rolLegacy, $allowedRoles, true) && !in_array($rolCodigo, $allowedRoles, true)) {
            Response::forbidden('Acceso denegado: tu perfil (' . ($user['rol_nombre'] ?? $rolLegacy) . ') no tiene permisos para esta acción.');
        }

        return $user;
    }

    /**
     * Valida un permiso RBAC específico (ej. 'proyectos.crear')
     */
    public static function requirePermission(string $permiso): array
    {
        $user = self::authenticate();
        if (!self::hasPermission($user, $permiso)) {
            Response::forbidden("Acceso denegado: se requiere el permiso '{$permiso}'.");
        }
        return $user;
    }

    /**
     * Valida que el usuario cuente con al menos uno de los permisos indicados
     */
    public static function requireAnyPermission(array $permisos): array
    {
        $user = self::authenticate();
        foreach ($permisos as $permiso) {
            if (self::hasPermission($user, $permiso)) {
                return $user;
            }
        }
        Response::forbidden('Acceso denegado: no cuentas con permisos suficientes para esta operación.');
        return $user;
    }

    public static function hasPermission(array $user, string $permiso): bool
    {
        if (($user['rol_codigo'] ?? '') === 'gerente_general' || ($user['rol'] ?? '') === 'Administrador') {
            return true;
        }
        return in_array($permiso, $user['permisos'] ?? [], true);
    }

    public static function getUser(): ?array
    {
        return self::$authenticatedUser;
    }

    private static function fallbackRolId(string $rol): int
    {
        return match ($rol) {
            'Administrador' => 1,
            'Cliente'       => 7,
            default         => 3,
        };
    }

    private static function fallbackRolCodigo(string $rol): string
    {
        return match ($rol) {
            'Administrador' => 'gerente_general',
            'Cliente'       => 'cliente',
            default         => 'desarrollador',
        };
    }
}
