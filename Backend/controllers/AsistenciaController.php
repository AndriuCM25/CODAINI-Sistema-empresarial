<?php

namespace App\Controllers;

use App\Models\Asistencia;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;

class AsistenciaController
{
    private Asistencia $asistenciaModel;

    public function __construct()
    {
        $this->asistenciaModel = new Asistencia();
    }

    /**
     * GET /api/asistencias
     */
    public function index(): void
    {
        $user = AuthMiddleware::requireAnyPermission(['asistencias.ver_todas', 'asistencias.ver_propias']);
        $fecha = $_GET['fecha'] ?? null;
        $usuarioIdFiltro = !empty($_GET['usuario_id']) ? (int)$_GET['usuario_id'] : null;

        if (AuthMiddleware::hasPermission($user, 'asistencias.ver_todas')) {
            if ($usuarioIdFiltro !== null) {
                Response::success($this->asistenciaModel->getByUsuario($usuarioIdFiltro));
                return;
            }
            Response::success($this->asistenciaModel->getAll($fecha));
            return;
        }

        Response::success($this->asistenciaModel->getByUsuario($user['id']));
    }

    /**
     * POST /api/asistencias/entrada
     */
    public function marcarEntrada(): void
    {
        $user = AuthMiddleware::requirePermission('asistencias.marcar');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $hoy = date('Y-m-d');
        $yaRegistrado = $this->asistenciaModel->findByUsuarioAndFecha($user['id'], $hoy);

        if ($yaRegistrado && !empty($yaRegistrado['hora_entrada'])) {
            Response::error('Ya has registrado tu hora de entrada para el día de hoy.', 400);
        }

        $horaEntrada = date('H:i:s');
        $estado = $input['estado'] ?? (date('H:i:s') > '09:05:00' ? 'Tarde' : 'Presente');
        $observaciones = $input['observaciones'] ?? null;

        $this->asistenciaModel->marcarEntrada($user['id'], $horaEntrada, $estado, $observaciones);
        $asistencia = $this->asistenciaModel->findByUsuarioAndFecha($user['id'], $hoy);

        Audit::log($user['id'], 'MARCAR_ENTRADA', 'asistencias', (int)($asistencia['id'] ?? 0), "Entrada {$horaEntrada}");

        Response::success($asistencia, 'Entrada registrada correctamente', 201);
    }

    /**
     * POST /api/asistencias/salida
     */
    public function marcarSalida(): void
    {
        $user = AuthMiddleware::requirePermission('asistencias.marcar');
        $hoy = date('Y-m-d');

        $asistencia = $this->asistenciaModel->findByUsuarioAndFecha($user['id'], $hoy);
        if (!$asistencia) {
            Response::error('Debes registrar tu entrada antes de marcar la salida.', 400);
        }

        if (!empty($asistencia['hora_salida'])) {
            Response::error('Ya has registrado tu salida el día de hoy.', 400);
        }

        $horaSalida = date('H:i:s');
        $this->asistenciaModel->marcarSalida($user['id'], $horaSalida);
        $asistenciaActualizada = $this->asistenciaModel->findByUsuarioAndFecha($user['id'], $hoy);

        Audit::log($user['id'], 'MARCAR_SALIDA', 'asistencias', (int)($asistenciaActualizada['id'] ?? 0), "Salida {$horaSalida}");

        Response::success($asistenciaActualizada, 'Salida registrada satisfactoriamente');
    }

    /**
     * POST /api/asistencias (Registro manual por RR.HH. / Admin)
     */
    public function storeManual(): void
    {
        $user = AuthMiddleware::requirePermission('asistencias.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $targetUserId = !empty($input['usuario_id']) ? (int)$input['usuario_id'] : 0;
        $fecha = $input['fecha'] ?? date('Y-m-d');
        $horaEntrada = $input['hora_entrada'] ?? date('H:i:s');
        $estado = $input['estado'] ?? 'Presente';
        $observaciones = $input['observaciones'] ?? null;

        if ($targetUserId <= 0) {
            Response::error('El trabajador (usuario_id) es obligatorio.', 422);
        }

        $this->asistenciaModel->marcarEntrada($targetUserId, $horaEntrada, $estado, $observaciones, $fecha);
        if (!empty($input['hora_salida'])) {
            $this->asistenciaModel->marcarSalida($targetUserId, $input['hora_salida'], $fecha);
        }

        $asistencia = $this->asistenciaModel->findByUsuarioAndFecha($targetUserId, $fecha);
        Audit::log($user['id'], 'MANUAL_ASISTENCIA', 'asistencias', (int)($asistencia['id'] ?? 0), "Registro manual usuario #{$targetUserId}");

        Response::success($asistencia, 'Asistencia registrada correctamente', 201);
    }

    /**
     * GET /api/asistencias/mi-historial
     */
    public function miHistorial(): void
    {
        $user = AuthMiddleware::requireAnyPermission(['asistencias.ver_propias', 'asistencias.ver_todas']);
        $historial = $this->asistenciaModel->getByUsuario($user['id']);
        Response::success($historial);
    }
}
