import axios, { AxiosError } from 'axios';
import {
  Usuario,
  RolInfo,
  Cliente,
  Proyecto,
  Tarea,
  Sprint,
  Asistencia,
  Capacitacion,
  CapacitacionParticipante,
  Recordatorio,
  MovimientoFinanciero,
  ResumenFinanciero,
  SolicitudComercial,
  AuditLogItem,
  UsuarioApi,
  ClienteApi,
  ProyectoApi,
  TareaApi,
  AsistenciaApi,
  CapacitacionApi,
  DashboardStats,
  DashboardDataApi,
  LoginResponse,
} from '../types';
import {
  mapUsuario,
  mapUsuarios,
  mapCliente,
  mapClientes,
  mapProyecto,
  mapProyectos,
  mapSprint,
  mapTarea,
  mapTareas,
  mapAsistencia,
  mapAsistencias,
  mapCapacitacion,
  mapCapacitaciones,
  mapRecordatorio,
  mapDashboardStats,
  mapClienteRequest,
  mapProyectoRequest,
  mapTareaRequest,
  mapCapacitacionRequest,
} from './adapters';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    const { data } = response;
    if (data && typeof data === 'object' && 'success' in data) {
      return { ...response, data: data.data ?? data };
    }
    return response;
  },
  (error: AxiosError) => {
    const isLoginRequest = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('currentUser');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const response = await api.post<{ token: string; user: UsuarioApi }>('/auth/login', { email, password });
    const { token, user } = response.data;
    return { token, user: mapUsuario(user) };
  },
  register: async (userData: Record<string, unknown>): Promise<unknown> => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },
  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
  },
  getMe: async (): Promise<Usuario> => {
    const response = await api.get<UsuarioApi>('/auth/me');
    return mapUsuario(response.data);
  },
  updateUser: async (userData: Partial<Usuario> & { password?: string }): Promise<Usuario> => {
    const response = await api.put<UsuarioApi>('/profile', userData);
    return mapUsuario(response.data);
  },
};

export const rolesService = {
  getAll: async (): Promise<RolInfo[]> => {
    const response = await api.get<RolInfo[]>('/roles');
    return response.data;
  },
};

export const usuariosService = {
  getAll: async (): Promise<Usuario[]> => {
    const response = await api.get<UsuarioApi[]>('/usuarios');
    return mapUsuarios(response.data);
  },
  getById: async (id: string): Promise<Usuario> => {
    const response = await api.get<UsuarioApi>(`/usuarios/${id}`);
    return mapUsuario(response.data);
  },
  create: async (userData: Record<string, unknown>): Promise<Usuario> => {
    const response = await api.post<UsuarioApi>('/usuarios', userData);
    return mapUsuario(response.data);
  },
  update: async (id: string, userData: Record<string, unknown>): Promise<Usuario> => {
    const response = await api.put<UsuarioApi>(`/usuarios/${id}`, userData);
    return mapUsuario(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/usuarios/${id}`);
  },
};

export const trabajadoresService = {
  getAll: async (): Promise<Usuario[]> => {
    const response = await api.get<UsuarioApi[]>('/usuarios');
    return mapUsuarios(response.data).filter(
      (u) => u.rol === 'Trabajador' || u.rolTipo === 'trabajador'
    );
  },
  getById: async (id: string): Promise<Usuario> => {
    const response = await api.get<UsuarioApi>(`/usuarios/${id}`);
    return mapUsuario(response.data);
  },
  update: async (id: string, data: Record<string, unknown>): Promise<Usuario> => {
    const response = await api.put<UsuarioApi>(`/usuarios/${id}`, data);
    return mapUsuario(response.data);
  },
};

export const clientesService = {
  getAll: async (): Promise<Cliente[]> => {
    const response = await api.get<ClienteApi[]>('/clientes');
    return mapClientes(response.data);
  },
  getById: async (id: string): Promise<Cliente> => {
    const response = await api.get<ClienteApi>(`/clientes/${id}`);
    return mapCliente(response.data);
  },
  create: async (clienteData: Partial<Cliente>): Promise<Cliente> => {
    const apiData = mapClienteRequest(clienteData);
    const response = await api.post<ClienteApi>('/clientes', apiData);
    return mapCliente(response.data);
  },
  update: async (id: string, clienteData: Partial<Cliente>): Promise<Cliente> => {
    const apiData = mapClienteRequest(clienteData);
    const response = await api.put<ClienteApi>(`/clientes/${id}`, apiData);
    return mapCliente(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/clientes/${id}`);
  },
};

export const proyectosService = {
  getAll: async (): Promise<Proyecto[]> => {
    const response = await api.get<ProyectoApi[]>('/proyectos');
    return mapProyectos(response.data);
  },
  getById: async (id: string): Promise<Proyecto> => {
    const response = await api.get<ProyectoApi>(`/proyectos/${id}`);
    return mapProyecto(response.data);
  },
  create: async (proyectoData: Partial<Proyecto>): Promise<Proyecto> => {
    const apiData = mapProyectoRequest(proyectoData);
    const response = await api.post<ProyectoApi>('/proyectos', apiData);
    return mapProyecto(response.data);
  },
  update: async (id: string, proyectoData: Partial<Proyecto>): Promise<Proyecto> => {
    const apiData = mapProyectoRequest(proyectoData);
    const response = await api.put<ProyectoApi>(`/proyectos/${id}`, apiData);
    return mapProyecto(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/proyectos/${id}`);
  },
};

export const sprintsService = {
  getAll: async (): Promise<Sprint[]> => {
    const response = await api.get<Array<{
      id: number; nombre: string; objetivo?: string; proyecto_id?: number | null;
      proyecto_nombre?: string; fecha_inicio: string; fecha_fin: string; estado: string;
    }>>('/sprints');
    return response.data.map(mapSprint);
  },
  create: async (data: { nombre: string; objetivo?: string; proyecto_id?: number | null; fecha_inicio: string; fecha_fin: string; estado?: string }): Promise<Sprint> => {
    const response = await api.post('/sprints', data);
    return mapSprint(response.data);
  },
  update: async (id: string, data: Record<string, unknown>): Promise<Sprint> => {
    const response = await api.put(`/sprints/${id}`, data);
    return mapSprint(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/sprints/${id}`);
  },
};

export const tareasService = {
  getAll: async (): Promise<Tarea[]> => {
    const response = await api.get<TareaApi[]>('/tareas');
    return mapTareas(response.data);
  },
  getById: async (id: string): Promise<Tarea> => {
    const response = await api.get<TareaApi>(`/tareas/${id}`);
    return mapTarea(response.data);
  },
  create: async (tareaData: Partial<Tarea>): Promise<Tarea> => {
    const apiData = mapTareaRequest(tareaData);
    const response = await api.post<TareaApi>('/tareas', apiData);
    return mapTarea(response.data);
  },
  update: async (id: string, tareaData: Partial<Tarea>): Promise<Tarea> => {
    const apiData = mapTareaRequest(tareaData);
    const response = await api.put<TareaApi>(`/tareas/${id}`, apiData);
    return mapTarea(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/tareas/${id}`);
  },
};

export const asistenciasService = {
  getAll: async (params?: { fecha?: string; usuario_id?: string }): Promise<Asistencia[]> => {
    const response = await api.get<AsistenciaApi[]>('/asistencias', { params });
    return mapAsistencias(response.data);
  },
  marcarEntrada: async (): Promise<unknown> => {
    const response = await api.post('/asistencias/entrada');
    return response.data;
  },
  marcarSalida: async (): Promise<unknown> => {
    const response = await api.post('/asistencias/salida');
    return response.data;
  },
  registrarManual: async (data: {
    usuario_id: number;
    fecha: string;
    hora_entrada: string;
    hora_salida?: string;
    estado: string;
    observaciones?: string;
  }): Promise<Asistencia> => {
    const response = await api.post<AsistenciaApi>('/asistencias', data);
    return mapAsistencia(response.data);
  },
};

export const capacitacionesService = {
  getAll: async (): Promise<Capacitacion[]> => {
    const response = await api.get<CapacitacionApi[]>('/capacitaciones');
    return mapCapacitaciones(response.data);
  },
  getById: async (id: string): Promise<Capacitacion> => {
    const response = await api.get<CapacitacionApi>(`/capacitaciones/${id}`);
    return mapCapacitacion(response.data);
  },
  create: async (capacitacionData: Partial<Capacitacion>): Promise<Capacitacion> => {
    const apiData = mapCapacitacionRequest(capacitacionData);
    const response = await api.post<CapacitacionApi>('/capacitaciones', apiData);
    return mapCapacitacion(response.data);
  },
  update: async (id: string, capacitacionData: Partial<Capacitacion>): Promise<Capacitacion> => {
    const apiData = mapCapacitacionRequest(capacitacionData);
    const response = await api.put<CapacitacionApi>(`/capacitaciones/${id}`, apiData);
    return mapCapacitacion(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/capacitaciones/${id}`);
  },
  getParticipantes: async (id: string): Promise<CapacitacionParticipante[]> => {
    const response = await api.get<Array<{
      id: number; usuario_id: number; usuario_nombre: string; usuario_email: string;
      usuario_rol: string; asistencia_estado: string;
    }>>(`/capacitaciones/${id}/participantes`);
    return response.data.map((p) => ({
      id: String(p.id),
      usuarioId: String(p.usuario_id),
      nombre: p.usuario_nombre,
      email: p.usuario_email,
      rol: p.usuario_rol,
      asistenciaEstado: (p.asistencia_estado as CapacitacionParticipante['asistenciaEstado']) || 'Pendiente',
    }));
  },
  inscribir: async (id: string, usuarioId?: number): Promise<void> => {
    await api.post(`/capacitaciones/${id}/participantes`, usuarioId ? { usuario_id: usuarioId } : {});
  },
  actualizarAsistencia: async (id: string, usuarioId: string, asistenciaEstado: string): Promise<void> => {
    await api.put(`/capacitaciones/${id}/participantes/${usuarioId}`, { asistencia_estado: asistenciaEstado });
  },
};

export const recordatoriosService = {
  getAll: async (): Promise<Recordatorio[]> => {
    const response = await api.get('/recordatorios');
    return (response.data as Array<{
      id: number; usuario_id: number; titulo: string; descripcion?: string;
      fecha: string; hora?: string; prioridad: string; completado: number | boolean;
    }>).map(mapRecordatorio);
  },
  create: async (data: { titulo: string; descripcion?: string; fecha: string; hora?: string; prioridad?: string }): Promise<Recordatorio> => {
    const response = await api.post('/recordatorios', data);
    return mapRecordatorio(response.data);
  },
  update: async (id: string, data: Partial<Recordatorio>): Promise<Recordatorio> => {
    const response = await api.put(`/recordatorios/${id}`, data);
    return mapRecordatorio(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/recordatorios/${id}`);
  },
};

export const mensajesService = {
  getContactos: async (): Promise<Array<{ id: string; nombre: string; rol: string; fotoPerfil?: string; iniciales: string }>> => {
    const response = await api.get<Array<{ id: number; nombre: string; apellidos?: string; rol: string; foto_perfil?: string }>>('/mensajes/contactos');
    return response.data.map((u) => {
      const full = `${u.nombre} ${u.apellidos || ''}`.trim();
      const ini = full.split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
      return {
        id: String(u.id),
        nombre: full,
        rol: u.rol,
        fotoPerfil: u.foto_perfil || undefined,
        iniciales: ini || 'U',
      };
    });
  },
  getMensajes: async (conId?: string): Promise<Array<{
    id: string; deId: string; de: string; deRol: string;
    paraId: string; contenido: string; fecha: string; leido: boolean;
  }>> => {
    const response = await api.get<Array<{
      id: number; remitente_id: number; destinatario_id: number | null;
      contenido: string; leido: number; created_at: string;
      remitente_nombre: string; remitente_rol: string;
    }>>('/mensajes', { params: conId && conId !== 'todos' ? { con_id: conId } : {} });
    return response.data.map((m) => ({
      id: String(m.id),
      deId: String(m.remitente_id),
      de: m.remitente_nombre,
      deRol: m.remitente_rol,
      paraId: m.destinatario_id ? String(m.destinatario_id) : 'todos',
      contenido: m.contenido,
      fecha: m.created_at,
      leido: Boolean(m.leido),
    }));
  },
  enviar: async (destinatarioId: string | null, contenido: string) => {
    const response = await api.post('/mensajes', {
      destinatario_id: destinatarioId && destinatarioId !== 'todos' ? Number(destinatarioId) : null,
      contenido,
    });
    const m = response.data;
    return {
      id: String(m.id),
      deId: String(m.remitente_id),
      de: m.remitente_nombre,
      deRol: m.remitente_rol,
      paraId: m.destinatario_id ? String(m.destinatario_id) : 'todos',
      contenido: m.contenido,
      fecha: m.created_at,
      leido: Boolean(m.leido),
    };
  },
};

export const finanzasService = {
  getAll: async (): Promise<{ movimientos: MovimientoFinanciero[]; resumen: ResumenFinanciero }> => {
    const response = await api.get<{
      movimientos: Array<{
        id: number; proyecto_id?: number | null; proyecto_nombre?: string | null;
        tipo: 'Ingreso' | 'Egreso'; categoria: string; descripcion: string;
        monto: string | number; fecha: string; estado: 'Pendiente' | 'Pagado' | 'Anulado';
        registrado_nombre?: string | null;
      }>;
      resumen: {
        total_ingresos: number; total_egresos: number; balance_neto: number;
        por_cobrar: number; presupuesto_total: number;
      };
    }>('/finanzas');
    return {
      movimientos: response.data.movimientos.map((m) => ({
        id: String(m.id),
        proyectoId: m.proyecto_id ? String(m.proyecto_id) : undefined,
        proyectoNombre: m.proyecto_nombre || undefined,
        tipo: m.tipo,
        categoria: m.categoria,
        descripcion: m.descripcion,
        monto: Number(m.monto),
        fecha: m.fecha,
        estado: m.estado,
        registradoNombre: m.registrado_nombre || undefined,
      })),
      resumen: {
        totalIngresos: response.data.resumen.total_ingresos,
        totalEgresos: response.data.resumen.total_egresos,
        balanceNeto: response.data.resumen.balance_neto,
        porCobrar: response.data.resumen.por_cobrar,
        presupuestoTotal: response.data.resumen.presupuesto_total,
      },
    };
  },
  create: async (data: {
    proyecto_id?: number | null; tipo: string; categoria: string;
    descripcion: string; monto: number; fecha: string; estado: string;
  }) => {
    const response = await api.post('/finanzas', data);
    return response.data;
  },
  update: async (id: string, data: Record<string, unknown>) => {
    const response = await api.put(`/finanzas/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    await api.delete(`/finanzas/${id}`);
  },
};

export const comercialService = {
  getSolicitudes: async (): Promise<SolicitudComercial[]> => {
    const response = await api.get<Array<{
      id: number; cliente_id?: number | null; cliente_nombre?: string | null;
      titulo: string; descripcion?: string | null; monto_estimado?: string | number | null;
      estado: SolicitudComercial['estado']; responsable_id?: number | null;
      responsable_nombre?: string | null; created_at?: string;
    }>>('/comercial/solicitudes');
    return response.data.map((s) => ({
      id: String(s.id),
      clienteId: s.cliente_id ? String(s.cliente_id) : undefined,
      clienteNombre: s.cliente_nombre || undefined,
      titulo: s.titulo,
      descripcion: s.descripcion || '',
      montoEstimado: s.monto_estimado !== null && s.monto_estimado !== undefined ? Number(s.monto_estimado) : undefined,
      estado: s.estado,
      responsableId: s.responsable_id ? String(s.responsable_id) : undefined,
      responsableNombre: s.responsable_nombre || undefined,
      createdAt: s.created_at,
    }));
  },
  createSolicitud: async (data: Record<string, unknown>) => {
    const response = await api.post('/comercial/solicitudes', data);
    return response.data;
  },
  updateSolicitud: async (id: string, data: Record<string, unknown>) => {
    const response = await api.put(`/comercial/solicitudes/${id}`, data);
    return response.data;
  },
  deleteSolicitud: async (id: string) => {
    await api.delete(`/comercial/solicitudes/${id}`);
  },
};

export const auditoriaService = {
  getAll: async (): Promise<AuditLogItem[]> => {
    const response = await api.get<Array<{
      id: number; usuario_nombre?: string | null; usuario_rol?: string | null;
      accion: string; modulo: string; registro_id?: number | null;
      detalle?: string | null; created_at: string;
    }>>('/auditoria');
    return response.data.map((a) => ({
      id: String(a.id),
      usuarioNombre: a.usuario_nombre || 'Sistema',
      usuarioRol: a.usuario_rol || '—',
      accion: a.accion,
      modulo: a.modulo,
      registroId: a.registro_id ?? undefined,
      detalle: a.detalle || '',
      createdAt: a.created_at,
    }));
  },
};

export const dashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await api.get<DashboardDataApi>('/dashboard');
    const data = response.data;

    if (!data?.resumen || !data?.graficos) {
      return {
        proyectosTotales: 0,
        proyectosActivos: 0,
        tareasPendientes: 0,
        tareasCompletadas: 0,
        clientesTotal: 0,
        trabajadoresTotal: 0,
        asistenciasHoy: 0,
        capacitacionesTotal: 0,
        proyectosPorEstado: [],
        tareasPorMes: [],
        proyectosRecientes: [],
        actividadReciente: [],
        misProyectos: [],
        misTareas: [],
        misTareasPendientes: 0,
        misTareasCompletadas: 0,
        capacitacionesProximas: [],
      };
    }

    let misProyectos: Proyecto[] = [];
    let misTareas: Tarea[] = [];
    let capacitacionesTotal = 0;

    const [proyectosRes, tareasRes, capacitacionesRes] = await Promise.allSettled([
      api.get<ProyectoApi[]>('/proyectos'),
      api.get<TareaApi[]>('/tareas'),
      api.get<CapacitacionApi[]>('/capacitaciones'),
    ]);

    if (proyectosRes.status === 'fulfilled') misProyectos = proyectosRes.value.data.map(mapProyecto);
    if (tareasRes.status === 'fulfilled') misTareas = tareasRes.value.data.map(mapTarea);
    if (capacitacionesRes.status === 'fulfilled') capacitacionesTotal = capacitacionesRes.value.data.length;

    return mapDashboardStats(
      data.resumen,
      data.graficos,
      data.proximas_capacitaciones || [],
      misProyectos,
      misTareas,
      capacitacionesTotal,
      data.scope
    );
  },
};

export default api;
