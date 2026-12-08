<?php

namespace App\Controllers;

use App\Models\Tarea;
use App\Models\Proyecto;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class TareaController
{
    private Tarea $tareaModel;
    private Proyecto $proyectoModel;

    public function __construct()
    {
        $this->tareaModel = new Tarea();
        $this->proyectoModel = new Proyecto();
    }

    /**
     * GET /api/tareas
     */
    public function index(): void
    {
        $user = AuthMiddleware::requireAnyPermission(['tareas.ver_todas', 'tareas.ver_propias']);
        $proyectoId = isset($_GET['proyecto_id']) ? (int)$_GET['proyecto_id'] : null;
        $tareas = $this->tareaModel->getAll($proyectoId, $user);
        Response::success($tareas);
    }

    /**
     * GET /api/tareas/{id}
     */
    public function show(int $id): void
    {
        $user = AuthMiddleware::requireAnyPermission(['tareas.ver_todas', 'tareas.ver_propias']);
        $tarea = $this->tareaModel->findById($id);

        if (!$tarea) {
            Response::notFound('Tarea no encontrada.');
        }

        if (!AuthMiddleware::hasPermission($user, 'tareas.ver_todas')) {
            if (($user['rol_codigo'] ?? '') === 'cliente') {
                if (empty($tarea['visible_cliente']) || (int)$tarea['proyecto_cliente_id'] !== (int)$user['cliente_id']) {
                    Response::forbidden('No tienes permiso para ver esta tarea.');
                }
            } elseif (!$this->proyectoModel->canUserAccess($user, (int)$tarea['proyecto_id']) && (int)$tarea['asignado_a'] !== (int)$user['id']) {
                Response::forbidden('No tienes permiso para ver esta tarea.');
            }
        }

        Response::success($tarea);
    }

    /**
     * POST /api/tareas
     */
    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('tareas.crear');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $proyectoId = !empty($input['proyecto_id']) ? (int)$input['proyecto_id'] : null;
        $titulo = trim($input['titulo'] ?? '');

        if (empty($proyectoId) && !empty($input['proyecto'])) {
            $proyectoNombre = trim($input['proyecto']);
            $db = \App\Config\Database::getConnection();
            $stmt = $db->prepare("SELECT id FROM proyectos WHERE nombre LIKE :nombre LIMIT 1");
            $stmt->execute([':nombre' => "%{$proyectoNombre}%"]);
            $p = $stmt->fetch();
            if ($p) {
                $proyectoId = (int)$p['id'];
            }
        }

        if (empty($proyectoId)) {
            $primerP = \App\Config\Database::getConnection()->query("SELECT id FROM proyectos ORDER BY id ASC LIMIT 1")->fetch();
            if ($primerP) {
                $proyectoId = (int)$primerP['id'];
            }
        }

        if (empty($proyectoId) || empty($titulo)) {
            Response::error('El proyecto asociado y el título de la tarea son requeridos.', 422);
        }

        $input['proyecto_id'] = $proyectoId;

        if (!isset($input['asignado_a']) && isset($input['responsable_id'])) {
            $input['asignado_a'] = !empty($input['responsable_id']) ? (int)$input['responsable_id'] : null;
        }

        if (empty($input['asignado_a']) && !empty($input['responsable'])) {
            $respNombre = trim($input['responsable']);
            $db = \App\Config\Database::getConnection();
            $stmt = $db->prepare("SELECT id FROM usuarios WHERE nombre LIKE :nombre LIMIT 1");
            $stmt->execute([':nombre' => "%{$respNombre}%"]);
            $u = $stmt->fetch();
            if ($u) {
                $input['asignado_a'] = (int)$u['id'];
            }
        }

        if (!isset($input['fecha_vencimiento']) && isset($input['fecha_limite'])) {
            $input['fecha_vencimiento'] = $input['fecha_limite'];
        }

        $id = $this->tareaModel->create($input);
        $tarea = $this->tareaModel->findById($id);

        Audit::log($user['id'], 'CREATE', 'tareas', $id, "Creó tarea {$titulo}");

        Response::success($tarea, 'Tarea creada satisfactoriamente', 201);
    }

    /**
     * PUT /api/tareas/{id}
     */
    public function update(int $id): void
    {
        $user = AuthMiddleware::requireAnyPermission(['tareas.editar_todas', 'tareas.editar_propias']);
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $tarea = $this->tareaModel->findById($id);
        if (!$tarea) {
            Response::notFound('Tarea no encontrada.');
        }

        $canEditAll = AuthMiddleware::hasPermission($user, 'tareas.editar_todas');

        if (!$canEditAll) {
            if ((int)$tarea['asignado_a'] !== (int)$user['id'] && !$this->proyectoModel->canUserAccess($user, (int)$tarea['proyecto_id'])) {
                Response::forbidden('Solo puedes actualizar el avance de tus tareas asignadas.');
            }
            // Un desarrollador solo actualiza avance y detalles técnicos, no reasigna ni cambia proyecto/visibilidad
            $allowedSelf = ['estado', 'fase', 'repositorio', 'feature', 'descripcion', 'etiquetas'];
            $input = array_intersect_key($input, array_flip($allowedSelf));
        } else {
            if (!isset($input['asignado_a']) && isset($input['responsable_id'])) {
                $input['asignado_a'] = !empty($input['responsable_id']) ? (int)$input['responsable_id'] : null;
            }
            if (!isset($input['fecha_vencimiento']) && isset($input['fecha_limite'])) {
                $input['fecha_vencimiento'] = $input['fecha_limite'];
            }
        }

        $this->tareaModel->update($id, $input);
        $actualizada = $this->tareaModel->findById($id);

        Audit::log($user['id'], 'UPDATE', 'tareas', $id, "Actualizó tarea #{$id}");

        Response::success($actualizada, 'Tarea actualizada con éxito');
    }

    /**
     * DELETE /api/tareas/{id}
     */
    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('tareas.eliminar');
        $tarea = $this->tareaModel->findById($id);

        if (!$tarea) {
            Response::notFound('Tarea no encontrada.');
        }

        $this->tareaModel->delete($id);
        Audit::log($user['id'], 'DELETE', 'tareas', $id, "Eliminó tarea {$tarea['titulo']}");

        Response::success(null, 'Tarea eliminada exitosamente');
    }
}
