import React from 'react';
import { Link, useLocation, Location } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  CheckSquare,
  UserCog,
  Clock,
  BookOpen,
  Bell,
  BarChart3,
  Settings,
  LogOut,
  X,
  MessageSquare,
  DollarSign,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ui/Avatar';
import { tc } from '../../utils/themeClasses';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  permissions?: string[];
}

interface ContentProps {
  isDark: boolean;
  user: ReturnType<typeof useAuth>['user'];
  location: Location;
  onClose: () => void;
  filteredMenuItems: MenuItem[];
  handleLogout: () => void;
}

const SidebarContent: React.FC<ContentProps> = ({
  isDark, user, location, onClose, filteredMenuItems, handleLogout,
}) => (
  <>
    <div className={`p-5 border-b ${tc.border} shrink-0`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <img
            src={isDark ? '/logo_codaini(darkMODE).png' : '/logo_codaini.png'}
            alt="Logo CODAINI"
            className="w-10 h-10 object-contain transition-opacity duration-300"
          />
          <div>
            <h1 className="text-xl font-bold text-light-accent dark:text-codaini-cyan">
              CODAINI
            </h1>
            <p className={`text-xs ${tc.textMuted}`}>Sistema de Gestión</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className={`lg:hidden ${tc.navIconBtn} p-2`}
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>

    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
      {filteredMenuItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onClose}
            className={`
              flex items-center space-x-3 px-4 py-2.5 rounded-lg
              transition-all duration-200 group
              ${isActive
                ? `${tc.sidebarActive} shadow-sm`
                : `${tc.sidebarItem}`
              }
            `}
          >
            <span className={`flex-shrink-0 ${isActive ? '' : 'opacity-70 group-hover:opacity-100'}`}>
              {item.icon}
            </span>
            <span className="text-sm font-medium">{item.label}</span>
            {isActive && (
              <span className="ml-auto w-1.5 h-1.5 rounded-full bg-current opacity-80" />
            )}
          </Link>
        );
      })}
    </nav>

    <div className={`p-4 border-t ${tc.border} space-y-1 shrink-0`}>
      <Link
        to="/perfil"
        onClick={onClose}
        className={`flex items-center space-x-3 p-3 rounded-lg ${tc.hoverSurface} transition-colors`}
      >
        <Avatar src={user?.fotoPerfil} iniciales={user?.iniciales} size="md" />
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold ${tc.textPrimary} truncate`}>
            {user?.nombre} {user?.apellidos}
          </p>
          <p className="text-xs text-light-accent dark:text-codaini-cyan truncate font-medium">
            {user?.rolNombre || user?.rol}
          </p>
        </div>
      </Link>
      <button
        onClick={handleLogout}
        className="flex items-center space-x-3 px-4 py-2.5 w-full rounded-lg text-sm text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors"
      >
        <LogOut className="w-4 h-4 flex-shrink-0" />
        <span>Cerrar sesión</span>
      </button>
    </div>
  </>
);

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user, logout, canAny } = useAuth();
  const { isDark } = useTheme();
  const location = useLocation();

  const isCliente = user?.rolCodigo === 'cliente' || user?.rol === 'Cliente';

  const menuItems: MenuItem[] = [
    { path: '/dashboard',      label: 'Dashboard',                         icon: <LayoutDashboard className="w-5 h-5" />, permissions: ['dashboard.ver'] },
    { path: '/clientes',       label: 'Clientes',                          icon: <Users className="w-5 h-5" />,           permissions: ['clientes.ver'] },
    { path: '/comercial',      label: isCliente ? 'Mis Solicitudes' : 'Comercial y Ventas', icon: <TrendingUp className="w-5 h-5" />, permissions: ['comercial.ver'] },
    { path: '/proyectos',      label: isCliente ? 'Mis Proyectos' : 'Proyectos',            icon: <Briefcase className="w-5 h-5" />,  permissions: ['proyectos.ver_todos', 'proyectos.ver_propios'] },
    { path: '/tareas',         label: isCliente ? 'Avances y Entregas' : 'Tareas SCRUM',    icon: <CheckSquare className="w-5 h-5" />,permissions: ['tareas.ver_todas', 'tareas.ver_propias'] },
    { path: '/finanzas',       label: 'Contabilidad',                      icon: <DollarSign className="w-5 h-5" />,      permissions: ['finanzas.ver'] },
    { path: '/usuarios',       label: 'Usuarios',                          icon: <UserCog className="w-5 h-5" />,         permissions: ['usuarios.ver'] },
    { path: '/trabajadores',   label: 'Personal / RR.HH.',                 icon: <Users className="w-5 h-5" />,           permissions: ['trabajadores.ver'] },
    { path: '/asistencias',    label: 'Asistencias',                       icon: <Clock className="w-5 h-5" />,           permissions: ['asistencias.ver_todas', 'asistencias.ver_propias'] },
    { path: '/capacitaciones', label: 'Capacitaciones',                    icon: <BookOpen className="w-5 h-5" />,        permissions: ['capacitaciones.ver'] },
    { path: '/recordatorios',  label: 'Recordatorios',                     icon: <Bell className="w-5 h-5" /> },
    { path: '/mensajeria',     label: 'Mensajería',                        icon: <MessageSquare className="w-5 h-5" /> },
    { path: '/reportes',       label: 'Reportes',                          icon: <BarChart3 className="w-5 h-5" />,       permissions: ['reportes.ver'] },
    { path: '/auditoria',      label: 'Auditoría',                         icon: <ShieldCheck className="w-5 h-5" />,     permissions: ['auditoria.ver'] },
    { path: '/configuracion',  label: 'Configuración',                     icon: <Settings className="w-5 h-5" /> },
  ];

  const filteredMenuItems = menuItems.filter((item) =>
    !item.permissions || canAny(item.permissions)
  );

  const handleLogout = () => {
    logout();
    onClose();
  };

  const contentProps: ContentProps = {
    isDark, user, location, onClose, filteredMenuItems, handleLogout,
  };

  return (
    <>
      <aside className={`
        hidden lg:flex lg:flex-col lg:w-72 lg:min-h-screen lg:h-screen lg:sticky lg:top-0 lg:shrink-0
        ${tc.sidebarBg} border-r ${tc.border}
      `}>
        <SidebarContent {...contentProps} />
      </aside>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
              onClick={onClose}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 220 }}
              className={`
                fixed top-0 left-0 h-screen w-72 z-50 flex flex-col
                ${tc.sidebarBg} border-r ${tc.border} shadow-2xl dark:shadow-codaini
              `}
            >
              <SidebarContent {...contentProps} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
