import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Briefcase, CheckSquare, Users, UserCog, Clock, BookOpen, TrendingUp, Activity, DollarSign,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/dashboard/StatCard';
import { dashboardService } from '../services/api';
import { DashboardStats } from '../types';
import Badge from '../components/ui/Badge';
import Loading from '../components/ui/Loading';
import { tc } from '../utils/themeClasses';

const iconMap: Record<string, React.ElementType> = {
  Briefcase, CheckSquare, UserCog, BookOpen, Users, Clock, TrendingUp, Activity,
};

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    dashboardService.getStats()
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <Loading text="Cargando dashboard..." fullPage />;

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className={`text-lg ${tc.textMuted}`}>No se pudieron cargar las estadísticas.</p>
      </div>
    );
  }

  const rolCodigo = user?.rolCodigo || (user?.rol === 'Administrador' ? 'gerente_general' : user?.rol === 'Cliente' ? 'cliente' : 'desarrollador');
  const proyectosCompletados = stats.proyectosPorEstado.find((p) => p.name === 'Completado')?.value ?? 0;

  // ── 1. Dashboard Cliente Externo ──
  if (rolCodigo === 'cliente') {
    return (
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className={`text-3xl font-bold ${tc.textHeading} mb-1`}>Bienvenido, {user?.nombre}</h1>
          <p className={tc.textMuted}>Estado de tus proyectos y entregas autorizadas</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard title="Mis Proyectos" value={stats.proyectosTotales} icon={Briefcase} color="primary" />
          <StatCard title="En Progreso"   value={stats.proyectosActivos} icon={Activity} color="info" />
          <StatCard title="Completados"   value={proyectosCompletados} icon={CheckSquare} color="success" />
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className={`${tc.cardShadow} p-6`}>
          <h3 className={`text-lg font-bold ${tc.textHeading} mb-4`}>Mis Proyectos</h3>
          <div className="space-y-4">
            {stats.misProyectos.length === 0 ? (
              <p className={`text-sm ${tc.textMuted}`}>Aún no tienes proyectos asociados.</p>
            ) : stats.misProyectos.map((proyecto) => (
              <div key={proyecto.id} className={`p-4 border ${tc.border} rounded-lg`}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <h4 className={`font-semibold ${tc.textPrimary}`}>{proyecto.nombre}</h4>
                  <Badge variant={proyecto.estado === 'Completado' ? 'success' : proyecto.estado === 'En progreso' || proyecto.estado === 'En Progreso' ? 'info' : 'warning'} dot>
                    {proyecto.estado}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-light-surface-2 dark:bg-codaini-navy rounded-full h-2">
                    <div className="bg-light-accent dark:bg-codaini-cyan h-2 rounded-full transition-all" style={{ width: `${proyecto.progreso}%` }} />
                  </div>
                  <span className={`text-sm font-medium ${tc.textMuted} w-10 text-right`}>{proyecto.progreso}%</span>
                </div>
                <p className={`text-xs mt-2 ${tc.textMuted}`}>Fecha límite: {new Date(proyecto.fechaLimite).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  // ── 2. Dashboard Desarrollador ──
  if (rolCodigo === 'desarrollador') {
    const misTareasPendientes = stats.misTareas.filter((t) => t.estado !== 'Completada');
    return (
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className={`text-3xl font-bold ${tc.textHeading} mb-1`}>Bienvenido, {user?.nombre}</h1>
          <p className={tc.textMuted}>{user?.rolNombre || 'Desarrollador'} · Resumen de tus proyectos y actividades</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Mis Proyectos"      value={stats.misProyectos.length} icon={Briefcase} color="primary" />
          <StatCard title="Mis Tareas"         value={stats.misTareas.length} icon={CheckSquare} color="info" />
          <StatCard title="Tareas Pendientes"  value={misTareasPendientes.length} icon={Activity} color="warning" />
          <StatCard title="Tareas Completadas" value={stats.misTareasCompletadas} icon={TrendingUp} color="success" />
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className={`${tc.cardShadow} p-6`}>
          <h3 className={`text-lg font-bold ${tc.textHeading} mb-4`}>Mis Tareas Activas</h3>
          <div className="space-y-3">
            {misTareasPendientes.length === 0 ? (
              <p className={`text-center py-8 ${tc.textMuted}`}>Sin tareas pendientes. ¡Todo al día!</p>
            ) : misTareasPendientes.map((tarea) => (
              <div key={tarea.id} className={`p-4 border ${tc.border} rounded-lg ${tc.hoverCard}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className={`font-semibold ${tc.textPrimary}`}>{tarea.titulo}</h4>
                    <p className={`text-sm mt-0.5 ${tc.textMuted}`}>{tarea.proyecto} · {tarea.fase || tarea.estado}</p>
                  </div>
                  <Badge variant={tarea.prioridad === 'Alta' ? 'danger' : tarea.prioridad === 'Media' ? 'warning' : 'info'} dot>
                    {tarea.prioridad}
                  </Badge>
                </div>
                <p className={`text-xs mt-2 ${tc.textMuted}`}>Fecha límite: {new Date(tarea.fechaLimite).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  // ── 3. Dashboard Gerencial / Jefaturas / RRHH / Marketing / Contabilidad ──
  const palette = ['#64FFDA', '#3B82F6', '#F59E0B', '#EF4444', '#A855F7'];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className={`text-3xl font-bold ${tc.textHeading} mb-1`}>Bienvenido, {user?.nombre}</h1>
        <p className={tc.textMuted}>{user?.rolNombre || user?.rol} · Panel de gestión empresarial CODAINI</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Proyectos"    value={stats.proyectosTotales}  icon={Briefcase}   color="primary" />
        <StatCard title="Proyectos Activos"  value={stats.proyectosActivos}  icon={Activity}    color="success" />
        <StatCard title="Tareas Pendientes"  value={stats.tareasPendientes}  icon={CheckSquare} color="warning" />
        <StatCard title="Tareas Completadas" value={stats.tareasCompletadas} icon={CheckSquare} color="success" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Clientes"        value={stats.clientesTotal}      icon={Users}    color="info" />
        <StatCard title="Personal Activo" value={stats.trabajadoresTotal}  icon={UserCog}  color="primary" />
        <StatCard title="Asistencias Hoy" value={stats.asistenciasHoy}     icon={Clock}    color="success" />
        {stats.presupuestoTotal !== undefined ? (
          <StatCard title="Presupuesto Total" value={`S/. ${stats.presupuestoTotal.toLocaleString()}`} icon={DollarSign} color="info" />
        ) : (
          <StatCard title="Capacitaciones" value={stats.capacitacionesTotal} icon={BookOpen} color="info" />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${tc.cardShadow} p-6`}>
          <h3 className={`text-lg font-bold ${tc.textHeading} mb-4`}>Proyectos por Estado</h3>
          <div className="space-y-2">
            {stats.proyectosPorEstado.map((item, index) => (
              <div key={item.name} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} />
                <span className={`text-sm ${tc.textMuted}`}>{item.name}: <strong className={tc.textPrimary}>{item.value}</strong></span>
              </div>
            ))}
          </div>
        </div>

        <div className={`${tc.cardShadow} p-6`}>
          <h3 className={`text-lg font-bold ${tc.textHeading} mb-4`}>Actividad Mensual de Tareas</h3>
          {stats.tareasPorMes.length === 0 ? (
            <p className={`text-sm ${tc.textMuted}`}>Sin tareas registradas en el periodo.</p>
          ) : (
            <div className="space-y-2">
              {stats.tareasPorMes.map((m) => (
                <div key={m.mes} className="flex items-center gap-2">
                  <span className={`text-sm ${tc.textMuted} w-10`}>{m.mes}</span>
                  <div className="flex-1 bg-light-surface-2 dark:bg-codaini-navy rounded-full h-2">
                    <div className="bg-light-accent dark:bg-codaini-cyan h-2 rounded-full" style={{ width: `${Math.min((m.tareas / 20) * 100, 100)}%` }} />
                  </div>
                  <span className={`text-xs ${tc.textMuted} w-8 text-right`}>{m.tareas}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={`${tc.cardShadow} p-6`}>
        <h3 className={`text-lg font-bold ${tc.textHeading} mb-4`}>Resumen Operativo</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {stats.actividadReciente.map((item, i) => {
            const IconComponent = iconMap[item.icon] || Activity;
            return (
              <div key={i} className={`flex items-start space-x-3 p-3 rounded-lg ${tc.hoverCard}`}>
                <div className={`p-2 rounded-lg flex-shrink-0 ${item.bg}`}>
                  <IconComponent className={`w-4 h-4 ${item.color}`} />
                </div>
                <div>
                  <p className={`text-sm font-medium ${tc.textPrimary}`}>{item.title}</p>
                  <p className={`text-xs mt-0.5 ${tc.textMuted}`}>{item.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
