import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { AuditLogItem } from '../types';
import { auditoriaService } from '../services/api';
import { tc } from '../utils/themeClasses';
import Badge from '../components/ui/Badge';
import Loading from '../components/ui/Loading';

const Auditoria: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    auditoriaService.getAll()
      .then(setLogs)
      .catch(() => setLogs([]))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <Loading text="Cargando bitácora..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className={`text-3xl font-bold ${tc.textHeading} flex items-center gap-2`}>
          <ShieldCheck className="w-7 h-7 text-light-accent dark:text-codaini-cyan" />
          Bitácora de Auditoría
        </h1>
        <p className={`mt-1 ${tc.textMuted}`}>Historial persistente de acciones realizadas en el sistema</p>
      </motion.div>

      <div className={`${tc.cardShadow} p-6 overflow-x-auto`}>
        <table className="min-w-full">
          <thead>
            <tr>
              {['Fecha / Hora', 'Usuario', 'Perfil', 'Módulo', 'Acción', 'Detalle'].map((h) => (
                <th key={h} className={`px-4 py-3 text-left ${tc.tableHead}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className={`divide-y ${tc.divider}`}>
            {logs.map((l) => (
              <tr key={l.id} className={tc.tableRow}>
                <td className={tc.tableCellMuted}>{new Date(l.createdAt).toLocaleString('es-PE')}</td>
                <td className={`px-4 py-3 text-sm font-medium ${tc.textPrimary}`}>{l.usuarioNombre}</td>
                <td className={tc.tableCellMuted}>{l.usuarioRol}</td>
                <td className="px-4 py-3"><Badge variant="info">{l.modulo}</Badge></td>
                <td className="px-4 py-3"><Badge variant={l.accion.includes('DELETE') ? 'danger' : 'success'}>{l.accion}</Badge></td>
                <td className={tc.tableCellMuted}>{l.detalle || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && (
          <p className={`text-center py-8 text-sm ${tc.textMuted}`}>Aún no hay eventos registrados en la bitácora.</p>
        )}
      </div>
    </div>
  );
};

export default Auditoria;
