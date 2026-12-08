import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Usuario, RolInfo, Cliente } from '../types';
import { usuariosService, rolesService, clientesService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';
import SearchBar from '../components/ui/SearchBar';
import Avatar from '../components/ui/Avatar';
import DataTable from '../components/tables/DataTable';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';
import { tc } from '../utils/themeClasses';
import { useTheme } from '../context/ThemeContext';
import {
  UserPlus, User, Mail, Phone, Lock, Eye, EyeOff,
  HardHat, Trash2, UserCheck, UserX, Edit,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { getSwalConfig, getSwalDeleteConfig } from '../utils/swalTheme';

interface UsuarioFormState {
  nombre: string;
  apellidos: string;
  email: string;
  telefono: string;
  password: string;
  confirmarPassword: string;
  rolId: string;
  cargo: string;
  area: string;
  clienteId: string;
}

const defaultForm: UsuarioFormState = {
  nombre: '', apellidos: '', email: '', telefono: '',
  password: '', confirmarPassword: '', rolId: '',
  cargo: '', area: '', clienteId: '',
};

const Usuarios: React.FC = () => {
  const { isDark } = useTheme();
  const { user: currentUser, can } = useAuth();
  const canCreate = can('usuarios.crear');
  const canEdit = can('usuarios.editar');
  const canDelete = can('usuarios.eliminar');
  const isGerenteGeneral = currentUser?.rolCodigo === 'gerente_general' || currentUser?.rol === 'Administrador';

  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<Usuario | null>(null);
  const [form, setForm] = useState<UsuarioFormState>(defaultForm);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [roles, setRoles] = useState<RolInfo[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [filtered, setFiltered] = useState<Usuario[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [uRes, rRes, cRes] = await Promise.allSettled([
        usuariosService.getAll(),
        rolesService.getAll(),
        clientesService.getAll(),
      ]);
      if (uRes.status === 'fulfilled') {
        setUsuarios(uRes.value);
        setFiltered(uRes.value);
      }
      if (rRes.status === 'fulfilled') setRoles(rRes.value);
      if (cRes.status === 'fulfilled') setClientes(cRes.value);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const f = usuarios.filter(
      (u) =>
        u.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.apellidos || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.rolNombre || u.rol).toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFiltered(f);
  }, [searchTerm, usuarios]);

  const selectedRole = roles.find((r) => String(r.id) === form.rolId);
  const availableRoles = isGerenteGeneral ? roles : roles.filter((r) => r.codigo !== 'gerente_general');

  const abrirNuevo = () => {
    setEditando(null);
    setForm({ ...defaultForm, rolId: availableRoles[0] ? String(availableRoles[0].id) : '' });
    setModalOpen(true);
  };

  const abrirEditar = (u: Usuario) => {
    setEditando(u);
    setForm({
      nombre: u.nombre,
      apellidos: u.apellidos || '',
      email: u.email,
      telefono: u.telefono || '',
      password: '',
      confirmarPassword: '',
      rolId: u.rolId ? String(u.rolId) : '',
      cargo: u.cargo || '',
      area: u.area || '',
      clienteId: u.clienteId || '',
    });
    setModalOpen(true);
  };

  const handleGuardar = async () => {
    const cfg = getSwalConfig(isDark);
    if (!form.nombre.trim()) {
      return Swal.fire({ ...cfg, icon: 'warning', title: 'Nombre requerido' });
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      return Swal.fire({ ...cfg, icon: 'warning', title: 'Email inválido' });
    }
    if (!form.rolId) {
      return Swal.fire({ ...cfg, icon: 'warning', title: 'Perfil requerido', text: 'Selecciona uno de los 7 perfiles RBAC.' });
    }
    if (!editando && form.password.length < 6) {
      return Swal.fire({ ...cfg, icon: 'warning', title: 'Contraseña corta', text: 'Mínimo 6 caracteres.' });
    }
    if (form.password && form.password !== form.confirmarPassword) {
      return Swal.fire({ ...cfg, icon: 'error', title: 'Las contraseñas no coinciden' });
    }

    const payload: Record<string, unknown> = {
      nombre: form.nombre.trim(),
      apellidos: form.apellidos.trim(),
      email: form.email.trim().toLowerCase(),
      telefono: form.telefono.trim(),
      rol_id: Number(form.rolId),
      cargo: form.cargo.trim() || null,
      area: form.area.trim() || null,
      cliente_id: selectedRole?.tipo === 'cliente' && form.clienteId ? Number(form.clienteId) : null,
    };
    if (form.password) {
      payload.password = form.password;
    }

    try {
      if (editando) {
        const updated = await usuariosService.update(editando.id, payload);
        setUsuarios((prev) => prev.map((item) => (item.id === editando.id ? updated : item)));
        Swal.fire({ ...cfg, icon: 'success', title: 'Usuario actualizado', timer: 1800, showConfirmButton: false });
      } else {
        const nuevo = await usuariosService.create(payload);
        setUsuarios((prev) => [nuevo, ...prev]);
        Swal.fire({ ...cfg, icon: 'success', title: 'Usuario creado', timer: 1800, showConfirmButton: false });
      }
      setModalOpen(false);
      setForm(defaultForm);
      setEditando(null);
    } catch {
      Swal.fire({ ...cfg, icon: 'error', title: 'Error', text: 'No se pudo guardar el usuario en el servidor.' });
    }
  };

  const handleToggleEstado = async (u: Usuario) => {
    const nuevoEstado = u.estado === 'Activo' ? 'Inactivo' : 'Activo';
    try {
      const updated = await usuariosService.update(u.id, { estado: nuevoEstado });
      setUsuarios((prev) => prev.map((item) => (item.id === u.id ? updated : item)));
      Swal.fire({
        ...getSwalConfig(isDark),
        icon: 'success',
        title: 'Estado actualizado',
        text: `El usuario ahora está ${nuevoEstado}.`,
        timer: 1500,
        showConfirmButton: false,
      });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo actualizar el estado.' });
    }
  };

  const handleDelete = (u: Usuario) => {
    Swal.fire({
      ...getSwalDeleteConfig(isDark),
      title: '¿Eliminar usuario?',
      text: `Se eliminará a ${u.nombre} del sistema.`,
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await usuariosService.delete(u.id);
          setUsuarios((prev) => prev.filter((item) => item.id !== u.id));
          Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Usuario eliminado', timer: 1500, showConfirmButton: false });
        } catch {
          Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo eliminar el usuario.' });
        }
      }
    });
  };

  const columns = [
    {
      header: 'Usuario',
      accessor: (u: Usuario) => (
        <div className="flex items-center space-x-3">
          <Avatar src={u.fotoPerfil} iniciales={u.iniciales} size="sm" />
          <div>
            <p className={`font-medium text-sm ${tc.textPrimary}`}>{u.nombre} {u.apellidos || ''}</p>
            <p className={`text-xs ${tc.textMuted}`}>{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: 'Perfil RBAC',
      accessor: (u: Usuario) => (
        <div>
          <Badge variant={u.rol === 'Administrador' ? 'success' : u.rol === 'Trabajador' ? 'info' : 'default'}>
            {u.rolNombre || u.rol}
          </Badge>
          {u.cargo && <p className={`text-xs mt-0.5 ${tc.textMuted}`}>{u.cargo}</p>}
        </div>
      ),
    },
    { header: 'Teléfono', accessor: 'telefono' as keyof Usuario },
    {
      header: 'Estado',
      accessor: (u: Usuario) => (
        <Badge variant={u.estado === 'Activo' ? 'success' : 'danger'} dot>{u.estado}</Badge>
      ),
    },
    {
      header: 'Acciones',
      accessor: (u: Usuario) => (
        <div className="flex items-center space-x-1">
          {canEdit && (
            <>
              <button onClick={() => abrirEditar(u)} className="p-1.5 rounded text-blue-500 hover:bg-blue-500/10" title="Editar usuario">
                <Edit className="w-4 h-4" />
              </button>
              <button onClick={() => void handleToggleEstado(u)} className="p-1.5 rounded hover:bg-light-surface-2 dark:hover:bg-codaini-navy" title={u.estado === 'Activo' ? 'Desactivar' : 'Activar'}>
                {u.estado === 'Activo' ? <UserX className="w-4 h-4 text-amber-500" /> : <UserCheck className="w-4 h-4 text-emerald-500" />}
              </button>
            </>
          )}
          {canDelete && (
            <button onClick={() => handleDelete(u)} className="p-1.5 rounded text-red-500 hover:bg-red-500/10" title="Eliminar usuario">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  if (isLoading) return <Loading text="Cargando usuarios..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Usuarios y Perfiles</h1>
          <p className={`mt-1 ${tc.textMuted}`}>Gestión de los 7 perfiles de acceso del sistema</p>
        </div>
        {canCreate && (
          <Button variant="primary" icon={<UserPlus className="w-4 h-4" />} onClick={abrirNuevo}>
            Nuevo Usuario
          </Button>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`${tc.cardShadow} p-6`}>
        <div className="mb-5">
          <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Buscar por nombre, email o perfil..." />
        </div>
        <DataTable columns={columns} data={filtered} />
      </motion.div>

      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setForm(defaultForm); setEditando(null); }}
        title={editando ? 'Editar Usuario' : 'Crear Nuevo Usuario'}
        subtitle="Asigna uno de los 7 perfiles RBAC y guarda los cambios en base de datos"
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className={tc.inputLabel}>Perfil de Acceso (RBAC) *</label>
            <select
              value={form.rolId}
              onChange={(e) => setForm((prev) => ({ ...prev, rolId: e.target.value }))}
              className={tc.input}
            >
              <option value="">-- Seleccionar Perfil --</option>
              {availableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre} ({r.tipo === 'admin' ? 'Administrador' : r.tipo === 'cliente' ? 'Externo' : 'Interno'})
                </option>
              ))}
            </select>
            {selectedRole?.descripcion && (
              <p className={`text-xs mt-1 ${tc.textMuted}`}>{selectedRole.descripcion}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Nombre *</label>
              <div className="relative">
                <User className={`w-4 h-4 ${tc.textMuted} absolute left-3 top-3`} />
                <input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className={`${tc.input} pl-9`} placeholder="Juan" />
              </div>
            </div>
            <div>
              <label className={tc.inputLabel}>Apellidos</label>
              <input type="text" value={form.apellidos} onChange={(e) => setForm({ ...form, apellidos: e.target.value })} className={tc.input} placeholder="Pérez García" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Correo electrónico *</label>
              <div className="relative">
                <Mail className={`w-4 h-4 ${tc.textMuted} absolute left-3 top-3`} />
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={`${tc.input} pl-9`} placeholder="usuario@codaini.com" />
              </div>
            </div>
            <div>
              <label className={tc.inputLabel}>Teléfono</label>
              <div className="relative">
                <Phone className={`w-4 h-4 ${tc.textMuted} absolute left-3 top-3`} />
                <input type="text" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className={`${tc.input} pl-9`} placeholder="+51 999 999 999" />
              </div>
            </div>
          </div>

          {selectedRole?.tipo === 'cliente' ? (
            <div>
              <label className={tc.inputLabel}>Empresa Cliente Asociada</label>
              <select value={form.clienteId} onChange={(e) => setForm({ ...form, clienteId: e.target.value })} className={tc.input}>
                <option value="">-- Vincular empresa cliente --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.empresa} ({c.ruc})</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={tc.inputLabel}>Cargo</label>
                <div className="relative">
                  <HardHat className={`w-4 h-4 ${tc.textMuted} absolute left-3 top-3`} />
                  <input type="text" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} className={`${tc.input} pl-9`} placeholder="Ej: Desarrollador Full Stack" />
                </div>
              </div>
              <div>
                <label className={tc.inputLabel}>Área</label>
                <input type="text" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className={tc.input} placeholder="Ej: Tecnología / RR.HH. / Finanzas" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Contraseña {editando ? '(dejar vacío para no cambiar)' : '*'}</label>
              <div className="relative">
                <Lock className={`w-4 h-4 ${tc.textMuted} absolute left-3 top-3`} />
                <input type={showPass ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${tc.input} pl-9 pr-9`} placeholder="Mínimo 6 caracteres" />
                <button type="button" onClick={() => setShowPass(!showPass)} className={`absolute right-3 top-3 ${tc.textMuted}`}>
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className={tc.inputLabel}>Confirmar contraseña {editando ? '' : '*'}</label>
              <div className="relative">
                <Lock className={`w-4 h-4 ${tc.textMuted} absolute left-3 top-3`} />
                <input type={showConfirm ? 'text' : 'password'} value={form.confirmarPassword} onChange={(e) => setForm({ ...form, confirmarPassword: e.target.value })} className={`${tc.input} pl-9 pr-9`} placeholder="Repite la contraseña" />
                <button type="button" onClick={() => setShowConfirm(!showConfirm)} className={`absolute right-3 top-3 ${tc.textMuted}`}>
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-light-border dark:border-codaini-border">
            <Button variant="secondary" onClick={() => { setModalOpen(false); setForm(defaultForm); setEditando(null); }}>Cancelar</Button>
            <Button variant="primary" onClick={handleGuardar}>{editando ? 'Guardar Cambios' : 'Crear Usuario'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Usuarios;
