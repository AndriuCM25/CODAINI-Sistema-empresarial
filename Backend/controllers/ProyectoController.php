<?php

namespace App\Controllers;

use App\Models\Proyecto;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class ProyectoController
{
    private Proyecto $proyectoModel;

    public function __construct()
    {
        $this->proyectoModel = new Proyecto();
    }

    /**
     * GET /api/proyectos
     */
    public function index(): void
    {
        $user = AuthMiddleware::requireAnyPermission(['proyectos.ver_todos', 'proyectos.ver_propios']);
        $includePresupuesto = AuthMiddleware::hasPermission($user, 'proyectos.ver_presupuesto');

        $proyectos = $this->proyectoModel->getAll($user, $includePresupuesto);
        Response::success($proyectos);
    }

    /**
     * GET /api/proyectos/{id}
     */
    public function show(int $id): void
    {
        $user = AuthMiddleware::requireAnyPermission(['proyectos.ver_todos', 'proyectos.ver_propios']);
        if (!$this->proyectoModel->canUserAccess($user, $id)) {
            Response::forbidden('No tienes acceso a este proyecto.');
        }

        $includePresupuesto = AuthMiddleware::hasPermission($user, 'proyectos.ver_presupuesto');
        $proyecto = $this->proyectoModel->findById($id, $includePresupuesto);

        if (!$proyecto) {
            Response::notFound('Proyecto no encontrado.');
        }

        Response::success($proyecto);
    }

    /**
     * POST /api/proyectos
     */
    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('proyectos.crear');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $nombre = trim($input['nombre'] ?? '');
        $clienteId = !empty($input['cliente_id']) ? (int)$input['cliente_id'] : null;
        $fechaInicio = !empty($input['fecha_inicio']) ? $input['fecha_inicio'] : date('Y-m-d');

        if (empty($clienteId) && !empty($input['cliente'])) {
            $clienteNombre = trim($input['cliente']);
            $db = \App\Config\Database::getConnection();
            $stmt = $db->prepare("SELECT id FROM clientes WHERE nombre_empresa LIKE :nombre LIMIT 1");
            $stmt->execute([':nombre' => "%{$clienteNombre}%"]);
            $c = $stmt->fetch();
            if ($c) {
                $clienteId = (int)$c['id'];
            }
        }

        if (empty($clienteId)) {
            $primerCliente = \App\Config\Database::getConnection()->query("SELECT id FROM clientes ORDER BY id ASC LIMIT 1")->fetch();
            if ($primerCliente) {
                $clienteId = (int)$primerCliente['id'];
            }
        }

        if (empty($input['responsable_id']) && !empty($input['responsable'])) {
            $respNombre = trim($input['responsable']);
            $db = \App\Config\Database::getConnection();
            $stmt = $db->prepare("SELECT id FROM usuarios WHERE nombre LIKE :nombre LIMIT 1");
            $stmt->execute([':nombre' => "%{$respNombre}%"]);
            $u = $stmt->fetch();
            if ($u) {
                $input['responsable_id'] = (int)$u['id'];
            }
        }

        if (empty($nombre) || empty($clienteId)) {
            Response::error('El nombre del proyecto y el cliente son requeridos.', 422);
        }

        $input['cliente_id'] = $clienteId;
        $input['fecha_inicio'] = $fechaInicio;
        if (!isset($input['fecha_fin_estimada']) && isset($input['fecha_limite'])) {
            $input['fecha_fin_estimada'] = $input['fecha_limite'];
        }

        $id = $this->proyectoModel->create($input);
        $proyecto = $this->proyectoModel->findById($id, AuthMiddleware::hasPermission($user, 'proyectos.ver_presupuesto'));

        Audit::log($user['id'], 'CREATE', 'proyectos', $id, "Creó proyecto {$nombre}");

        Response::success($proyecto, 'Proyecto creado exitosamente', 201);
    }

    /**
     * PUT /api/proyectos/{id}
     */
    public function update(int $id): void
    {
        $user = AuthMiddleware::requirePermission('proyectos.editar');
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $proyecto = $this->proyectoModel->findById($id);
        if (!$proyecto) {
            Response::notFound('Proyecto no encontrado.');
        }

        if (!isset($input['fecha_fin_estimada']) && isset($input['fecha_limite'])) {
            $input['fecha_fin_estimada'] = $input['fecha_limite'];
        }

        $this->proyectoModel->update($id, $input);
        $actualizado = $this->proyectoModel->findById($id, AuthMiddleware::hasPermission($user, 'proyectos.ver_presupuesto'));

        Audit::log($user['id'], 'UPDATE', 'proyectos', $id, "Actualizó proyecto #{$id}");

        Response::success($actualizado, 'Proyecto modificado con éxito');
    }

    /**
     * DELETE /api/proyectos/{id}
     */
    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('proyectos.eliminar');
        $proyecto = $this->proyectoModel->findById($id);

        if (!$proyecto) {
            Response::notFound('Proyecto no encontrado.');
        }

        $this->proyectoModel->delete($id);
        Audit::log($user['id'], 'DELETE', 'proyectos', $id, "Eliminó proyecto {$proyecto['nombre']}");

        Response::success(null, 'Proyecto eliminado correctamente');
    }
}
