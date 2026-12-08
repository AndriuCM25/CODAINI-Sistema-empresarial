<?php

namespace App\Controllers;

use App\Config\Database;
use App\Utils\Response;
use App\Utils\Audit;
use App\Middleware\AuthMiddleware;
use PDO;

class FinanzaController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        AuthMiddleware::requirePermission('finanzas.ver');

        $movimientos = $this->db->query("
            SELECT m.*, p.nombre AS proyecto_nombre,
                   CONCAT(u.nombre, IF(u.apellidos IS NOT NULL AND u.apellidos != '', CONCAT(' ', u.apellidos), '')) AS registrado_nombre
            FROM movimientos_financieros m
            LEFT JOIN proyectos p ON m.proyecto_id = p.id
            LEFT JOIN usuarios u ON m.registrado_por = u.id
            ORDER BY m.fecha DESC, m.id DESC
        ")->fetchAll();

        $resumen = $this->db->query("
            SELECT
                COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado != 'Anulado' THEN monto ELSE 0 END), 0) AS total_ingresos,
                COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estado != 'Anulado' THEN monto ELSE 0 END), 0) AS total_egresos,
                COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estado = 'Pendiente' THEN monto ELSE 0 END), 0) AS por_cobrar
            FROM movimientos_financieros
        ")->fetch();

        $presupuestos = (float)$this->db->query("SELECT COALESCE(SUM(presupuesto), 0) FROM proyectos")->fetchColumn();

        Response::success([
            'movimientos' => $movimientos,
            'resumen' => [
                'total_ingresos'   => (float)$resumen['total_ingresos'],
                'total_egresos'    => (float)$resumen['total_egresos'],
                'balance_neto'     => (float)$resumen['total_ingresos'] - (float)$resumen['total_egresos'],
                'por_cobrar'       => (float)$resumen['por_cobrar'],
                'presupuesto_total'=> $presupuestos,
            ],
        ]);
    }

    public function store(): void
    {
        $user = AuthMiddleware::requirePermission('finanzas.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;

        $tipo = $input['tipo'] ?? 'Ingreso';
        $categoria = trim($input['categoria'] ?? '');
        $descripcion = trim($input['descripcion'] ?? '');
        $monto = (float)($input['monto'] ?? 0);
        $fecha = $input['fecha'] ?? date('Y-m-d');

        if (!in_array($tipo, ['Ingreso', 'Egreso'], true) || empty($categoria) || empty($descripcion) || $monto <= 0) {
            Response::error('Tipo, categoría, descripción y monto positivo son obligatorios.', 422);
        }

        $stmt = $this->db->prepare("
            INSERT INTO movimientos_financieros (proyecto_id, tipo, categoria, descripcion, monto, fecha, estado, registrado_por)
            VALUES (:proyecto_id, :tipo, :categoria, :descripcion, :monto, :fecha, :estado, :uid)
        ");
        $stmt->execute([
            ':proyecto_id' => !empty($input['proyecto_id']) ? (int)$input['proyecto_id'] : null,
            ':tipo'        => $tipo,
            ':categoria'   => $categoria,
            ':descripcion' => $descripcion,
            ':monto'       => $monto,
            ':fecha'       => $fecha,
            ':estado'      => in_array($input['estado'] ?? '', ['Pendiente', 'Pagado', 'Anulado'], true) ? $input['estado'] : 'Pagado',
            ':uid'         => (int)$user['id'],
        ]);

        $id = (int)$this->db->lastInsertId();
        $row = $this->db->query("SELECT m.*, p.nombre AS proyecto_nombre FROM movimientos_financieros m LEFT JOIN proyectos p ON m.proyecto_id = p.id WHERE m.id = {$id}")->fetch();
        Audit::log($user['id'], 'CREATE', 'finanzas', $id, "{$tipo} S/. {$monto}: {$descripcion}");

        Response::success($row, 'Movimiento financiero registrado', 201);
    }

    public function update(int $id): void
    {
        $user = AuthMiddleware::requirePermission('finanzas.gestionar');
        $input = json_decode(file_get_contents('php://input'), true) ?: [];

        $fields = [];
        $params = [':id' => $id];
        foreach (['proyecto_id', 'tipo', 'categoria', 'descripcion', 'monto', 'fecha', 'estado'] as $f) {
            if (array_key_exists($f, $input)) {
                $fields[] = "{$f} = :{$f}";
                $params[":{$f}"] = $f === 'proyecto_id' && empty($input[$f]) ? null : $input[$f];
            }
        }
        if (empty($fields)) {
            Response::error('No hay datos para actualizar.', 422);
        }

        $stmt = $this->db->prepare("UPDATE movimientos_financieros SET " . implode(', ', $fields) . " WHERE id = :id");
        $stmt->execute($params);

        $row = $this->db->query("SELECT m.*, p.nombre AS proyecto_nombre FROM movimientos_financieros m LEFT JOIN proyectos p ON m.proyecto_id = p.id WHERE m.id = {$id}")->fetch();
        Audit::log($user['id'], 'UPDATE', 'finanzas', $id, "Actualizó movimiento #{$id}");
        Response::success($row, 'Movimiento actualizado');
    }

    public function delete(int $id): void
    {
        $user = AuthMiddleware::requirePermission('finanzas.gestionar');
        $stmt = $this->db->prepare("DELETE FROM movimientos_financieros WHERE id = :id");
        $stmt->execute([':id' => $id]);
        Audit::log($user['id'], 'DELETE', 'finanzas', $id, "Eliminó movimiento #{$id}");
        Response::success(null, 'Movimiento eliminado');
    }
}
