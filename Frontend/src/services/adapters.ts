import {
  Usuario,
  Cliente,
  Proyecto,
  Tarea,
  Sprint,
  Asistencia,
  Capacitacion,
  Recordatorio,
  UsuarioApi,
  ClienteApi,
  ProyectoApi,
  TareaApi,
  AsistenciaApi,
  CapacitacionApi,
  CapacitacionProximaApi,
  DashboardStats,
  DashboardResumen,
  DashboardGraficos,
} from '../types';
import type {
  RolType,
  EstadoProyecto,
  EstadoTarea,
  Prioridad,
  EstadoAsistencia,
  EstadoCapacitacion,
  FaseTarea,
  TipoTarea,
  EstadoSprint,
} from '../types';

export const mapUsuario = (api: UsuarioApi): Usuario => {
  const nombreRaw = (api.nombre || '').trim();
  const apellidosRaw = (api.apellidos || '').trim();
  const parts = nombreRaw.split(/\s+/);
  const firstName = apellidosRaw ? nombreRaw : (parts[0] || '');
  const lastName = apellidosRaw || (parts.length > 1 ? parts.slice(1).join(' ') : '');
  const iniciales = ((firstName[0] || '') + (lastName[0] || firstName[1] || '')).toUpperCase();

  return {
    id: String(api.id),
    nombre: firstName,
    apellidos: lastName,
    email: api.email,
    telefono: api.telefono ?? '',
    rol: (api.rol as RolType) || 'Cliente',
    rolId: api.rol_id ?? undefined,
    rolCodigo: api.rol_codigo ?? undefined,
    rolNombre: api.rol_nombre ?? api.rol,
    rolTipo: api.rol_tipo ?? undefined,
    cargo: api.cargo ?? undefined,
    area: api.area ?? undefined,
    clienteId: api.cliente_id ? String(api.cliente_id) : undefined,
    clienteEmpresa: api.cliente_empresa ?? undefined,
    fotoPerfil: api.foto_perfil ?? undefined,
    estado: (api.estado as 'Activo' | 'Inactivo') || 'Activo',
    fechaRegistro: api.created_at,
    iniciales,
    permisos: api.permisos ?? undefined,
  };
};

export const mapCliente = (api: ClienteApi): Cliente => ({
  id: String(api.id),
  empresa: api.nombre_empresa,
  ruc: api.ruc,
  contacto: api.contacto_nombre,
  email: api.email,
  telefono: api.telefono ?? '',
  estado: (api.estado as 'Activo' | 'Inactivo') || 'Activo',
  fechaRegistro: api.created_at,
});

export const mapProyecto = (
  api: ProyectoApi & {
    cliente_nombre?: string;
    responsable_nombre?: string;
  }
): Proyecto => {
  const estadoNormalizado: EstadoProyecto =
    api.estado === 'En Progreso' ? 'En progreso' : ((api.estado as EstadoProyecto) || 'Pendiente');

  const progresoCalculado =
    typeof api.progreso === 'number'
      ? api.progreso
      : estadoNormalizado === 'Completado'
      ? 100
      : estadoNormalizado === 'En progreso'
      ? 50
      : 0;

  const fechaLimiteValida =
    api.fecha_limite || api.fecha_fin_estimada || api.fecha_inicio || new Date().toISOString().split('T')[0];

  const miembros = (api.miembros || []).map((m) => ({
    id: String(m.id),
    nombre: m.nombre,
    apellidos: m.apellidos,
    cargo: m.cargo,
    rolEnProyecto: m.rol_en_proyecto,
  }));

  return {
    id: String(api.id),
    nombre: api.nombre,
    descripcion: api.descripcion || '',
    clienteId: String(api.cliente_id || ''),
    cliente: api.cliente?.nombre_empresa || api.cliente_nombre || 'Cliente General',
    responsableId: String(api.responsable_id || ''),
    responsable: api.responsable?.nombre || api.responsable_nombre || 'No asignado',
    estado: estadoNormalizado,
    progreso: progresoCalculado,
    fechaInicio: api.fecha_inicio || new Date().toISOString().split('T')[0],
    fechaLimite: fechaLimiteValida,
    presupuesto: api.presupuesto !== undefined && api.presupuesto !== null ? Number(api.presupuesto) : undefined,
    miembros,
    miembrosIds: miembros.map((m) => m.id),
  };
};

export const mapSprint = (api: {
  id: number;
  nombre: string;
  objetivo?: string;
  proyecto_id?: number | null;
  proyecto_nombre?: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado: string;
}): Sprint => ({
  id: String(api.id),
  nombre: api.nombre,
  objetivo: api.objetivo || '',
  proyectoId: api.proyecto_id ? String(api.proyecto_id) : '',
  proyecto: api.proyecto_nombre || 'General',
  fechaInicio: api.fecha_inicio,
  fechaFin: api.fecha_fin,
  estado: (api.estado as EstadoSprint) || 'Planificado',
});

export const mapTarea = (api: TareaApi): Tarea => ({
  id: String(api.id),
  titulo: api.titulo,
  descripcion: api.descripcion || '',
  proyectoId: String(api.proyecto_id || ''),
  proyecto: api.proyecto?.nombre || api.proyecto_nombre || 'Proyecto General',
  responsableId: String(api.responsable_id || api.asignado_a || ''),
  responsable: api.responsable?.nombre || api.asignado_nombre || 'Sin asignar',
  prioridad: (api.prioridad as Prioridad) || 'Media',
  estado: (api.estado as EstadoTarea) || 'Pendiente',
  fechaCreacion: api.fecha_creacion || api.created_at || new Date().toISOString().split('T')[0],
  fechaLimite: api.fecha_limite || api.fecha_vencimiento || new Date().toISOString().split('T')[0],
  sprintId: api.sprint_id ? String(api.sprint_id) : undefined,
  sprint: api.sprint_nombre || undefined,
  fase: (api.fase as FaseTarea) || (api.estado === 'Completada' ? 'Hecho' : api.estado === 'En progreso' ? 'En progreso' : 'Por hacer'),
  tipo: (api.tipo as TipoTarea) || 'Tarea',
  repositorio: api.repositorio || '',
  feature: api.feature || '',
  storyPoints: api.story_points !== undefined && api.story_points !== null ? Number(api.story_points) : undefined,
  etiquetas: api.etiquetas ? api.etiquetas.split(',').map((e) => e.trim()).filter(Boolean) : [],
  visibleCliente: Boolean(api.visible_cliente),
});

export const mapAsistencia = (api: AsistenciaApi): Asistencia => ({
  id: String(api.id),
  trabajadorId: String(api.trabajador_id || api.usuario_id || ''),
  trabajador: api.trabajador?.nombre || api.usuario_nombre || 'Trabajador',
  cargo: api.usuario_cargo ?? undefined,
  area: api.usuario_area ?? undefined,
  fecha: api.fecha,
  horaEntrada: api.hora_entrada,
  horaSalida: api.hora_salida || undefined,
  estado: (api.estado as EstadoAsistencia) || 'Presente',
  observaciones: api.observaciones ?? undefined,
});

export const mapCapacitacion = (api: CapacitacionApi): Capacitacion => ({
  id: String(api.id),
  nombre: api.nombre || api.tema || 'Capacitación Empresarial',
  descripcion: api.descripcion || `Capacitación institucional CODAINI sobre ${api.tema || api.nombre || 'temas de empresa'}`,
  instructor: api.instructor,
  fecha: api.fecha,
  hora: api.hora,
  duracion: api.duracion || '1h 30m',
  participantes: api.participantes_ids?.map(String) || [],
  numeroParticipantes: api.numero_participantes ?? api.total_participantes ?? 0,
  estado: (api.estado as EstadoCapacitacion) || 'Programada',
  ubicacion: api.ubicacion || 'Auditorio Central / Plataforma Virtual',
});

export const mapRecordatorio = (api: {
  id: number;
  usuario_id: number;
  titulo: string;
  descripcion?: string;
  fecha: string;
  hora?: string;
  prioridad: string;
  completado: number | boolean;
}): Recordatorio => ({
  id: String(api.id),
  usuarioId: String(api.usuario_id),
  titulo: api.titulo,
  descripcion: api.descripcion || '',
  fecha: api.fecha,
  hora: api.hora || '09:00',
  prioridad: (api.prioridad as Prioridad) || 'Media',
  completado: Boolean(api.completado),
});

export const mapCapacitacionProxima = (api: CapacitacionProximaApi) => ({
  id: String(api.id),
  nombre: api.tema,
  fecha: api.fecha,
  instructor: api.instructor,
});

// ─── Request Mappers (Frontend → API) ───

export const mapClienteRequest = (data: Partial<Cliente>): Record<string, unknown> => ({
  nombre_empresa: data.empresa,
  ruc: data.ruc,
  contacto_nombre: data.contacto,
  email: data.email,
  telefono: data.telefono,
  estado: data.estado || 'Activo',
});

export const mapProyectoRequest = (data: Partial<Proyecto>): Record<string, unknown> => ({
  ...(data.nombre !== undefined && { nombre: data.nombre }),
  ...(data.descripcion !== undefined && { descripcion: data.descripcion }),
  ...(data.clienteId ? { cliente_id: Number(data.clienteId) } : {}),
  ...(data.cliente ? { cliente: data.cliente } : {}),
  ...(data.responsableId ? { responsable_id: Number(data.responsableId) } : {}),
  ...(data.responsable ? { responsable: data.responsable } : {}),
  ...(data.estado !== undefined && { estado: data.estado === 'En progreso' ? 'En Progreso' : data.estado }),
  ...(data.progreso !== undefined && { progreso: Number(data.progreso) }),
  ...(data.fechaInicio !== undefined && { fecha_inicio: data.fechaInicio }),
  ...(data.fechaLimite !== undefined && { fecha_limite: data.fechaLimite, fecha_fin_estimada: data.fechaLimite }),
  ...(data.presupuesto !== undefined && { presupuesto: data.presupuesto }),
  ...(data.miembrosIds !== undefined && { miembros_ids: data.miembrosIds.map(Number) }),
});

export const mapTareaRequest = (data: Partial<Tarea>): Record<string, unknown> => ({
  ...(data.titulo !== undefined && { titulo: data.titulo }),
  ...(data.descripcion !== undefined && { descripcion: data.descripcion }),
  ...(data.proyectoId ? { proyecto_id: Number(data.proyectoId) } : {}),
  ...(data.proyecto ? { proyecto: data.proyecto } : {}),
  ...(data.sprintId !== undefined && { sprint_id: data.sprintId && !isNaN(Number(data.sprintId)) ? Number(data.sprintId) : null }),
  ...(data.responsableId ? { responsable_id: Number(data.responsableId), asignado_a: Number(data.responsableId) } : {}),
  ...(data.prioridad !== undefined && { prioridad: data.prioridad }),
  ...(data.estado !== undefined && { estado: data.estado }),
  ...(data.fase !== undefined && { fase: data.fase }),
  ...(data.tipo !== undefined && { tipo: data.tipo }),
  ...(data.repositorio !== undefined && { repositorio: data.repositorio }),
  ...(data.feature !== undefined && { feature: data.feature }),
  ...(data.storyPoints !== undefined && { story_points: data.storyPoints }),
  ...(data.etiquetas !== undefined && { etiquetas: data.etiquetas }),
  ...(data.visibleCliente !== undefined && { visible_cliente: data.visibleCliente ? 1 : 0 }),
  ...(data.fechaLimite !== undefined && { fecha_limite: data.fechaLimite, fecha_vencimiento: data.fechaLimite }),
});

export const mapCapacitacionRequest = (data: Partial<Capacitacion>): Record<string, unknown> => ({
  tema: data.nombre,
  nombre: data.nombre,
  descripcion: data.descripcion,
  instructor: data.instructor,
  fecha: data.fecha,
  hora: data.hora,
  duracion: data.duracion,
  participantes_ids: data.participantes?.map(Number),
  estado: data.estado || 'Programada',
  ubicacion: data.ubicacion,
});

// ─── Array helpers ───

export const mapUsuarios = (arr: UsuarioApi[]): Usuario[] => arr.map(mapUsuario);
export const mapClientes = (arr: ClienteApi[]): Cliente[] => arr.map(mapCliente);
export const mapProyectos = (arr: ProyectoApi[]): Proyecto[] => arr.map(mapProyecto);
export const mapTareas = (arr: TareaApi[]): Tarea[] => arr.map(mapTarea);
export const mapAsistencias = (arr: AsistenciaApi[]): Asistencia[] => arr.map(mapAsistencia);
export const mapCapacitaciones = (arr: CapacitacionApi[]): Capacitacion[] => arr.map(mapCapacitacion);
export const mapCapacitacionesProximas = (arr: CapacitacionProximaApi[]) => arr.map(mapCapacitacionProxima);

// ─── Dashboard Mapper ───

export const mapDashboardStats = (
  resumen: DashboardResumen,
  graficos: DashboardGraficos,
  capacitacionesProximas: CapacitacionProximaApi[],
  misProyectos: Proyecto[] = [],
  misTareas: Tarea[] = [],
  capacitacionesTotal: number = 0,
  scope?: string
): DashboardStats => {
  const proyectosPorEstado = (graficos.proyectos_por_estado || []).map((item) => ({
    name: item.estado,
    value: item.cantidad,
  }));

  const tareasPorEstado = graficos.tareas_por_estado || [];
  const tareasCompletadas = tareasPorEstado.find((t) => t.estado === 'Completada')?.cantidad ?? 0;
  const proyectosActivos = (graficos.proyectos_por_estado || []).reduce((sum, item) => {
    if (item.estado !== 'Completado' && item.estado !== 'Cancelado') {
      return sum + item.cantidad;
    }
    return sum;
  }, 0);

  const asistenciasHoy = (graficos.asistencias_hoy || []).reduce((sum, item) => sum + item.cantidad, 0);

  const misTareasPendientes = misTareas.filter((t) => t.estado === 'Pendiente' || t.estado === 'En progreso').length;
  const misTareasCompletadas = misTareas.filter((t) => t.estado === 'Completada').length;

  const proyectosRecientes = [...misProyectos].slice(0, 5);

  const actividadReciente = [
    { icon: 'Briefcase', color: 'text-blue-600', bg: 'bg-blue-100', title: 'Proyectos activos', sub: `${proyectosActivos} de ${resumen.total_proyectos} proyectos` },
    { icon: 'CheckSquare', color: 'text-green-600', bg: 'bg-green-100', title: 'Tareas completadas', sub: `${tareasCompletadas} tareas finalizadas` },
    { icon: 'Users', color: 'text-purple-600', bg: 'bg-purple-100', title: 'Clientes activos', sub: `${resumen.total_clientes} clientes registrados` },
  ];

  return {
    scope,
    proyectosTotales: resumen.total_proyectos,
    proyectosActivos,
    tareasPendientes: resumen.tareas_pendientes,
    tareasCompletadas,
    clientesTotal: resumen.total_clientes,
    trabajadoresTotal: resumen.total_usuarios,
    asistenciasHoy,
    capacitacionesTotal,
    presupuestoTotal: resumen.presupuesto_total,
    ingresosTotales: resumen.ingresos_totales,
    egresosTotales: resumen.egresos_totales,
    proyectosPorEstado,
    tareasPorMes: graficos.tareas_por_mes || [],
    proyectosRecientes,
    actividadReciente,
    misProyectos,
    misTareas,
    misTareasPendientes,
    misTareasCompletadas,
    capacitacionesProximas: mapCapacitacionesProximas(capacitacionesProximas),
  };
};
