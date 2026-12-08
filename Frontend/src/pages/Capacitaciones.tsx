import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Plus, Calendar, Clock, Users, Trash2, UserCheck, Edit } from 'lucide-react';
import { Capacitacion, EstadoCapacitacion, CapacitacionParticipante } from '../types';
import { capacitacionesService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import SearchBar from '../components/ui/SearchBar';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';
import { tc } from '../utils/themeClasses';
import { getSwalConfig } from '../utils/swalTheme';
import { useTheme } from '../context/ThemeContext';
import Swal from 'sweetalert2';

interface CapacitacionForm {
  nombre: string;
  descripcion: string;
  instructor: string;
  fecha: string;
  hora: string;
  duracion: string;
  ubicacion: string;
  estado: EstadoCapacitacion;
}

const defaultForm: CapacitacionForm = {
  nombre: '', descripcion: '', instructor: '', fecha: '', hora: '', duracion: '1h 30m', ubicacion: 'Auditorio Central', estado: 'Programada',
};

const estadoBadge = (estado: EstadoCapacitacion) => {
  if (estado === 'Finalizada' || estado === 'Completada') return 'success';
  if (estado === 'En curso') return 'info';
  if (estado === 'Cancelada') return 'danger';
  return 'warning';
};

const Capacitaciones: React.FC = () => {
  const { isDark } = useTheme();
  const { can } = useAuth();
  const canManage = can('capacitaciones.gestionar');
  const canEnroll = can('capacitaciones.inscribirse');

  const [capacitaciones, setCapacitaciones] = useState<Capacitacion[]>([]);
  const [filtered, setFiltered] = useState<Capacitacion[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<Capacitacion | null>(null);
  const [form, setForm] = useState<CapacitacionForm>(defaultForm);

  const [partModalCap, setPartModalCap] = useState<Capacitacion | null>(null);
  const [participantes, setParticipantes] = useState<CapacitacionParticipante[]>([]);

  const fetchCapacitaciones = useCallback(async () => {
    try {
      const data = await capacitacionesService.getAll();
      setCapacitaciones(data);
      setFiltered(data);
    } catch {
      setCapacitaciones([]);
      setFiltered([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCapacitaciones();
  }, [fetchCapacitaciones]);

  useEffect(() => {
    const f = capacitaciones.filter(
      (c) =>
        c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.instructor.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.ubicacion.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFiltered(f);
  }, [searchTerm, capacitaciones]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const abrirNuevo = () => {
    setEditando(null);
    setForm(defaultForm);
    setModalOpen(true);
  };

  const abrirEditar = (cap: Capacitacion) => {
    setEditando(cap);
    setForm({
      nombre: cap.nombre,
      descripcion: cap.descripcion,
      instructor: cap.instructor,
      fecha: cap.fecha,
      hora: cap.hora,
      duracion: cap.duracion,
      ubicacion: cap.ubicacion,
      estado: cap.estado,
    });
    setModalOpen(true);
  };

  const handleGuardar = async () => {
    if (!form.nombre || !form.instructor || !form.fecha || !form.hora) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Campos incompletos', text: 'Nombre, instructor, fecha y hora son obligatorios.' });
      return;
    }
    try {
      if (editando) {
        const updated = await capacitacionesService.update(editando.id, form);
        setCapacitaciones((prev) => prev.map((c) => (c.id === editando.id ? updated : c)));
      } else {
        const nueva = await capacitacionesService.create({ ...form, participantes: [] });
        setCapacitaciones((prev) => [nueva, ...prev]);
      }
      setModalOpen(false);
      setEditando(null);
      setForm(defaultForm);
      Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Guardado', timer: 1800, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo guardar la capacitación.' });
    }
  };

  const handleDelete = async (cap: Capacitacion) => {
    const result = await Swal.fire({
      ...getSwalConfig(isDark),
      title: '¿Eliminar capacitación?',
      text: `Se eliminará permanentemente "${cap.nombre}".`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    });

    if (result.isConfirmed) {
      try {
        await capacitacionesService.delete(cap.id);
        setCapacitaciones((prev) => prev.filter((c) => c.id !== cap.id));
        Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Eliminada', timer: 1600, showConfirmButton: false });
      } catch {
        Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo eliminar.' });
      }
    }
  };

  const handleInscribirme = async (cap: Capacitacion) => {
    try {
      await capacitacionesService.inscribir(cap.id);
      await fetchCapacitaciones();
      Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Inscrito', text: `Te inscribiste en "${cap.nombre}".`, timer: 1800, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo completar la inscripción.' });
    }
  };

  const abrirParticipantes = async (cap: Capacitacion) => {
    setPartModalCap(cap);
    try {
      const list = await capacitacionesService.getParticipantes(cap.id);
      setParticipantes(list);
    } catch {
      setParticipantes([]);
    }
  };

  const cambiarAsistenciaPart = async (usuarioId: string, estado: string) => {
    if (!partModalCap) return;
    await capacitacionesService.actualizarAsistencia(partModalCap.id, usuarioId, estado);
    const list = await capacitacionesService.getParticipantes(partModalCap.id);
    setParticipantes(list);
  };

  if (isLoading) return <Loading text="Cargando capacitaciones..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Capacitaciones</h1>
          <p className={`mt-1 ${tc.textMuted}`}>Programas de formación y desarrollo interno</p>
        </div>
        {canManage && (
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={abrirNuevo}>
            Nueva Capacitación
          </Button>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className={`${tc.cardShadow} p-6`}>
        <div className="mb-5">
          <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Buscar capacitaciones..." />
        </div>

        {filtered.length === 0 ? (
          <div className={`text-center py-16 ${tc.textMuted}`}>
            <p className="text-sm">No se encontraron capacitaciones</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((cap, index) => (
              <motion.div key={cap.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }} whileHover={{ y: -4 }}
                className={`${tc.card} p-6 hover:shadow-lg dark:hover:shadow-codaini transition-all duration-300 flex flex-col justify-between`}>
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <h3 className={`font-bold text-base ${tc.textPrimary} flex-1 mr-3`}>{cap.nombre}</h3>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={estadoBadge(cap.estado)} dot>{cap.estado}</Badge>
                      {canManage && (
                        <>
                          <button onClick={() => abrirEditar(cap)} title="Editar" className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-500/10">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => void handleDelete(cap)} title="Eliminar" className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <p className={`text-sm ${tc.textMuted} mb-4`}>{cap.descripcion}</p>

                  <div className={`space-y-2 text-sm ${tc.textMuted}`}>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 flex-shrink-0 text-light-accent dark:text-codaini-cyan" />
                      <span>Instructor: <span className={tc.textPrimary}>{cap.instructor}</span></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 flex-shrink-0 text-light-accent dark:text-codaini-cyan" />
                      <span>{new Date(cap.fecha).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 flex-shrink-0 text-light-accent dark:text-codaini-cyan" />
                      <span>{cap.hora} — {cap.duracion}</span>
                    </div>
                    <div className="flex items-center gap-4 pt-1">
                      <span>Participantes: <strong className={tc.textPrimary}>{cap.numeroParticipantes}</strong></span>
                      <span>Lugar: <strong className={tc.textPrimary}>{cap.ubicacion}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-light-border dark:border-codaini-border">
                  <button onClick={() => void abrirParticipantes(cap)} className="text-xs font-semibold text-light-accent dark:text-codaini-cyan hover:underline">
                    Ver participantes
                  </button>
                  {canEnroll && (
                    <Button size="sm" variant="secondary" icon={<UserCheck className="w-3.5 h-3.5" />} onClick={() => void handleInscribirme(cap)}>
                      Inscribirme
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      <Modal isOpen={modalOpen} onClose={() => { setModalOpen(false); setEditando(null); }} title={editando ? 'Editar Capacitación' : 'Nueva Capacitación'} size="lg">
        <div className="space-y-4">
          <div>
            <label className={tc.inputLabel}>Tema / Nombre *</label>
            <input type="text" name="nombre" value={form.nombre} onChange={handleChange} className={tc.input} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Instructor *</label>
              <input type="text" name="instructor" value={form.instructor} onChange={handleChange} className={tc.input} />
            </div>
            <div>
              <label className={tc.inputLabel}>Estado</label>
              <select name="estado" value={form.estado} onChange={handleChange} className={tc.input}>
                <option value="Programada">Programada</option>
                <option value="En curso">En curso</option>
                <option value="Completada">Completada</option>
                <option value="Cancelada">Cancelada</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Fecha *</label>
              <input type="date" name="fecha" value={form.fecha} onChange={handleChange} className={tc.input} />
            </div>
            <div>
              <label className={tc.inputLabel}>Hora *</label>
              <input type="time" name="hora" value={form.hora} onChange={handleChange} className={tc.input} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => { setModalOpen(false); setEditando(null); }}>Cancelar</Button>
            <Button variant="primary" onClick={handleGuardar}>Guardar</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={Boolean(partModalCap)} onClose={() => setPartModalCap(null)} title={`Participantes: ${partModalCap?.nombre || ''}`} size="lg">
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {participantes.length === 0 ? (
            <p className={`text-sm text-center py-6 ${tc.textMuted}`}>Sin participantes inscritos aún.</p>
          ) : (
            participantes.map((p) => (
              <div key={p.id} className={`p-3 rounded-lg border ${tc.border} flex items-center justify-between gap-2 text-sm`}>
                <div>
                  <p className={`font-semibold ${tc.textPrimary}`}>{p.nombre}</p>
                  <p className={`text-xs ${tc.textMuted}`}>{p.email}</p>
                </div>
                {canManage ? (
                  <select
                    value={p.asistenciaEstado}
                    onChange={(e) => void cambiarAsistenciaPart(p.usuarioId, e.target.value)}
                    className={`${tc.input} !py-1 text-xs w-auto`}
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Asistió">Asistió</option>
                    <option value="Ausente">Ausente</option>
                    <option value="Justificado">Justificado</option>
                  </select>
                ) : (
                  <Badge variant="info">{p.asistenciaEstado}</Badge>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Capacitaciones;
