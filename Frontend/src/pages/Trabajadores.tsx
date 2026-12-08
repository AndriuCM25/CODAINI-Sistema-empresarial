import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Edit, Clock } from 'lucide-react';
import { Trabajador, Asistencia } from '../types';
import { trabajadoresService, asistenciasService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Badge from '../components/ui/Badge';
import SearchBar from '../components/ui/SearchBar';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';
import { tc } from '../utils/themeClasses';
import { getSwalConfig } from '../utils/swalTheme';
import Swal from 'sweetalert2';

const Trabajadores: React.FC = () => {
  const { can } = useAuth();
  const { isDark } = useTheme();
  const canManage = can('trabajadores.gestionar');
  const canSeeAttendance = can('asistencias.ver_todas');

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [editModal, setEditModal] = useState<Trabajador | null>(null);
  const [editForm, setEditForm] = useState({ cargo: '', area: '', telefono: '' });

  const [histModal, setHistModal] = useState<Trabajador | null>(null);
  const [historial, setHistorial] = useState<Asistencia[]>([]);

  const fetchTrabajadores = useCallback(async () => {
    try {
      const data = await trabajadoresService.getAll();
      setTrabajadores(data);
    } catch {
      setTrabajadores([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTrabajadores();
  }, [fetchTrabajadores]);

  const abrirEditar = (t: Trabajador) => {
    setEditModal(t);
    setEditForm({ cargo: t.cargo || '', area: t.area || '', telefono: t.telefono || '' });
  };

  const guardarEdicion = async () => {
    if (!editModal) return;
    try {
      const updated = await trabajadoresService.update(editModal.id, {
        cargo: editForm.cargo.trim(),
        area: editForm.area.trim(),
        telefono: editForm.telefono.trim(),
      });
      setTrabajadores((prev) => prev.map((t) => (t.id === editModal.id ? updated : t)));
      setEditModal(null);
      Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Ficha actualizada', timer: 1600, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo actualizar.' });
    }
  };

  const abrirHistorial = async (t: Trabajador) => {
    setHistModal(t);
    try {
      const data = await asistenciasService.getAll({ usuario_id: t.id });
      setHistorial(data);
    } catch {
      setHistorial([]);
    }
  };

  const filteredTrabajadores = trabajadores.filter(
    (t) =>
      t.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.apellidos || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.cargo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.area || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) return <Loading text="Cargando trabajadores..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Personal y Equipo</h1>
        <p className={`mt-1 ${tc.textMuted}`}>Directorio interno, cargos, áreas y control RR.HH.</p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className={`${tc.cardShadow} p-6`}>
        <div className="mb-6">
          <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Buscar por nombre, cargo o área..." />
        </div>

        {filteredTrabajadores.length === 0 ? (
          <div className={`text-center py-16 ${tc.textMuted}`}>
            <p className="text-sm">No se encontraron trabajadores</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTrabajadores.map((trabajador) => (
              <motion.div key={trabajador.id} whileHover={{ y: -4 }}
                className={`${tc.card} p-6 hover:shadow-lg dark:hover:shadow-codaini transition-all duration-300 flex flex-col justify-between`}>
                <div>
                  <div className="flex items-center space-x-4 mb-4">
                    <Avatar src={trabajador.fotoPerfil} iniciales={trabajador.iniciales} size="lg" />
                    <div className="flex-1 min-w-0">
                      <h3 className={`font-bold ${tc.textPrimary} truncate`}>
                        {trabajador.nombre} {trabajador.apellidos}
                      </h3>
                      <p className="text-xs font-semibold text-light-accent dark:text-codaini-cyan truncate">
                        {trabajador.rolNombre || trabajador.rol}
                      </p>
                      <p className={`text-xs ${tc.textMuted}`}>{trabajador.cargo || 'Sin cargo'}</p>
                    </div>
                  </div>
                  <div className={`space-y-1.5 text-sm ${tc.textMuted}`}>
                    <p><span className={`font-medium ${tc.textPrimary}`}>Área:</span> {trabajador.area || 'No asignada'}</p>
                    <p><span className={`font-medium ${tc.textPrimary}`}>Email:</span> {trabajador.email}</p>
                    <p><span className={`font-medium ${tc.textPrimary}`}>Teléfono:</span> {trabajador.telefono || '—'}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-light-border dark:border-codaini-border flex items-center justify-between">
                  <Badge variant={trabajador.estado === 'Activo' ? 'success' : 'danger'} dot>{trabajador.estado}</Badge>
                  <div className="flex items-center gap-1">
                    {canSeeAttendance && (
                      <button onClick={() => void abrirHistorial(trabajador)} className="p-1.5 rounded text-light-accent dark:text-codaini-cyan hover:bg-light-accent/10" title="Ver historial de asistencia">
                        <Clock className="w-4 h-4" />
                      </button>
                    )}
                    {canManage && (
                      <button onClick={() => abrirEditar(trabajador)} className="p-1.5 rounded text-blue-500 hover:bg-blue-500/10" title="Editar ficha laboral">
                        <Edit className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      <Modal isOpen={Boolean(editModal)} onClose={() => setEditModal(null)} title={`Ficha Laboral: ${editModal?.nombre || ''}`}>
        <div className="space-y-4">
          <div>
            <label className={tc.inputLabel}>Cargo</label>
            <input type="text" value={editForm.cargo} onChange={(e) => setEditForm({ ...editForm, cargo: e.target.value })} className={tc.input} />
          </div>
          <div>
            <label className={tc.inputLabel}>Área</label>
            <input type="text" value={editForm.area} onChange={(e) => setEditForm({ ...editForm, area: e.target.value })} className={tc.input} />
          </div>
          <div>
            <label className={tc.inputLabel}>Teléfono</label>
            <input type="text" value={editForm.telefono} onChange={(e) => setEditForm({ ...editForm, telefono: e.target.value })} className={tc.input} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditModal(null)}>Cancelar</Button>
            <Button variant="primary" onClick={guardarEdicion}>Guardar</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={Boolean(histModal)} onClose={() => setHistModal(null)} title={`Historial de Asistencia: ${histModal?.nombre || ''}`} size="lg">
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {historial.length === 0 ? (
            <p className={`text-sm text-center py-6 ${tc.textMuted}`}>Sin registros de asistencia.</p>
          ) : (
            historial.map((a) => (
              <div key={a.id} className={`p-3 rounded-lg border ${tc.border} flex items-center justify-between text-sm`}>
                <div>
                  <span className={`font-semibold ${tc.textPrimary}`}>{a.fecha}</span>
                  <span className={`ml-3 ${tc.textMuted}`}>Entrada: {a.horaEntrada || '—'} · Salida: {a.horaSalida || '—'}</span>
                </div>
                <Badge variant={a.estado === 'Presente' ? 'success' : 'warning'}>{a.estado}</Badge>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Trabajadores;
