import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Plus, Calendar, Clock, CheckCircle, Circle, Trash2 } from 'lucide-react';
import { recordatoriosService } from '../services/api';
import { Recordatorio, Prioridad } from '../types';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Loading from '../components/ui/Loading';
import { tc } from '../utils/themeClasses';
import { useTheme } from '../context/ThemeContext';
import { getSwalConfig, getSwalDeleteConfig } from '../utils/swalTheme';
import Swal from 'sweetalert2';

const Recordatorios: React.FC = () => {
  const { isDark } = useTheme();
  const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);
  const [filtro, setFiltro] = useState<'todos' | 'pendientes' | 'completados'>('todos');
  const [isLoading, setIsLoading] = useState(true);

  const fetchRecordatorios = useCallback(async () => {
    try {
      const data = await recordatoriosService.getAll();
      setRecordatorios(data);
    } catch {
      setRecordatorios([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRecordatorios();
  }, [fetchRecordatorios]);

  const handleToggle = async (rec: Recordatorio) => {
    try {
      const updated = await recordatoriosService.update(rec.id, { completado: !rec.completado });
      setRecordatorios((prev) => prev.map((r) => (r.id === rec.id ? updated : r)));
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo actualizar.' });
    }
  };

  const handleDelete = (rec: Recordatorio) => {
    Swal.fire({
      ...getSwalDeleteConfig(isDark),
      title: '¿Eliminar recordatorio?',
      text: `Se borrará "${rec.titulo}" permanentemente.`,
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await recordatoriosService.delete(rec.id);
          setRecordatorios((prev) => prev.filter((r) => r.id !== rec.id));
          Swal.fire({
            ...getSwalConfig(isDark),
            icon: 'success',
            title: 'Eliminado',
            text: 'El recordatorio fue eliminado.',
            timer: 1500,
            showConfirmButton: false,
          });
        } catch {
          Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo eliminar.' });
        }
      }
    });
  };

  const handleCrear = () => {
    const today = new Date().toISOString().split('T')[0];
    Swal.fire({
      ...getSwalConfig(isDark),
      title: 'Nuevo Recordatorio',
      html: `
        <input id="rec-titulo" class="swal2-input" placeholder="Título *">
        <input id="rec-desc"   class="swal2-input" placeholder="Descripción">
        <input id="rec-fecha"  class="swal2-input" type="date" value="${today}">
        <input id="rec-hora"   class="swal2-input" type="time" value="09:00">
        <select id="rec-prio" class="swal2-input">
          <option value="Alta">Prioridad Alta</option>
          <option value="Media" selected>Prioridad Media</option>
          <option value="Baja">Prioridad Baja</option>
        </select>
      `,
      confirmButtonText: 'Guardar',
      showCancelButton: true,
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const titulo = (document.getElementById('rec-titulo') as HTMLInputElement).value.trim();
        const desc   = (document.getElementById('rec-desc')   as HTMLInputElement).value.trim();
        const fecha  = (document.getElementById('rec-fecha')  as HTMLInputElement).value;
        const hora   = (document.getElementById('rec-hora')   as HTMLInputElement).value;
        const prio   = (document.getElementById('rec-prio')   as HTMLSelectElement).value as Prioridad;
        if (!titulo || !fecha) {
          Swal.showValidationMessage('Título y fecha son obligatorios');
          return null;
        }
        return { titulo, desc, fecha, hora, prio };
      },
    }).then(async (result) => {
      if (result.isConfirmed && result.value) {
        try {
          const nuevo = await recordatoriosService.create({
            titulo: result.value.titulo,
            descripcion: result.value.desc,
            fecha: result.value.fecha,
            hora: result.value.hora || '09:00',
            prioridad: result.value.prio,
          });
          setRecordatorios((prev) => [nuevo, ...prev]);
          Swal.fire({
            ...getSwalConfig(isDark),
            icon: 'success',
            title: 'Recordatorio creado',
            timer: 1800,
            showConfirmButton: false,
          });
        } catch {
          Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo crear el recordatorio.' });
        }
      }
    });
  };

  const filtered = recordatorios.filter((r) => {
    if (filtro === 'pendientes') return !r.completado;
    if (filtro === 'completados') return r.completado;
    return true;
  });

  if (isLoading) return <Loading text="Cargando recordatorios..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Recordatorios</h1>
          <p className={`mt-1 ${tc.textMuted}`}>Agenda personal guardada en tu cuenta</p>
        </div>
        <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={handleCrear}>
          Nuevo Recordatorio
        </Button>
      </motion.div>

      <div className="flex gap-2">
        {(['todos', 'pendientes', 'completados'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
              filtro === f
                ? 'bg-light-accent dark:bg-codaini-cyan text-white dark:text-codaini-navy'
                : `${tc.surface2} ${tc.textMuted} border ${tc.border}`
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className={`${tc.cardShadow} p-6 space-y-3`}>
        {filtered.length === 0 ? (
          <div className={`text-center py-12 ${tc.textMuted}`}>
            <p className="text-sm">No hay recordatorios en esta vista</p>
          </div>
        ) : (
          filtered.map((rec) => (
            <div key={rec.id}
              className={`p-4 border ${tc.border} rounded-xl flex items-center justify-between gap-4 ${tc.hoverCard} transition-colors ${rec.completado ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <button onClick={() => void handleToggle(rec)} className="mt-0.5 text-light-accent dark:text-codaini-cyan flex-shrink-0">
                  {rec.completado ? <CheckCircle className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                </button>
                <div className="min-w-0">
                  <h4 className={`font-semibold ${tc.textPrimary} ${rec.completado ? 'line-through' : ''}`}>{rec.titulo}</h4>
                  {rec.descripcion && <p className={`text-sm ${tc.textMuted} mt-0.5`}>{rec.descripcion}</p>}
                  <div className={`flex items-center gap-4 mt-2 text-xs ${tc.textMuted}`}>
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {rec.fecha}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {rec.hora}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge variant={rec.prioridad === 'Alta' ? 'danger' : rec.prioridad === 'Media' ? 'warning' : 'info'} dot>
                  {rec.prioridad}
                </Badge>
                <button onClick={() => handleDelete(rec)} className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10" title="Eliminar">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </motion.div>
    </div>
  );
};

export default Recordatorios;
