<?php

namespace App\Controllers;

use App\Models\Cliente;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class ClienteController
{
    private Cliente $clienteModel;

    public function __construct()
    {
        $this->clienteModel = new Cliente();
    }

    /**
     * GET /api/clientes
     */
    public function index(): void
    {
        $user = AuthMiddleware::requireAnyPermission(['clientes.ver', 'proyectos.crear', 'proyectos.editar', 'comercial.ver']);

        if (!AuthMiddleware::hasPermission($user, 'clientes.ver') && ($user['rol_codigo'] ?? '') === 'cliente') {
            if (empty($user['cliente_id'])) {
                Response::success([]);
                return;
            }
            $propio = $this->clienteModel->findById((int)$user['cliente_id']);
            Response::success($propio ? [$propio] : []);
            return;
        }

        $clientes = $this->clienteModel->getAll();
        Response::success($clientes);
    }

    /**
     * GET /api/clientes/{id}
     */
    public function show(int $id): void
    {
        $user = AuthMiddleware::requirePermission('clientes.ver');
        $cliente = $this->clienteModel->findById($id);

        if (!$cliente) {
            Response::notFound('Cliente no encontrado.');
        }

        Response::success($cliente);
    }

    /**
     * POST /api/clientes
     */
    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('clientes.crear');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $nombreEmpresa = trim($input['nombre_empresa'] ?? '');
        $ruc = trim($input['ruc'] ?? '');
        $contactoNombre = trim($input['contacto_nombre'] ?? '');
        $email = trim($input['email'] ?? '');

        if (empty($nombreEmpresa) || empty($ruc) || empty($contactoNombre) || empty($email)) {
            Response::error('Empresa, RUC, Contacto y Email son campos obligatorios.', 422);
        }

        if ($this->clienteModel->findByRuc($ruc)) {
            Response::error('Ya existe un cliente registrado con este número de RUC.', 409);
        }

        $id = $this->clienteModel->create($input);
        $cliente = $this->clienteModel->findById($id);

        Audit::log($user['id'], 'CREATE', 'clientes', $id, "Creó cliente {$nombreEmpresa}");

        Response::success($cliente, 'Cliente registrado exitosamente', 201);
    }

    /**
     * PUT /api/clientes/{id}
     */
    public function update(int $id): void
    {
        $user = AuthMiddleware::requirePermission('clientes.editar');
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $cliente = $this->clienteModel->findById($id);
        if (!$cliente) {
            Response::notFound('Cliente no encontrado.');
        }

        if (isset($input['ruc']) && $input['ruc'] !== $cliente['ruc']) {
            $existente = $this->clienteModel->findByRuc($input['ruc']);
            if ($existente && (int)$existente['id'] !== $id) {
                Response::error('El RUC especificado ya pertenece a otra empresa.', 409);
            }
        }

        $this->clienteModel->update($id, $input);
        $clienteActualizado = $this->clienteModel->findById($id);

        Audit::log($user['id'], 'UPDATE', 'clientes', $id, "Actualizó cliente #{$id}");

        Response::success($clienteActualizado, 'Cliente actualizado con éxito');
    }

    /**
     * DELETE /api/clientes/{id}
     */
    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('clientes.eliminar');
        $cliente = $this->clienteModel->findById($id);

        if (!$cliente) {
            Response::notFound('Cliente no encontrado.');
        }

        $this->clienteModel->delete($id);
        Audit::log($user['id'], 'DELETE', 'clientes', $id, "Eliminó cliente {$cliente['nombre_empresa']}");

        Response::success(null, 'Cliente eliminado satisfactoriamente');
    }
}
