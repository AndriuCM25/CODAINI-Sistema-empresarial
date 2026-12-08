import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Plus, Eye, Users, TrendingUp, CheckCircle2, Clock, Edit, Trash2 } from 'lucide-react';
import { Proyecto, EstadoProyecto, Cliente, Trabajador } from '../types';
import { proyectosService, clientesService, trabajadoresService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import SearchBar from '../components/ui/SearchBar';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';
import { tc } from '../utils/themeClasses';
import { getSwalConfig, getSwalDeleteConfig } from '../utils/swalTheme';
import { useTheme } from '../context/ThemeContext';
import Swal from 'sweetalert2';

interface ProyectoForm {
  nombre: string;
  descripcion: string;
  clienteId: string;
  cliente: string;
  responsableId: string;
  responsable: string;
  fechaLimite: string;
  presupuesto: string;
  estado: EstadoProyecto;
  progreso: string;
  miembrosIds: string[];
}

const getEstadoBadge = (estado: EstadoProyecto): 'success' | 'info' | 'danger' | 'warning' => {
  switch (estado) {
    case 'Completado':  return 'success';
    case 'En progreso':
    case 'En Progreso': return 'info';
    case 'Cancelado':   return 'danger';
    default:            return 'warning';
  }
};

const defaultForm: ProyectoForm = {
  nombre: '',
  descripcion: '',
  clienteId: '',
  cliente: '',
  responsableId: '',
  responsable: '',
  fechaLimite: '',
  presupuesto: '',
  estado: 'Pendiente',
  progreso: '0',
  miembrosIds: [],
};

const Proyectos: React.FC = () => {
  const { isDark } = useTheme();
  const { user, can } = useAuth();
  const canCreate = can('proyectos.crear');
  const canEdit = can('proyectos.editar');
  const canDelete = can('proyectos.eliminar');
  const canSeeBudget = can('proyectos.ver_presupuesto');
  const canSeeAll = can('proyectos.ver_todos');

  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [clientesList, setClientesList] = useState<Cliente[]>([]);
  const [trabajadoresList, setTrabajadoresList] = useState<Trabajador[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [soloMisProyectos, setSoloMisProyectos] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<Proyecto | null>(null);
  const [form, setForm] = useState<ProyectoForm>(defaultForm);

  const fetchData = useCallback(async () => {
    try {
      const [proyectosData, clientesData, trabajadoresData] = await Promise.allSettled([
        proyectosService.getAll(),
        clientesService.getAll(),
        trabajadoresService.getAll(),
      ]);

      if (proyectosData.status === 'fulfilled') setProyectos(proyectosData.value);
      if (clientesData.status === 'fulfilled') setClientesList(clientesData.value);
      if (trabajadoresData.status === 'fulfilled') setTrabajadoresList(trabajadoresData.value);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const filtered = useMemo(() => {
    return proyectos.filter((p) => {
      const matchSearch =
        p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.cliente.toLowerCase().includes(searchTerm.toLowerCase());
      const matchMios =
        !soloMisProyectos ||
        p.responsableId === user?.id ||
        (p.miembrosIds || []).includes(user?.id || '');
      const matchEstado = !filtroEstado || p.estado === filtroEstado;
      return matchSearch && matchMios && matchEstado;
    });
  }, [proyectos, searchTerm, soloMisProyectos, filtroEstado, user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'clienteId') {
      const selected = clientesList.find((c) => c.id === value);
      setForm((prev) => ({ ...prev, clienteId: value, cliente: selected ? selected.empresa : prev.cliente }));
    } else if (name === 'responsableId') {
      const selected = trabajadoresList.find((t) => t.id === value);
      setForm((prev) => ({ ...prev, responsableId: value, responsable: selected ? `${selected.nombre} ${selected.apellidos || ''}`.trim() : prev.responsable }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const toggleMiembro = (uid: string) => {
    setForm((prev) => ({
      ...prev,
      miembrosIds: prev.miembrosIds.includes(uid)
        ? prev.miembrosIds.filter((id) => id !== uid)
        : [...prev.miembrosIds, uid],
    }));
  };

  const abrirNuevo = () => {
    setEditando(null);
    setForm(defaultForm);
    setModalOpen(true);
  };

  const abrirEditar = (p: Proyecto) => {
    setEditando(p);
    setForm({
      nombre: p.nombre,
      descripcion: p.descripcion,
      clienteId: p.clienteId,
      cliente: p.cliente,
      responsableId: p.responsableId,
      responsable: p.responsable,
      fechaLimite: p.fechaLimite,
      presupuesto: p.presupuesto !== undefined ? String(p.presupuesto) : '',
      estado: p.estado,
      progreso: String(p.progreso),
      miembrosIds: p.miembrosIds || [],
    });
    setModalOpen(true);
  };

  const handleGuardar = async () => {
    if (!form.nombre.trim() || !form.descripcion.trim()) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Campos incompletos', text: 'Completa al menos el nombre y descripción.' });
      return;
    }
    try {
      const payload: Partial<Proyecto> = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        clienteId: form.clienteId || undefined,
        cliente: form.cliente || (clientesList[0]?.empresa || 'Cliente General'),
        responsableId: form.responsableId || undefined,
        responsable: form.responsable || (trabajadoresList[0]?.nombre || 'Sin asignar'),
        estado: form.estado,
        progreso: Number(form.progreso) || 0,
        fechaInicio: editando?.fechaInicio || new Date().toISOString().split('T')[0],
        fechaLimite: form.fechaLimite || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        ...(canSeeBudget && form.presupuesto ? { presupuesto: Number(form.presupuesto) } : {}),
        miembrosIds: form.miembrosIds,
      };

      if (editando) {
        const actualizado = await proyectosService.update(editando.id, payload);
        setProyectos((prev) => prev.map((p) => (p.id === editando.id ? actualizado : p)));
        Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Proyecto actualizado', timer: 1800, showConfirmButton: false });
      } else {
        const nuevo = await proyectosService.create(payload);
        setProyectos((prev) => [nuevo, ...prev]);
        Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Proyecto creado', timer: 1800, showConfirmButton: false });
      }
      setModalOpen(false);
      setEditando(null);
      setForm(defaultForm);
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo guardar el proyecto.' });
    }
  };

  const handleEliminar = (p: Proyecto) => {
    Swal.fire({
      ...getSwalDeleteConfig(isDark),
      title: '¿Eliminar proyecto?',
      text: `Se eliminará "${p.nombre}" y sus tareas asociadas.`,
    }).then(async (res) => {
      if (res.isConfirmed) {
        try {
          await proyectosService.delete(p.id);
          setProyectos((prev) => prev.filter((item) => item.id !== p.id));
          Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Eliminado', timer: 1500, showConfirmButton: false });
        } catch {
          Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo eliminar el proyecto.' });
        }
      }
    });
  };

  if (isLoading) return <Loading text="Cargando proyectos..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Proyectos</h1>
          <p className={`mt-1 ${tc.textMuted}`}>
            {canSeeAll ? 'Todos los proyectos de la empresa' : 'Tus proyectos asignados'}
          </p>
        </div>
        {canCreate && (
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={abrirNuevo}>
            Nuevo Proyecto
          </Button>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: filtered.length, icon: <TrendingUp className="w-4 h-4" />, color: 'text-light-accent dark:text-codaini-cyan', bg: 'border-light-accent/30 dark:border-codaini-cyan/30' },
          { label: 'En progreso', value: filtered.filter((p) => p.estado === 'En progreso' || p.estado === 'En Progreso').length, icon: <Clock className="w-4 h-4" />, color: 'text-blue-400', bg: 'border-blue-700/30' },
          { label: 'Completados', value: filtered.filter((p) => p.estado === 'Completado').length, icon: <CheckCircle2 className="w-4 h-4" />, color: 'text-emerald-400', bg: 'border-emerald-700/30' },
          { label: 'Equipo', value: trabajadoresList.length, icon: <Users className="w-4 h-4" />, color: 'text-purple-400', bg: 'border-purple-700/30' },
        ].map((m) => (
          <div key={m.label} className={`${tc.cardShadow} p-4 border ${m.bg}`}>
            <div className={`flex items-center gap-2 ${m.color} mb-1`}>
              {m.icon}
              <span className="text-xs font-semibold">{m.label}</span>
            </div>
            <p className={`text-2xl font-bold ${m.color}`}>{m.value}</p>
          </div>
        ))}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`${tc.cardShadow} p-4`}>
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
          <div className="flex-1 min-w-[200px]">
            <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Buscar proyectos..." />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {canSeeAll && (
              <button
                onClick={() => setSoloMisProyectos(!soloMisProyectos)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                  soloMisProyectos
                    ? 'bg-light-accent/20 dark:bg-codaini-cyan/20 border-light-accent/40 dark:border-codaini-cyan/40 text-light-accent dark:text-codaini-cyan'
                    : `${tc.border} ${tc.surface2} ${tc.textMuted}`
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Mis proyectos
              </button>
            )}
            <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className={`${tc.input} !py-2 text-xs w-auto`}>
              <option value="">Todos los estados</option>
              <option value="Pendiente">Pendiente</option>
              <option value="En progreso">En progreso</option>
              <option value="Completado">Completado</option>
              <option value="Cancelado">Cancelado</option>
            </select>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        {filtered.length === 0 ? (
          <div className={`${tc.cardShadow} p-16 text-center`}>
            <TrendingUp className={`w-10 h-10 ${tc.textMuted} mx-auto mb-3`} />
            <p className={`text-sm ${tc.textMuted}`}>No se encontraron proyectos</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((proyecto) => (
              <motion.div key={proyecto.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ y: -4 }}
                className={`${tc.card} p-6 hover:shadow-lg dark:hover:shadow-codaini transition-all duration-300 flex flex-col justify-between`}>
                <div>
                  <div className="flex items-start justify-between mb-3 gap-2">
                    <h3 className={`font-bold text-base ${tc.textPrimary} flex-1`}>{proyecto.nombre}</h3>
                    <Badge variant={getEstadoBadge(proyecto.estado)} dot>{proyecto.estado}</Badge>
                  </div>

                  <p className={`text-xs ${tc.textMuted} mb-3 line-clamp-2`}>{proyecto.descripcion}</p>

                  <div className={`space-y-1.5 mb-4 text-sm ${tc.textMuted}`}>
                    <p><span className={`font-medium ${tc.textPrimary}`}>Cliente:</span> {proyecto.cliente}</p>
                    <p><span className={`font-medium ${tc.textPrimary}`}>Líder:</span> {proyecto.responsable}</p>
                    <p><span className={`font-medium ${tc.textPrimary}`}>Fecha límite:</span> {new Date(proyecto.fechaLimite).toLocaleDateString()}</p>
                    {proyecto.miembros && proyecto.miembros.length > 0 && (
                      <p className="text-xs">
                        <span className={`font-medium ${tc.textPrimary}`}>Equipo:</span> {proyecto.miembros.map((m) => m.nombre).join(', ')}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-xs font-medium ${tc.textMuted}`}>Progreso</span>
                      <span className="text-xs font-bold text-light-accent dark:text-codaini-cyan">{proyecto.progreso}%</span>
                    </div>
                    <div className="w-full bg-light-surface-2 dark:bg-codaini-navy rounded-full h-1.5">
                      <div className="bg-light-accent dark:bg-codaini-cyan h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${proyecto.progreso}%` }} />
                    </div>
                  </div>

                  {canSeeBudget && proyecto.presupuesto !== undefined && (
                    <p className={`text-xs mt-3 ${tc.textMuted}`}>
                      Presupuesto: <strong className={tc.textPrimary}>S/. {proyecto.presupuesto.toLocaleString()}</strong>
                    </p>
                  )}
                </div>

                {(canEdit || canDelete) && (
                  <div className="flex justify-end gap-1.5 mt-4 pt-3 border-t border-light-border dark:border-codaini-border">
                    {canEdit && (
                      <button onClick={() => abrirEditar(proyecto)} className="p-1.5 rounded text-blue-500 hover:bg-blue-500/10" title="Editar proyecto">
                        <Edit className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => handleEliminar(proyecto)} className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10" title="Eliminar proyecto">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      <Modal isOpen={modalOpen} onClose={() => { setModalOpen(false); setEditando(null); }} title={editando ? 'Editar Proyecto' : 'Nuevo Proyecto'} size="lg">
        <div className="space-y-4">
          <div>
            <label className={tc.inputLabel}>Nombre *</label>
            <input type="text" name="nombre" value={form.nombre} onChange={handleChange} className={tc.input} placeholder="Nombre del proyecto" />
          </div>
          <div>
            <label className={tc.inputLabel}>Descripción *</label>
            <textarea name="descripcion" value={form.descripcion} onChange={handleChange} className={`${tc.input} min-h-[80px] resize-y`} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Cliente *</label>
              <select name="clienteId" value={form.clienteId} onChange={handleChange} className={tc.input}>
                <option value="">-- Seleccionar Cliente --</option>
                {clientesList.map((c) => (
                  <option key={c.id} value={c.id}>{c.empresa} ({c.ruc})</option>
                ))}
              </select>
            </div>
            <div>
              <label className={tc.inputLabel}>Responsable / Líder *</label>
              <select name="responsableId" value={form.responsableId} onChange={handleChange} className={tc.input}>
                <option value="">-- Seleccionar Responsable --</option>
                {trabajadoresList.map((t) => (
                  <option key={t.id} value={t.id}>{t.nombre} {t.apellidos || ''} ({t.cargo || t.rolNombre || 'Trabajador'})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={tc.inputLabel}>Estado</label>
              <select name="estado" value={form.estado} onChange={handleChange} className={tc.input}>
                <option value="Pendiente">Pendiente</option>
                <option value="En progreso">En progreso</option>
                <option value="Completado">Completado</option>
                <option value="Cancelado">Cancelado</option>
              </select>
            </div>
            <div>
              <label className={tc.inputLabel}>Progreso ({form.progreso}%)</label>
              <input type="range" min="0" max="100" name="progreso" value={form.progreso} onChange={handleChange} className="w-full mt-2 accent-teal-500" />
            </div>
            <div>
              <label className={tc.inputLabel}>Fecha Límite</label>
              <input type="date" name="fechaLimite" value={form.fechaLimite} onChange={handleChange} className={tc.input} />
            </div>
          </div>

          {canSeeBudget && (
            <div>
              <label className={tc.inputLabel}>Presupuesto (S/.)</label>
              <input type="number" name="presupuesto" value={form.presupuesto} onChange={handleChange} className={tc.input} placeholder="Ej. 15000" />
            </div>
          )}

          {trabajadoresList.length > 0 && (
            <div>
              <label className={tc.inputLabel}>Equipo asignado (desarrolladores)</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-2 rounded-lg border border-light-border dark:border-codaini-border">
                {trabajadoresList.map((t) => {
                  const checked = form.miembrosIds.includes(t.id);
                  return (
                    <label key={t.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input type="checkbox" checked={checked} onChange={() => toggleMiembro(t.id)} />
                      <span className={tc.textPrimary}>{t.nombre} {t.apellidos || ''}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-light-border dark:border-codaini-border">
            <Button variant="secondary" onClick={() => { setModalOpen(false); setEditando(null); }}>Cancelar</Button>
            <Button variant="primary" onClick={handleGuardar}>{editando ? 'Guardar Cambios' : 'Crear Proyecto'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Proyectos;
