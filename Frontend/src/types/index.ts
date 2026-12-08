// Roles base (compatibilidad) y 7 perfiles RBAC
export type RolType = 'Administrador' | 'Trabajador' | 'Cliente';

export type RolCodigo =
  | 'gerente_general'
  | 'jefe_desarrollo'
  | 'desarrollador'
  | 'rrhh'
  | 'marketing_ventas'
  | 'contabilidad_finanzas'
  | 'cliente';

export interface RolInfo {
  id: number;
  codigo: RolCodigo | string;
  nombre: string;
  tipo: 'admin' | 'trabajador' | 'cliente';
  descripcion?: string;
}

export type EstadoProyecto = 'Pendiente' | 'En progreso' | 'En Progreso' | 'Completado' | 'Cancelado';
export type EstadoTarea = 'Pendiente' | 'En progreso' | 'Completada';
export type Prioridad = 'Alta' | 'Media' | 'Baja';
export type EstadoAsistencia = 'Presente' | 'Tarde' | 'Tardanza' | 'Falta' | 'Ausente';
export type EstadoCapacitacion = 'Programada' | 'En curso' | 'Finalizada' | 'Completada' | 'Cancelada';

export interface Usuario {
  id: string;
  nombre: string;
  apellidos?: string;
  email: string;
  password?: string;
  telefono: string;
  rol: RolType;
  rolId?: number;
  rolCodigo?: RolCodigo | string;
  rolNombre?: string;
  rolTipo?: 'admin' | 'trabajador' | 'cliente';
  cargo?: string;
  area?: string;
  clienteId?: string;
  clienteEmpresa?: string;
  fotoPerfil?: string;
  iniciales?: string;
  estado: 'Activo' | 'Inactivo';
  fechaRegistro?: string;
  permisos?: string[];
}

export interface Trabajador extends Usuario {
  cargo?: string;
  area?: string;
}

export interface Cliente {
  id: string;
  empresa: string;
  ruc: string;
  contacto: string;
  email: string;
  telefono: string;
  estado: 'Activo' | 'Inactivo';
  fechaRegistro?: string;
}

export interface ProyectoMiembro {
  id: string;
  nombre: string;
  apellidos?: string;
  cargo?: string;
  rolEnProyecto?: string;
}

export interface Proyecto {
  id: string;
  nombre: string;
  descripcion: string;
  clienteId: string;
  cliente: string;
  responsableId: string;
  responsable: string;
  estado: EstadoProyecto;
  progreso: number;
  fechaInicio: string;
  fechaLimite: string;
  presupuesto?: number;
  miembros?: ProyectoMiembro[];
  miembrosIds?: string[];
}

export type EstadoSprint = 'Planificado' | 'Activo' | 'Completado';

export interface Sprint {
  id: string;
  nombre: string;
  objetivo: string;
  proyectoId: string;
  proyecto: string;
  fechaInicio: string;
  fechaFin: string;
  estado: EstadoSprint;
  velocidad?: number;
}

export type FaseTarea = 'Backlog' | 'Por hacer' | 'En progreso' | 'En revisión' | 'Hecho';
export type TipoTarea = 'Historia' | 'Bug' | 'Tarea' | 'Épica' | 'Subtarea';

export interface Tarea {
  id: string;
  titulo: string;
  descripcion: string;
  proyectoId: string;
  proyecto: string;
  responsableId: string;
  responsable: string;
  prioridad: Prioridad;
  estado: EstadoTarea;
  fechaCreacion: string;
  fechaLimite: string;
  sprintId?: string;
  sprint?: string;
  fase?: FaseTarea;
  repositorio?: string;
  feature?: string;
  storyPoints?: number;
  tipo?: TipoTarea;
  etiquetas?: string[];
  comentarios?: number;
  visibleCliente?: boolean;
}

export interface Asistencia {
  id: string;
  trabajadorId: string;
  trabajador: string;
  cargo?: string;
  area?: string;
  fecha: string;
  horaEntrada: string;
  horaSalida?: string;
  estado: EstadoAsistencia;
  observaciones?: string;
}

export interface CapacitacionParticipante {
  id: string;
  usuarioId: string;
  nombre: string;
  email: string;
  rol: string;
  asistenciaEstado: 'Pendiente' | 'Asistió' | 'Ausente' | 'Justificado';
}

export interface Capacitacion {
  id: string;
  nombre: string;
  descripcion: string;
  instructor: string;
  fecha: string;
  hora: string;
  duracion: string;
  participantes: string[];
  numeroParticipantes: number;
  estado: EstadoCapacitacion;
  ubicacion: string;
}

export interface Recordatorio {
  id: string;
  titulo: string;
  descripcion: string;
  fecha: string;
  hora: string;
  prioridad: Prioridad;
  completado: boolean;
  usuarioId: string;
}

export interface Notificacion {
  id: string;
  titulo: string;
  mensaje: string;
  fecha: string;
  leida: boolean;
  tipo: 'info' | 'success' | 'warning' | 'error';
}

export interface MovimientoFinanciero {
  id: string;
  proyectoId?: string;
  proyectoNombre?: string;
  tipo: 'Ingreso' | 'Egreso';
  categoria: string;
  descripcion: string;
  monto: number;
  fecha: string;
  estado: 'Pendiente' | 'Pagado' | 'Anulado';
  registradoNombre?: string;
}

export interface ResumenFinanciero {
  totalIngresos: number;
  totalEgresos: number;
  balanceNeto: number;
  porCobrar: number;
  presupuestoTotal: number;
}

export interface SolicitudComercial {
  id: string;
  clienteId?: string;
  clienteNombre?: string;
  titulo: string;
  descripcion: string;
  montoEstimado?: number;
  estado: 'Nueva' | 'En Evaluación' | 'Propuesta Enviada' | 'Aprobada' | 'Rechazada';
  responsableId?: string;
  responsableNombre?: string;
  createdAt?: string;
}

export interface AuditLogItem {
  id: string;
  usuarioNombre: string;
  usuarioRol: string;
  accion: string;
  modulo: string;
  registroId?: number;
  detalle?: string;
  createdAt: string;
}

export interface AuthContextType {
  user: Usuario | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  register: (userData: Partial<Usuario> & { confirmarPassword: string }) => Promise<boolean>;
  updateUser: (userData: Partial<Usuario>) => Promise<void>;
  refreshUser: () => Promise<void>;
  can: (permiso: string) => boolean;
  canAny: (permisos: string[]) => boolean;
  isAuthenticated: boolean;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    color?: string;
    name?: string;
    value?: number | string;
  }>;
  label?: string;
}

export interface LoginResponse {
  token: string;
  user: Usuario;
}

// --- API Response Types ---

export interface UsuarioApi {
  id: number;
  nombre: string;
  apellidos?: string | null;
  email: string;
  rol: string;
  rol_id?: number | null;
  rol_codigo?: string | null;
  rol_nombre?: string | null;
  rol_tipo?: 'admin' | 'trabajador' | 'cliente' | null;
  telefono: string | null;
  cargo?: string | null;
  area?: string | null;
  cliente_id?: number | null;
  cliente_empresa?: string | null;
  foto_perfil?: string | null;
  estado: string;
  permisos?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface ClienteApi {
  id: number;
  nombre_empresa: string;
  ruc: string;
  contacto_nombre: string;
  email: string;
  telefono: string | null;
  estado: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProyectoApi {
  id: number;
  nombre: string;
  descripcion: string;
  cliente_id: number;
  responsable_id: number;
  estado: string;
  progreso?: number;
  fecha_inicio: string;
  fecha_limite?: string;
  fecha_fin_estimada?: string;
  presupuesto?: number;
  created_at?: string;
  updated_at?: string;
  cliente?: { nombre_empresa: string };
  responsable?: { nombre: string };
  miembros?: Array<{ id: number; nombre: string; apellidos?: string; cargo?: string; rol_en_proyecto?: string }>;
}

export interface TareaApi {
  id: number;
  titulo: string;
  descripcion: string;
  proyecto_id: number;
  sprint_id?: number | null;
  responsable_id?: number;
  asignado_a?: number | null;
  prioridad: string;
  estado: string;
  fase?: string;
  tipo?: string;
  repositorio?: string | null;
  feature?: string | null;
  story_points?: number | null;
  etiquetas?: string | null;
  visible_cliente?: number | boolean;
  fecha_creacion?: string;
  fecha_limite?: string;
  fecha_vencimiento?: string;
  created_at?: string;
  proyecto_nombre?: string;
  sprint_nombre?: string;
  asignado_nombre?: string;
  proyecto?: { nombre: string };
  responsable?: { nombre: string };
}

export interface AsistenciaApi {
  id: number;
  trabajador_id?: number;
  usuario_id?: number;
  fecha: string;
  hora_entrada: string;
  hora_salida: string | null;
  estado: string;
  observaciones?: string | null;
  usuario_nombre?: string;
  usuario_cargo?: string | null;
  usuario_area?: string | null;
  trabajador?: { nombre: string };
}

export interface CapacitacionApi {
  id: number;
  nombre?: string;
  tema?: string;
  descripcion?: string;
  instructor: string;
  fecha: string;
  hora: string;
  duracion?: string;
  participantes_ids?: number[];
  estado: string;
  ubicacion?: string;
  numero_participantes?: number;
  total_participantes?: number;
}

export interface DashboardResumen {
  total_usuarios: number;
  total_clientes: number;
  total_proyectos: number;
  tareas_pendientes: number;
  presupuesto_total?: number;
  ingresos_totales?: number;
  egresos_totales?: number;
}

export interface EstadoCount {
  estado: string;
  cantidad: number;
}

export interface DashboardGraficos {
  proyectos_por_estado: EstadoCount[];
  tareas_por_estado: EstadoCount[];
  asistencias_hoy: EstadoCount[];
  tareas_por_mes?: { mes: string; tareas: number }[];
}

export interface CapacitacionProximaApi {
  id: number;
  tema: string;
  fecha: string;
  hora: string;
  instructor: string;
  estado: string;
}

export interface DashboardDataApi {
  scope?: string;
  resumen: DashboardResumen;
  graficos: DashboardGraficos;
  proximas_capacitaciones: CapacitacionProximaApi[];
}

export interface DashboardStats {
  scope?: string;
  proyectosTotales: number;
  proyectosActivos: number;
  tareasPendientes: number;
  tareasCompletadas: number;
  clientesTotal: number;
  trabajadoresTotal: number;
  asistenciasHoy: number;
  capacitacionesTotal: number;
  presupuestoTotal?: number;
  ingresosTotales?: number;
  egresosTotales?: number;
  proyectosPorEstado: { name: string; value: number }[];
  tareasPorMes: { mes: string; tareas: number }[];
  proyectosRecientes: Proyecto[];
  actividadReciente: ActividadItem[];
  misProyectos: Proyecto[];
  misTareas: Tarea[];
  misTareasPendientes: number;
  misTareasCompletadas: number;
  capacitacionesProximas: CapacitacionProxima[];
}

export interface CapacitacionProxima {
  id: string;
  nombre: string;
  fecha: string;
  instructor: string;
}

export interface ActividadItem {
  icon: string;
  color: string;
  bg: string;
  title: string;
  sub: string;
}

export type ClienteForm = Omit<Cliente, 'id' | 'fechaRegistro'>;
export type ProyectoForm = Omit<Proyecto, 'id' | 'cliente' | 'responsable'>;
export type TareaForm = Omit<Tarea, 'id' | 'proyecto' | 'responsable'>;
export type CapacitacionForm = Omit<Capacitacion, 'id' | 'numeroParticipantes'>;
