<?php

namespace App\Controllers;

use App\Models\Capacitacion;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class CapacitacionController
{
    private Capacitacion $capacitacionModel;

    public function __construct()
    {
        $this->capacitacionModel = new Capacitacion();
    }

    /**
     * GET /api/capacitaciones
     */
    public function index(): void
    {
        AuthMiddleware::requirePermission('capacitaciones.ver');
        $capacitaciones = $this->capacitacionModel->getAll();
        Response::success($capacitaciones);
    }

    /**
     * GET /api/capacitaciones/{id}
     */
    public function show(int $id): void
    {
        AuthMiddleware::requirePermission('capacitaciones.ver');
        $capacitacion = $this->capacitacionModel->findById($id);

        if (!$capacitacion) {
            Response::notFound('Capacitación no encontrada.');
        }

        $capacitacion['participantes'] = $this->capacitacionModel->getParticipantes($id);
        Response::success($capacitacion);
    }

    /**
     * POST /api/capacitaciones
     */
    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('capacitaciones.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $tema = trim($input['tema'] ?? $input['nombre'] ?? '');
        $instructor = trim($input['instructor'] ?? '');
        $fecha = $input['fecha'] ?? null;
        $hora = $input['hora'] ?? null;

        if (empty($tema) || empty($instructor) || empty($fecha) || empty($hora)) {
            Response::error('Tema o nombre, instructor, fecha y hora son obligatorios.', 422);
        }

        $input['tema'] = $tema;
        $id = $this->capacitacionModel->create($input);
        $capacitacion = $this->capacitacionModel->findById($id);

        Audit::log($user['id'], 'CREATE', 'capacitaciones', $id, "Creó capacitación {$tema}");

        Response::success($capacitacion, 'Capacitación programada con éxito', 201);
    }

    /**
     * PUT /api/capacitaciones/{id}
     */
    public function update(int $id): void
    {
        $user = AuthMiddleware::requirePermission('capacitaciones.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $capacitacion = $this->capacitacionModel->findById($id);
        if (!$capacitacion) {
            Response::notFound('Capacitación no encontrada.');
        }

        if (empty($input['tema']) && !empty($input['nombre'])) {
            $input['tema'] = $input['nombre'];
        }

        $this->capacitacionModel->update($id, $input);
        $actualizada = $this->capacitacionModel->findById($id);

        Audit::log($user['id'], 'UPDATE', 'capacitaciones', $id, "Actualizó capacitación #{$id}");

        Response::success($actualizada, 'Capacitación modificada con éxito');
    }

    /**
     * DELETE /api/capacitaciones/{id}
     */
    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('capacitaciones.gestionar');
        $capacitacion = $this->capacitacionModel->findById($id);

        if (!$capacitacion) {
            Response::notFound('Capacitación no encontrada.');
        }

        $this->capacitacionModel->delete($id);
        Audit::log($user['id'], 'DELETE', 'capacitaciones', $id, "Eliminó capacitación {$capacitacion['tema']}");

        Response::success(null, 'Capacitación eliminada satisfactoriamente');
    }

    /**
     * GET /api/capacitaciones/{id}/participantes
     */
    public function participantes(int $id): void
    {
        AuthMiddleware::requirePermission('capacitaciones.ver');
        $participantes = $this->capacitacionModel->getParticipantes($id);
        Response::success($participantes);
    }

    /**
     * POST /api/capacitaciones/{id}/participantes
     */
    public function agregarParticipante(int $id): void
    {
        $user = AuthMiddleware::requireAnyPermission(['capacitaciones.gestionar', 'capacitaciones.inscribirse']);
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $usuarioId = (AuthMiddleware::hasPermission($user, 'capacitaciones.gestionar') && !empty($input['usuario_id']))
            ? (int)$input['usuario_id']
            : $user['id'];

        $this->capacitacionModel->agregarParticipante($id, $usuarioId);
        Audit::log($user['id'], 'INSCRIBIR', 'capacitaciones', $id, "Inscribió usuario #{$usuarioId}");

        Response::success($this->capacitacionModel->getParticipantes($id), 'Participante registrado exitosamente en la capacitación');
    }

    /**
     * PUT /api/capacitaciones/{id}/participantes/{usuarioId}
     */
    public function actualizarAsistenciaParticipante(int $id, int $usuarioId): void
    {
        $user = AuthMiddleware::requirePermission('capacitaciones.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $estado = $input['asistencia_estado'] ?? 'Asistió';

        $this->capacitacionModel->actualizarEstadoParticipante($id, $usuarioId, $estado);
        Audit::log($user['id'], 'ASISTENCIA_CAPACITACION', 'capacitaciones', $id, "Usuario #{$usuarioId} -> {$estado}");

        Response::success($this->capacitacionModel->getParticipantes($id), 'Estado de asistencia actualizado');
    }
}
