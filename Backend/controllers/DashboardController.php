<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Middleware\AuthMiddleware;
use PDO;

class DashboardController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    /**
     * GET /api/dashboard
     * Estadísticas segmentadas según perfil RBAC del usuario autenticado
     */
    public function index(): void
    {
        $user = AuthMiddleware::requirePermission('dashboard.ver');
        $rolCodigo = $user['rol_codigo'] ?? '';
        $hoy = date('Y-m-d');

        // ── Vista Cliente Externo: únicamente sus propios proyectos y entregas autorizadas ──
        if ($rolCodigo === 'cliente' || ($user['rol'] ?? '') === 'Cliente') {
            $clienteId = (int)($user['cliente_id'] ?? 0);
            if ($clienteId <= 0) {
                Response::success([
                    'scope' => 'cliente',
                    'resumen' => [
                        'total_usuarios'    => 0,
                        'total_clientes'    => 0,
                        'total_proyectos'   => 0,
                        'tareas_pendientes' => 0,
                    ],
                    'graficos' => [
                        'proyectos_por_estado' => [],
                        'tareas_por_estado'    => [],
                        'asistencias_hoy'      => [],
                        'tareas_por_mes'       => [],
                    ],
                    'proximas_capacitaciones' => [],
                ]);
                return;
            }

            $stmtP = $this->db->prepare("SELECT COUNT(*) FROM proyectos WHERE cliente_id = :cid");
            $stmtP->execute([':cid' => $clienteId]);
            $totalProyectos = (int)$stmtP->fetchColumn();

            $stmtT = $this->db->prepare("
                SELECT COUNT(*) FROM tareas t
                INNER JOIN proyectos p ON t.proyecto_id = p.id
                WHERE p.cliente_id = :cid AND t.visible_cliente = 1 AND t.estado != 'Completada'
            ");
            $stmtT->execute([':cid' => $clienteId]);
            $tareasPendientes = (int)$stmtT->fetchColumn();

            $stmtPE = $this->db->prepare("SELECT estado, COUNT(*) as cantidad FROM proyectos WHERE cliente_id = :cid GROUP BY estado");
            $stmtPE->execute([':cid' => $clienteId]);
            $proyectosPorEstado = $stmtPE->fetchAll();

            $stmtTE = $this->db->prepare("
                SELECT t.estado, COUNT(*) as cantidad FROM tareas t
                INNER JOIN proyectos p ON t.proyecto_id = p.id
                WHERE p.cliente_id = :cid AND t.visible_cliente = 1
                GROUP BY t.estado
            ");
            $stmtTE->execute([':cid' => $clienteId]);
            $tareasPorEstado = $stmtTE->fetchAll();

            Response::success([
                'scope' => 'cliente',
                'resumen' => [
                    'total_usuarios'    => 0,
                    'total_clientes'    => 1,
                    'total_proyectos'   => $totalProyectos,
                    'tareas_pendientes' => $tareasPendientes,
                ],
                'graficos' => [
                    'proyectos_por_estado' => $proyectosPorEstado,
                    'tareas_por_estado'    => $tareasPorEstado,
                    'asistencias_hoy'      => [],
                    'tareas_por_mes'       => [],
                ],
                'proximas_capacitaciones' => [],
            ], 'Dashboard del cliente cargado correctamente');
            return;
        }

        // ── Vista Desarrollador: sus proyectos y tareas asignadas ──
        if ($rolCodigo === 'desarrollador') {
            $uid = (int)$user['id'];

            $stmtP = $this->db->prepare("
                SELECT COUNT(DISTINCT p.id) FROM proyectos p
                WHERE p.responsable_id = :uid
                   OR EXISTS (SELECT 1 FROM proyecto_miembros pm WHERE pm.proyecto_id = p.id AND pm.usuario_id = :uid2)
                   OR EXISTS (SELECT 1 FROM tareas t WHERE t.proyecto_id = p.id AND t.asignado_a = :uid3)
            ");
            $stmtP->execute([':uid' => $uid, ':uid2' => $uid, ':uid3' => $uid]);
            $totalProyectos = (int)$stmtP->fetchColumn();

            $stmtTP = $this->db->prepare("SELECT COUNT(*) FROM tareas WHERE asignado_a = :uid AND estado != 'Completada'");
            $stmtTP->execute([':uid' => $uid]);
            $tareasPendientes = (int)$stmtTP->fetchColumn();

            $stmtTE = $this->db->prepare("SELECT estado, COUNT(*) as cantidad FROM tareas WHERE asignado_a = :uid GROUP BY estado");
            $stmtTE->execute([':uid' => $uid]);
            $tareasPorEstado = $stmtTE->fetchAll();

            $stmtPE = $this->db->prepare("
                SELECT p.estado, COUNT(DISTINCT p.id) as cantidad FROM proyectos p
                WHERE p.responsable_id = :uid
                   OR EXISTS (SELECT 1 FROM proyecto_miembros pm WHERE pm.proyecto_id = p.id AND pm.usuario_id = :uid2)
                GROUP BY p.estado
            ");
            $stmtPE->execute([':uid' => $uid, ':uid2' => $uid]);
            $proyectosPorEstado = $stmtPE->fetchAll();

            $stmtCap = $this->db->prepare("
                SELECT id, tema, instructor, fecha, hora, estado
                FROM capacitaciones WHERE fecha >= :hoy ORDER BY fecha ASC, hora ASC LIMIT 5
            ");
            $stmtCap->execute([':hoy' => $hoy]);

            Response::success([
                'scope' => 'desarrollador',
                'resumen' => [
                    'total_usuarios'    => 0,
                    'total_clientes'    => 0,
                    'total_proyectos'   => $totalProyectos,
                    'tareas_pendientes' => $tareasPendientes,
                ],
                'graficos' => [
                    'proyectos_por_estado' => $proyectosPorEstado,
                    'tareas_por_estado'    => $tareasPorEstado,
                    'asistencias_hoy'      => [],
                    'tareas_por_mes'       => [],
                ],
                'proximas_capacitaciones' => $stmtCap->fetchAll(),
            ], 'Dashboard del desarrollador cargado correctamente');
            return;
        }

        // ── Vista Operativa / Gerencial (Gerente General, Jefe Des., RRHH, Marketing, Contabilidad) ──
        $totalUsuarios = (int)$this->db->query("SELECT COUNT(*) FROM usuarios WHERE estado = 'Activo' AND rol != 'Cliente'")->fetchColumn();
        $totalClientes = (int)$this->db->query("SELECT COUNT(*) FROM clientes WHERE estado = 'Activo'")->fetchColumn();
        $totalProyectos = (int)$this->db->query("SELECT COUNT(*) FROM proyectos")->fetchColumn();
        $totalTareasPendientes = (int)$this->db->query("SELECT COUNT(*) FROM tareas WHERE estado != 'Completada'")->fetchColumn();

        $proyectosPorEstado = $this->db->query("SELECT estado, COUNT(*) as cantidad FROM proyectos GROUP BY estado")->fetchAll();
        $tareasPorEstado = $this->db->query("SELECT estado, COUNT(*) as cantidad FROM tareas GROUP BY estado")->fetchAll();

        $tareasPorMes = $this->db->query("
            SELECT DATE_FORMAT(created_at, '%b') AS mes, COUNT(*) AS tareas
            FROM tareas
            GROUP BY YEAR(created_at), MONTH(created_at), DATE_FORMAT(created_at, '%b')
            ORDER BY YEAR(created_at) ASC, MONTH(created_at) ASC
            LIMIT 6
        ")->fetchAll();

        $stmtAsis = $this->db->prepare("SELECT estado, COUNT(*) as cantidad FROM asistencias WHERE fecha = :hoy GROUP BY estado");
        $stmtAsis->execute([':hoy' => $hoy]);
        $asistenciasHoy = $stmtAsis->fetchAll();

        $stmtCap = $this->db->prepare("SELECT id, tema, instructor, fecha, hora, estado FROM capacitaciones WHERE fecha >= :hoy ORDER BY fecha ASC, hora ASC LIMIT 5");
        $stmtCap->execute([':hoy' => $hoy]);
        $proximasCapacitaciones = $stmtCap->fetchAll();

        $resumen = [
            'total_usuarios'    => $totalUsuarios,
            'total_clientes'    => $totalClientes,
            'total_proyectos'   => $totalProyectos,
            'tareas_pendientes' => $totalTareasPendientes,
        ];

        if (AuthMiddleware::hasPermission($user, 'proyectos.ver_presupuesto')) {
            $resumen['presupuesto_total'] = (float)$this->db->query("SELECT COALESCE(SUM(presupuesto), 0) FROM proyectos")->fetchColumn();
        }

        if (AuthMiddleware::hasPermission($user, 'finanzas.ver')) {
            $resumen['ingresos_totales'] = (float)$this->db->query("SELECT COALESCE(SUM(monto), 0) FROM movimientos_financieros WHERE tipo = 'Ingreso' AND estado != 'Anulado'")->fetchColumn();
            $resumen['egresos_totales'] = (float)$this->db->query("SELECT COALESCE(SUM(monto), 0) FROM movimientos_financieros WHERE tipo = 'Egreso' AND estado != 'Anulado'")->fetchColumn();
        }

        Response::success([
            'scope'                   => $rolCodigo ?: 'general',
            'resumen'                 => $resumen,
            'graficos'                => [
                'proyectos_por_estado' => $proyectosPorEstado,
                'tareas_por_estado'    => $tareasPorEstado,
                'asistencias_hoy'      => $asistenciasHoy,
                'tareas_por_mes'       => $tareasPorMes,
            ],
            'proximas_capacitaciones' => $proximasCapacitaciones,
        ], 'Datos del dashboard cargados correctamente');
    }
}
