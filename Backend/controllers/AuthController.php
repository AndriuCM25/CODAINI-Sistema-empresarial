<?php

namespace App\Controllers;

use App\Models\Usuario;
use App\Utils\JWT;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class AuthController
{
    private Usuario $usuarioModel;

    public function __construct()
    {
        $this->usuarioModel = new Usuario();
    }

    /**
     * POST /api/auth/login
     */
    public function login(): void
    {
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($email) || empty($password)) {
            Response::error('Por favor, proporciona correo electrónico y contraseña.', 422);
        }

        $user = $this->usuarioModel->findByEmail($email);

        if (!$user || !password_verify($password, $user['password_hash'])) {
            Response::error('Credenciales incorrectas.', 401);
        }

        if ($user['estado'] !== 'Activo') {
            Response::forbidden('Esta cuenta se encuentra inactiva. Contacta al administrador.');
        }

        $rolId = $user['rol_id'] ? (int)$user['rol_id'] : match ($user['rol']) {
            'Administrador' => 1,
            'Cliente'       => 7,
            default         => 3,
        };
        $permisos = $this->usuarioModel->getPermisosByRolId($rolId);

        $payload = [
            'id'         => (int)$user['id'],
            'nombre'     => $user['nombre'],
            'email'      => $user['email'],
            'rol'        => $user['rol'],
            'rol_codigo' => $user['rol_codigo'] ?? null,
        ];

        $token = JWT::generate($payload);

        unset($user['password_hash']);
        $user['rol_id'] = $rolId;
        $user['permisos'] = $permisos;

        Audit::log((int)$user['id'], 'LOGIN', 'auth', (int)$user['id'], 'Inicio de sesión exitoso');

        Response::success([
            'token' => $token,
            'user'  => $user
        ], 'Inicio de sesión exitoso');
    }

    /**
     * GET /api/auth/me
     */
    public function me(): void
    {
        $authUser = AuthMiddleware::authenticate();
        $user = $this->usuarioModel->findById($authUser['id']);

        if (!$user) {
            Response::notFound('Usuario no encontrado.');
        }

        unset($user['password_hash']);
        $user['permisos'] = $authUser['permisos'] ?? [];
        Response::success($user, 'Perfil obtenido correctamente');
    }

    /**
     * GET /api/health
     */
    public function health(): void
    {
        Response::success([
            'status'    => 'online',
            'sistema'   => 'CODAINI - Sistema Empresarial API',
            'timestamp' => date('Y-m-d H:i:s'),
            'version'   => '2.0.0'
        ], 'API CODAINI en funcionamiento');
    }

    /**
     * PUT /api/profile
     */
    public function updateProfile(): void
    {
        $authUser = AuthMiddleware::authenticate();
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $id = (int)$authUser['id'];
        $user = $this->usuarioModel->findById($id);

        if (!$user) {
            Response::notFound('Usuario no encontrado.');
        }

        $updateData = [];
        if (isset($input['nombre'])) {
            $nombre = trim($input['nombre']);
            if (!empty($nombre)) {
                $updateData['nombre'] = $nombre;
            }
        }
        if (array_key_exists('apellidos', $input)) {
            $updateData['apellidos'] = trim((string)$input['apellidos']);
        }
        if (array_key_exists('telefono', $input)) {
            $updateData['telefono'] = trim((string)$input['telefono']);
        }
        if (array_key_exists('fotoPerfil', $input) || array_key_exists('foto_perfil', $input)) {
            $foto = $input['fotoPerfil'] ?? $input['foto_perfil'];
            if (is_string($foto) && (str_starts_with($foto, 'data:image/') || $foto === '')) {
                $updateData['foto_perfil'] = $foto ?: null;
            }
        }
        if (!empty($input['password'])) {
            if (strlen($input['password']) < 6) {
                Response::error('La nueva contraseña debe tener al menos 6 caracteres.', 422);
            }
            $updateData['password'] = $input['password'];
        }

        if (!empty($updateData)) {
            $this->usuarioModel->update($id, $updateData);
            Audit::log($id, 'UPDATE_PROFILE', 'perfil', $id, 'Actualización de datos de perfil');
        }

        $userActualizado = $this->usuarioModel->findById($id);
        unset($userActualizado['password_hash']);
        $userActualizado['permisos'] = $authUser['permisos'] ?? [];

        Response::success($userActualizado, 'Perfil actualizado correctamente');
    }

    /**
     * POST /api/auth/register (Protegido: solo usuarios con permiso usuarios.crear)
     */
    public function register(): void
    {
        $authUser = AuthMiddleware::requirePermission('usuarios.crear');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $nombre = trim($input['nombre'] ?? '');
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($nombre) || empty($email) || empty($password)) {
            Response::error('Los campos nombre, email y contraseña son obligatorios.', 422);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('El formato del correo electrónico es inválido.', 422);
        }

        if (strlen($password) < 6) {
            Response::error('La contraseña debe tener al menos 6 caracteres.', 422);
        }

        if ($this->usuarioModel->findByEmail($email)) {
            Response::error('El correo electrónico ya está registrado en la plataforma.', 409);
        }

        $resolved = $this->usuarioModel->resolveRole($input);
        if ($resolved['rol_id'] === 1 && ($authUser['rol_codigo'] ?? '') !== 'gerente_general') {
            Response::forbidden('Solo el Gerente General puede crear cuentas de Administrador.');
        }

        $userId = $this->usuarioModel->create($input);
        $nuevoUsuario = $this->usuarioModel->findById($userId);

        Audit::log($authUser['id'], 'CREATE', 'usuarios', $userId, "Usuario registrado: {$email}");

        Response::success($nuevoUsuario, 'Usuario registrado con éxito', 201);
    }

    /**
     * POST /api/auth/logout
     */
    public function logout(): void
    {
        Response::success(null, 'Sesión finalizada exitosamente.');
    }
}
