<?php

namespace App\Controllers;

use App\Models\Usuario;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class UsuarioController
{
    private Usuario $usuarioModel;

    public function __construct()
    {
        $this->usuarioModel = new Usuario();
    }

    /**
     * GET /api/roles
     */
    public function roles(): void
    {
        AuthMiddleware::authenticate();
        Response::success($this->usuarioModel->getRoles());
    }

    /**
     * GET /api/usuarios
     */
    public function index(): void
    {
        $currentUser = AuthMiddleware::requireAnyPermission([
            'usuarios.ver',
            'trabajadores.ver',
            'proyectos.crear',
            'proyectos.editar',
            'tareas.crear',
            'tareas.editar_todas',
            'comercial.gestionar',
        ]);

        if (AuthMiddleware::hasPermission($currentUser, 'usuarios.ver')) {
            Response::success($this->usuarioModel->getAll());
            return;
        }

        // Directorio interno limitado para selectores de equipo/trabajadores
        Response::success($this->usuarioModel->getDirectory());
    }

    /**
     * GET /api/usuarios/{id}
     */
    public function show(int $id): void
    {
        $currentUser = AuthMiddleware::authenticate();
        if (
            $currentUser['id'] !== $id
            && !AuthMiddleware::hasPermission($currentUser, 'usuarios.ver')
            && !AuthMiddleware::hasPermission($currentUser, 'trabajadores.ver')
        ) {
            Response::forbidden('No tienes permiso para consultar este usuario.');
        }

        $usuario = $this->usuarioModel->findById($id);
        if (!$usuario) {
            Response::notFound('Usuario no encontrado.');
        }

        Response::success($usuario);
    }

    /**
     * POST /api/usuarios
     */
    public function store(): void
    {
        $currentUser = AuthMiddleware::requirePermission('usuarios.crear');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $nombre = trim($input['nombre'] ?? '');
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';

        if (empty($nombre) || empty($email) || empty($password)) {
            Response::error('Los campos nombre, email y contraseña son obligatorios.', 422);
        }

        if ($this->usuarioModel->findByEmail($email)) {
            Response::error('El correo electrónico ya se encuentra registrado.', 409);
        }

        $resolved = $this->usuarioModel->resolveRole($input);
        if ($resolved['rol_id'] === 1 && ($currentUser['rol_codigo'] ?? '') !== 'gerente_general') {
            Response::forbidden('Solo el Gerente General puede crear otro Gerente General.');
        }

        $id = $this->usuarioModel->create($input);
        $usuario = $this->usuarioModel->findById($id);

        Audit::log($currentUser['id'], 'CREATE', 'usuarios', $id, "Creó usuario {$email}");

        Response::success($usuario, 'Usuario creado con éxito', 201);
    }

    /**
     * PUT /api/usuarios/{id}
     */
    public function update(int $id): void
    {
        $currentUser = AuthMiddleware::authenticate();
        $canManageUsers = AuthMiddleware::hasPermission($currentUser, 'usuarios.editar');
        $canManageStaff = AuthMiddleware::hasPermission($currentUser, 'trabajadores.gestionar');

        if (!$canManageUsers && !$canManageStaff && $currentUser['id'] !== $id) {
            Response::forbidden('No tienes permiso para actualizar este perfil.');
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $usuario = $this->usuarioModel->findById($id);
        if (!$usuario) {
            Response::notFound('Usuario no encontrado.');
        }

        if (!$canManageUsers) {
            // Quien no tiene usuarios.editar no puede cambiar rol, estado ni cliente_id
            unset($input['rol'], $input['rol_id'], $input['rol_codigo'], $input['estado'], $input['cliente_id']);
            if (!$canManageStaff) {
                unset($input['cargo'], $input['area']);
            }
        } else {
            if ((isset($input['rol_id']) || isset($input['rol_codigo']) || isset($input['rol'])) && ($currentUser['rol_codigo'] ?? '') !== 'gerente_general') {
                $resolved = $this->usuarioModel->resolveRole($input);
                if ($resolved['rol_id'] === 1) {
                    Response::forbidden('Solo el Gerente General puede asignar el rol de Gerente General.');
                }
            }
        }

        $this->usuarioModel->update($id, $input);
        $usuarioActualizado = $this->usuarioModel->findById($id);

        Audit::log($currentUser['id'], 'UPDATE', 'usuarios', $id, "Actualizó usuario #{$id}");

        Response::success($usuarioActualizado, 'Usuario actualizado exitosamente');
    }

    /**
     * DELETE /api/usuarios/{id}
     */
    public function delete(int $id): void
    {
        $currentUser = AuthMiddleware::requirePermission('usuarios.eliminar');

        if ($currentUser['id'] === $id) {
            Response::error('No puedes eliminar tu propia cuenta en sesión.', 400);
        }

        $usuario = $this->usuarioModel->findById($id);
        if (!$usuario) {
            Response::notFound('Usuario no encontrado.');
        }

        $this->usuarioModel->delete($id);
        Audit::log($currentUser['id'], 'DELETE', 'usuarios', $id, "Eliminó usuario {$usuario['email']}");

        Response::success(null, 'Usuario eliminado correctamente');
    }
}
