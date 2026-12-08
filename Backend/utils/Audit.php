<?php

namespace App\Utils;

use App\Config\Database;
use Throwable;

class Audit
{
    public static function log(?int $usuarioId, string $accion, string $modulo, ?int $registroId = null, ?string $detalle = null): void
    {
        try {
            $db = Database::getConnection();
            $stmt = $db->prepare("
                INSERT INTO audit_logs (usuario_id, accion, modulo, registro_id, detalle)
                VALUES (:usuario_id, :accion, :modulo, :registro_id, :detalle)
            ");
            $stmt->execute([
                ':usuario_id'  => $usuarioId,
                ':accion'      => substr($accion, 0, 60),
                ':modulo'      => substr($modulo, 0, 60),
                ':registro_id' => $registroId,
                ':detalle'     => $detalle ? substr($detalle, 0, 255) : null,
            ]);
        } catch (Throwable) {
            // Nunca interrumpir la operación principal si la bitácora falla
        }
    }
}
