import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, LayoutGrid, List, BarChart2, Filter, Search,
  GitBranch, ExternalLink, ChevronDown, Layers, X,
  Bug, Star, CheckCircle2, Zap, Flag, Tag, Hash,
  RefreshCw, Eye, Shield
} from 'lucide-react';
import {
  Tarea, FaseTarea, Prioridad, TipoTarea, EstadoTarea,
  Proyecto, Trabajador, Sprint
} from '../types';
import { tareasService, proyectosService, trabajadoresService, sprintsService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { tc } from '../utils/themeClasses';
import { getSwalConfig } from '../utils/swalTheme';
import Swal from 'sweetalert2';
import Button from '../components/ui/Button';
import Loading from '../components/ui/Loading';
import Modal from '../components/ui/Modal';
import { FASES } from '../components/scrum/KanbanBoard';
import KanbanBoard from '../components/scrum/KanbanBoard';
import ListView from '../components/scrum/ListView';
import TaskDetailModal from '../components/scrum/TaskDetailModal';
import SprintHeader from '../components/scrum/SprintHeader';

type Vista = 'kanban' | 'lista' | 'metricas';

const FALLBACK_SPRINT: Sprint = {
  id: '', nombre: 'Sprint Activo', objetivo: 'Seguimiento general de tareas',
  proyectoId: '', proyecto: 'General', estado: 'Activo',
  fechaInicio: '2026-11-01', fechaFin: '2026-12-31',
};

const TIPOS: TipoTarea[] = ['Historia', 'Bug', 'Tarea', 'Épica', 'Subtarea'];
const PRIORIDADES: Prioridad[] = ['Alta', 'Media', 'Baja'];

const tipoIcon: Record<TipoTarea, React.ReactNode> = {
  Historia: <Star className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />,
  Bug:      <Bug className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />,
  Tarea:    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />,
  Épica:    <Zap className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />,
  Subtarea: <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />,
};

interface TareaFormData {
  titulo: string;
  descripcion: string;
  proyectoId: string;
  proyecto: string;
  responsableId: string;
  responsable: string;
  prioridad: Prioridad;
  fechaLimite: string;
  fase: FaseTarea;
  tipo: TipoTarea;
  sprintId: string;
  sprint: string;
  repositorio: string;
  feature: string;
  storyPoints: string;
  etiquetas: string;
  visibleCliente: boolean;
}

const defaultForm: TareaFormData = {
  titulo: '', descripcion: '', proyectoId: '', proyecto: '',
  responsableId: '', responsable: '', prioridad: 'Media',
  fechaLimite: '', fase: 'Por hacer', tipo: 'Tarea',
  sprintId: '', sprint: '',
  repositorio: '', feature: '', storyPoints: '', etiquetas: '',
  visibleCliente: false,
};

const sprintEstadoColor: Record<Sprint['estado'], string> = {
  Planificado: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700/40',
  Activo:      'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-700/40',
  Completado:  'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-600/40',
};

const Tareas: React.FC = () => {
  const { isDark } = useTheme();
  const { user, can, canAny } = useAuth();
  const isCliente = user?.rolCodigo === 'cliente' || user?.rol === 'Cliente';
  const canCreate = can('tareas.crear');
  const canEditAll = can('tareas.editar_todas');
  const canEditOwn = can('tareas.editar_propias');
  const canEditAny = canAny(['tareas.editar_todas', 'tareas.editar_propias']);
  const canDelete = can('tareas.eliminar');
  const canManageSprints = can('sprints.gestionar');

  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [proyectosList, setProyectosList] = useState<Proyecto[]>([]);
  const [trabajadoresList, setTrabajadoresList] = useState<Trabajador[]>([]);
  const [sprintsList, setSprintsList] = useState<Sprint[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [vista, setVista] = useState<Vista>('kanban');
  const [sprintActivo, setSprintActivo] = useState<Sprint>(FALLBACK_SPRINT);
  const [sprintSelectorOpen, setSprintSelectorOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [filtroProyecto, setFiltroProyecto] = useState('');
  const [filtroPrioridad, setFiltroPrioridad] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroMisPanel, setFiltroMisTareas] = useState(false);
  const [filtrosOpen, setFiltrosOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<TareaFormData>(defaultForm);
  const [editando, setEditando] = useState<Tarea | null>(null);
  const [tareaDetalle, setTareaDetalle] = useState<Tarea | null>(null);
  const [detalleOpen, setDetalleOpen] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [tareasRes, proyRes, trabRes, sprintRes] = await Promise.allSettled([
        tareasService.getAll(),
        proyectosService.getAll(),
        isCliente ? Promise.resolve([]) : trabajadoresService.getAll(),
        sprintsService.getAll(),
      ]);
      if (tareasRes.status === 'fulfilled') setTareas(tareasRes.value);
      if (proyRes.status === 'fulfilled') setProyectosList(proyRes.value);
      if (trabRes.status === 'fulfilled') setTrabajadoresList(trabRes.value);
      if (sprintRes.status === 'fulfilled' && sprintRes.value.length > 0) {
        setSprintsList(sprintRes.value);
        const activo = sprintRes.value.find((s) => s.estado === 'Activo') || sprintRes.value[0];
        setSprintActivo(activo);
      }
    } finally {
      setIsLoading(false);
    }
  }, [isCliente]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const tareasFiltradas = useMemo(() => {
    return tareas.filter((t) => {
      const matchSearch = !searchTerm ||
        t.titulo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.descripcion?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.feature?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchProyecto = !filtroProyecto || t.proyectoId === filtroProyecto;
      const matchPrioridad = !filtroPrioridad || t.prioridad === filtroPrioridad;
      const matchTipo = !filtroTipo || t.tipo === filtroTipo;
      const matchMias = !filtroMisPanel || t.responsableId === user?.id;
      return matchSearch && matchProyecto && matchPrioridad && matchTipo && matchMias;
    });
  }, [tareas, searchTerm, filtroProyecto, filtroPrioridad, filtroTipo, filtroMisPanel, user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'proyectoId') {
      const sel = proyectosList.find((p) => p.id === value);
      setForm((prev) => ({ ...prev, proyectoId: value, proyecto: sel?.nombre ?? '' }));
    } else if (name === 'responsableId') {
      const sel = trabajadoresList.find((t) => t.id === value);
      setForm((prev) => ({ ...prev, responsableId: value, responsable: sel ? `${sel.nombre} ${sel.apellidos ?? ''}`.trim() : '' }));
    } else if (name === 'sprintId') {
      const sp = sprintsList.find((s) => s.id === value);
      setForm((prev) => ({ ...prev, sprintId: value, sprint: sp?.nombre ?? '' }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const abrirModalNueva = () => {
    setEditando(null);
    setForm({ ...defaultForm, sprintId: sprintActivo.id, sprint: sprintActivo.nombre });
    setModalOpen(true);
  };

  const abrirModalEditar = (t: Tarea) => {
    setEditando(t);
    setForm({
      titulo: t.titulo, descripcion: t.descripcion,
      proyectoId: t.proyectoId ?? '', proyecto: t.proyecto ?? '',
      responsableId: t.responsableId ?? '', responsable: t.responsable ?? '',
      prioridad: t.prioridad, fechaLimite: t.fechaLimite,
      fase: t.fase ?? 'Por hacer', tipo: t.tipo ?? 'Tarea',
      sprintId: t.sprintId ?? sprintActivo.id ?? '', sprint: t.sprint ?? sprintActivo.nombre ?? '',
      repositorio: t.repositorio ?? '', feature: t.feature ?? '',
      storyPoints: t.storyPoints !== undefined ? String(t.storyPoints) : '',
      etiquetas: (t.etiquetas ?? []).join(', '),
      visibleCliente: Boolean(t.visibleCliente),
    });
    setDetalleOpen(false);
    setModalOpen(true);
  };

  const handleGuardar = async () => {
    if (!form.titulo.trim()) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Título requerido' });
      return;
    }

    const sp = sprintsList.find((s) => s.id === form.sprintId);
    const payload: Partial<Tarea> = {
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim(),
      proyectoId: form.proyectoId || proyectosList[0]?.id || undefined,
      proyecto: form.proyecto || proyectosList[0]?.nombre || 'General',
      responsableId: form.responsableId || undefined,
      responsable: form.responsable || undefined,
      prioridad: form.prioridad,
      estado: (form.fase === 'Hecho' ? 'Completada' : form.fase === 'En progreso' || form.fase === 'En revisión' ? 'En progreso' : 'Pendiente') as EstadoTarea,
      fechaLimite: form.fechaLimite || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      fase: form.fase,
      tipo: form.tipo,
      sprintId: form.sprintId || undefined,
      sprint: sp?.nombre ?? form.sprint,
      repositorio: form.repositorio.trim(),
      feature: form.feature.trim(),
      storyPoints: form.storyPoints ? parseInt(form.storyPoints, 10) : undefined,
      etiquetas: form.etiquetas ? form.etiquetas.split(',').map((t) => t.trim()).filter(Boolean) : [],
      visibleCliente: form.visibleCliente,
    };

    try {
      if (editando) {
        const actualizada = await tareasService.update(editando.id, payload);
        setTareas((prev) => prev.map((t) => (t.id === editando.id ? actualizada : t)));
        Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: '¡Actualizada!', timer: 1600, showConfirmButton: false });
      } else {
        const nueva = await tareasService.create(payload);
        setTareas((prev) => [nueva, ...prev]);
        Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: '¡Creada!', timer: 1600, showConfirmButton: false });
      }
      setModalOpen(false);
      setForm(defaultForm);
      setEditando(null);
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo guardar la tarea en el servidor.' });
    }
  };

  const handleEliminar = async (id: string) => {
    const result = await Swal.fire({
      ...getSwalConfig(isDark),
      icon: 'warning', title: '¿Eliminar tarea?',
      text: 'Esta acción no se puede deshacer.',
      showCancelButton: true, confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar', confirmButtonColor: '#EF4444',
    });
    if (!result.isConfirmed) return;
    try {
      await tareasService.delete(id);
      setTareas((prev) => prev.filter((t) => t.id !== id));
      setDetalleOpen(false);
      Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Eliminada', timer: 1500, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo eliminar.' });
    }
  };

  const handleMoverFase = async (id: string, fase: FaseTarea) => {
    if (!canEditAny) return;
    const estadoMap: Record<FaseTarea, EstadoTarea> = {
      Backlog: 'Pendiente', 'Por hacer': 'Pendiente',
      'En progreso': 'En progreso', 'En revisión': 'En progreso',
      Hecho: 'Completada',
    };
    const prevTareas = tareas;
    setTareas((prev) => prev.map((t) => (t.id === id ? { ...t, fase, estado: estadoMap[fase] } : t)));
    if (tareaDetalle?.id === id) {
      setTareaDetalle((prev) => (prev ? { ...prev, fase, estado: estadoMap[fase] } : prev));
    }
    try {
      await tareasService.update(id, { fase, estado: estadoMap[fase] });
    } catch {
      setTareas(prevTareas);
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Sin permiso', text: 'Solo puedes mover tus tareas asignadas.' });
    }
  };

  const handleNuevoSprint = () => {
    const today = new Date().toISOString().split('T')[0];
    const in14 = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];
    Swal.fire({
      ...getSwalConfig(isDark),
      title: 'Nuevo Sprint',
      html: `
        <input id="sp-nombre" class="swal2-input" placeholder="Nombre (ej. Sprint 5)">
        <input id="sp-obj" class="swal2-input" placeholder="Objetivo del sprint">
        <input id="sp-ini" class="swal2-input" type="date" value="${today}">
        <input id="sp-fin" class="swal2-input" type="date" value="${in14}">
      `,
      showCancelButton: true,
      confirmButtonText: 'Crear Sprint',
      preConfirm: () => {
        const nombre = (document.getElementById('sp-nombre') as HTMLInputElement).value.trim();
        const objetivo = (document.getElementById('sp-obj') as HTMLInputElement).value.trim();
        const fecha_inicio = (document.getElementById('sp-ini') as HTMLInputElement).value;
        const fecha_fin = (document.getElementById('sp-fin') as HTMLInputElement).value;
        if (!nombre) {
          Swal.showValidationMessage('Nombre obligatorio');
          return null;
        }
        return { nombre, objetivo, fecha_inicio, fecha_fin, estado: 'Activo' };
      },
    }).then(async (res) => {
      if (res.isConfirmed && res.value) {
        const created = await sprintsService.create(res.value);
        setSprintsList((prev) => [...prev, created]);
        setSprintActivo(created);
      }
    });
  };

  const handleCardClick = (t: Tarea) => {
    setTareaDetalle(t);
    setDetalleOpen(true);
  };

  const limpiarFiltros = () => {
    setSearchTerm('');
    setFiltroProyecto('');
    setFiltroPrioridad('');
    setFiltroTipo('');
    setFiltroMisTareas(false);
  };

  const hayFiltros = searchTerm || filtroProyecto || filtroPrioridad || filtroTipo || filtroMisPanel;

  const metricasPorFase = FASES.map((f) => ({
    ...f,
    count: tareasFiltradas.filter((t) => (t.fase || 'Por hacer') === f.id).length,
  }));

  if (isLoading) return <Loading />;

  return (
    <div className="space-y-4">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className={`${tc.cardShadow} px-5 py-4`}>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div>
              <h1 className={`text-xl font-bold ${tc.textHeading}`}>
                {isCliente ? 'Avances y Entregas Autorizadas' : 'Tablero SCRUM'}
              </h1>
              <p className={`text-xs ${tc.textMuted}`}>
                {isCliente ? 'Seguimiento en tiempo real de entregables aprobados' : 'Persistente en base de datos'}
              </p>
            </div>

            {sprintsList.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setSprintSelectorOpen(!sprintSelectorOpen)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${tc.border} ${tc.surface2} hover:border-purple-500/50 transition-all text-sm`}
                >
                  <Layers className="w-4 h-4 text-purple-400" />
                  <span className={`font-semibold ${tc.textPrimary}`}>{sprintActivo.nombre}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border ${sprintEstadoColor[sprintActivo.estado]}`}>
                    {sprintActivo.estado}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 ${tc.textMuted} transition-transform ${sprintSelectorOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {sprintSelectorOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      className={`absolute left-0 top-full mt-2 w-72 z-30 ${tc.dropdown} p-2`}
                    >
                      <div className="flex items-center justify-between px-2 pb-2">
                        <p className={`text-[10px] font-semibold uppercase tracking-wider ${tc.textMuted}`}>Sprints</p>
                        {canManageSprints && (
                          <button onClick={() => { setSprintSelectorOpen(false); handleNuevoSprint(); }} className="text-[11px] font-semibold text-light-accent dark:text-codaini-cyan hover:underline">
                            + Nuevo Sprint
                          </button>
                        )}
                      </div>
                      {sprintsList.map((sp) => (
                        <button
                          key={sp.id}
                          onClick={() => { setSprintActivo(sp); setSprintSelectorOpen(false); }}
                          className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors mb-1 ${sp.id === sprintActivo.id ? 'bg-purple-900/40 border border-purple-700/40' : tc.hoverSurface}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`font-semibold ${tc.textPrimary}`}>{sp.nombre}</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${sprintEstadoColor[sp.estado]}`}>{sp.estado}</span>
                          </div>
                          <p className={`text-[11px] ${tc.textMuted} mt-0.5`}>{sp.objetivo}</p>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className={`flex items-center gap-1 p-1 rounded-xl border ${tc.border} ${tc.surface2}`}>
              {([
                { id: 'kanban' as Vista, icon: <LayoutGrid className="w-4 h-4" />, label: 'Kanban' },
                { id: 'lista' as Vista, icon: <List className="w-4 h-4" />, label: 'Lista' },
                { id: 'metricas' as Vista, icon: <BarChart2 className="w-4 h-4" />, label: 'Métricas' },
              ] as const).map((v) => (
                <button
                  key={v.id}
                  onClick={() => setVista(v.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    vista === v.id
                      ? 'bg-light-accent dark:bg-codaini-cyan text-white dark:text-codaini-navy shadow-sm'
                      : `${tc.textMuted} ${tc.hoverSurface}`
                  }`}
                >
                  {v.icon}
                  <span className="hidden sm:block">{v.label}</span>
                </button>
              ))}
            </div>

            {canCreate && (
              <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={abrirModalNueva}>
                Nueva tarea
              </Button>
            )}
          </div>
        </div>
      </motion.div>

      <SprintHeader
        sprintNombre={sprintActivo.nombre}
        sprintObjetivo={sprintActivo.objetivo}
        fechaInicio={sprintActivo.fechaInicio}
        fechaFin={sprintActivo.fechaFin}
        tareas={tareasFiltradas}
      />

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`${tc.cardShadow} px-5 py-3`}>
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${tc.textMuted}`} />
            <input
              type="text"
              placeholder="Buscar tareas, features..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`${tc.input} pl-9 py-2 text-sm`}
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!isCliente && (
              <button
                onClick={() => setFiltroMisTareas(!filtroMisPanel)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                  filtroMisPanel
                    ? 'bg-light-accent/20 dark:bg-codaini-cyan/20 border-light-accent/40 dark:border-codaini-cyan/40 text-light-accent dark:text-codaini-cyan'
                    : `${tc.border} ${tc.surface2} ${tc.textMuted}`
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Mis tareas
              </button>
            )}
            <button
              onClick={() => setFiltrosOpen(!filtrosOpen)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                (filtroProyecto || filtroPrioridad || filtroTipo)
                  ? 'bg-light-accent/20 dark:bg-codaini-cyan/20 border-light-accent/40 dark:border-codaini-cyan/40 text-light-accent dark:text-codaini-cyan'
                  : `${tc.border} ${tc.surface2} ${tc.textMuted}`
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filtros
            </button>
            {hayFiltros && (
              <button onClick={limpiarFiltros} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-red-700/40 bg-red-900/20 text-red-400">
                <X className="w-3.5 h-3.5" /> Limpiar
              </button>
            )}
            <span className={`text-xs ${tc.textMuted} ml-1`}>
              {tareasFiltradas.length} tarea{tareasFiltradas.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <AnimatePresence>
          {filtrosOpen && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className={`grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 pt-3 border-t ${tc.border}`}>
                <div>
                  <label className={`${tc.inputLabel} flex items-center gap-1`}><Hash className="w-3 h-3" /> Proyecto</label>
                  <select value={filtroProyecto} onChange={(e) => setFiltroProyecto(e.target.value)} className={`${tc.input} text-sm`}>
                    <option value="">Todos los proyectos</option>
                    {proyectosList.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className={`${tc.inputLabel} flex items-center gap-1`}><Flag className="w-3 h-3" /> Prioridad</label>
                  <select value={filtroPrioridad} onChange={(e) => setFiltroPrioridad(e.target.value)} className={`${tc.input} text-sm`}>
                    <option value="">Todas</option>
                    {PRIORIDADES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className={`${tc.inputLabel} flex items-center gap-1`}><Tag className="w-3 h-3" /> Tipo</label>
                  <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} className={`${tc.input} text-sm`}>
                    <option value="">Todos</option>
                    {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence mode="wait">
        {vista === 'kanban' && (
          <motion.div key="kanban" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <KanbanBoard tareas={tareasFiltradas} onCardClick={handleCardClick} onMover={handleMoverFase} />
          </motion.div>
        )}
        {vista === 'lista' && (
          <motion.div key="lista" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ListView tareas={tareasFiltradas} onCardClick={handleCardClick} onMover={handleMoverFase} />
          </motion.div>
        )}
        {vista === 'metricas' && (
          <motion.div key="metricas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="bg-white dark:bg-codaini-navy-light border border-slate-200 dark:border-codaini-border rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-800 dark:text-codaini-highlight mb-4">Distribución por fase</h3>
              <div className="space-y-3">
                {metricasPorFase.map(({ id, label, color, bg, count }) => {
                  const pct = tareasFiltradas.length > 0 ? Math.round((count / tareasFiltradas.length) * 100) : 0;
                  return (
                    <div key={id}>
                      <div className="flex justify-between mb-1">
                        <span className={`text-xs font-semibold ${color}`}>{label}</span>
                        <span className="text-xs text-slate-500 dark:text-codaini-muted">{count} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden bg-slate-100 dark:bg-codaini-navy">
                        <div className={`h-full rounded-full ${bg.split(' ')[0]}`} style={{ width: `${pct}%`, background: 'currentColor' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="bg-white dark:bg-codaini-navy-light border border-slate-200 dark:border-codaini-border rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-800 dark:text-codaini-highlight mb-4">Distribución por tipo</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {TIPOS.map((tipo) => (
                  <div key={tipo} className="flex flex-col items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-codaini-border bg-slate-50 dark:bg-codaini-navy-lighter">
                    {tipoIcon[tipo]}
                    <span className="text-xl font-bold text-slate-800 dark:text-codaini-text">{tareasFiltradas.filter((t) => t.tipo === tipo).length}</span>
                    <span className="text-[10px] text-slate-500 dark:text-codaini-muted">{tipo}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditando(null); }}
        title={editando ? 'Editar tarea' : 'Nueva tarea'}
        subtitle={editando ? `Editando: ${editando.titulo}` : 'Agregar al tablero SCRUM'}
        size="lg"
      >
        <div className="space-y-4">
          {(canEditAll || !editando) && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={tc.inputLabel}>Tipo</label>
                  <select name="tipo" value={form.tipo} onChange={handleChange} className={tc.input}>
                    {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={tc.inputLabel}>Prioridad *</label>
                  <select name="prioridad" value={form.prioridad} onChange={handleChange} className={tc.input}>
                    {PRIORIDADES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={tc.inputLabel}>Título *</label>
                <input type="text" name="titulo" value={form.titulo} onChange={handleChange} className={tc.input} />
              </div>
            </>
          )}

          <div>
            <label className={tc.inputLabel}>Descripción / Avance</label>
            <textarea name="descripcion" value={form.descripcion} onChange={handleChange} className={`${tc.input} min-h-[80px] resize-y`} />
          </div>

          <div className="rounded-xl border border-light-accent/30 dark:border-codaini-cyan/30 bg-light-accent/5 dark:bg-codaini-cyan/5 p-4 space-y-3">
            <h4 className="text-xs font-bold text-light-accent dark:text-codaini-cyan uppercase tracking-wider flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" /> Desarrollo Técnico
            </h4>
            <div>
              <label className={`${tc.inputLabel} flex items-center gap-1`}><ExternalLink className="w-3 h-3" /> URL del repositorio</label>
              <input type="url" name="repositorio" value={form.repositorio} onChange={handleChange} className={tc.input} placeholder="https://github.com/org/repo" />
            </div>
            <div>
              <label className={`${tc.inputLabel} flex items-center gap-1`}><GitBranch className="w-3 h-3" /> Feature / Rama</label>
              <input type="text" name="feature" value={form.feature} onChange={handleChange} className={tc.input} placeholder="feature/login-jwt" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {sprintsList.length > 0 && (canEditAll || !editando) && (
              <div>
                <label className={tc.inputLabel}>Sprint</label>
                <select name="sprintId" value={form.sprintId} onChange={handleChange} className={tc.input}>
                  <option value="">-- Sin sprint --</option>
                  {sprintsList.map((sp) => <option key={sp.id} value={sp.id}>{sp.nombre} ({sp.estado})</option>)}
                </select>
              </div>
            )}
            <div>
              <label className={tc.inputLabel}>Fase Kanban</label>
              <select name="fase" value={form.fase} onChange={handleChange} className={tc.input}>
                {FASES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
          </div>

          {(canEditAll || !editando) && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={tc.inputLabel}>Proyecto</label>
                  <select name="proyectoId" value={form.proyectoId} onChange={handleChange} className={tc.input}>
                    <option value="">— Seleccionar —</option>
                    {proyectosList.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className={tc.inputLabel}>Responsable</label>
                  <select name="responsableId" value={form.responsableId} onChange={handleChange} className={tc.input}>
                    <option value="">— Sin asignar —</option>
                    {trabajadoresList.map((t) => (
                      <option key={t.id} value={t.id}>{t.nombre} {t.apellidos || ''} ({t.cargo || t.rolNombre || 'Dev'})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={tc.inputLabel}>Fecha límite</label>
                  <input type="date" name="fechaLimite" value={form.fechaLimite} onChange={handleChange} className={tc.input} />
                </div>
                <div>
                  <label className={tc.inputLabel}>Story Points</label>
                  <input type="number" name="storyPoints" value={form.storyPoints} onChange={handleChange} className={tc.input} min="0" max="100" />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.visibleCliente}
                  onChange={(e) => setForm((prev) => ({ ...prev, visibleCliente: e.target.checked }))}
                />
                <Shield className="w-4 h-4 text-emerald-500" />
                <span className={tc.textPrimary}>Visible para el Cliente (entrega autorizada)</span>
              </label>
            </>
          )}

          <div>
            <label className={tc.inputLabel}>Etiquetas (separadas por coma)</label>
            <input type="text" name="etiquetas" value={form.etiquetas} onChange={handleChange} className={tc.input} placeholder="backend, auth, api..." />
          </div>

          <div className={`flex justify-end gap-3 pt-2 border-t ${tc.border}`}>
            <Button variant="secondary" onClick={() => { setModalOpen(false); setEditando(null); }}>Cancelar</Button>
            <Button variant="primary" icon={editando ? <RefreshCw className="w-4 h-4" /> : <Plus className="w-4 h-4" />} onClick={handleGuardar}>
              {editando ? 'Actualizar' : 'Crear tarea'}
            </Button>
          </div>
        </div>
      </Modal>

      <TaskDetailModal
        tarea={tareaDetalle}
        isOpen={detalleOpen}
        onClose={() => setDetalleOpen(false)}
        onMover={handleMoverFase}
        onEditar={abrirModalEditar}
        onEliminar={handleEliminar}
        canEdit={canEditAll || (canEditOwn && tareaDetalle?.responsableId === user?.id)}
        canDelete={canDelete}
      />
    </div>
  );
};

export default Tareas;
