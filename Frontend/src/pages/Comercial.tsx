import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Plus, Briefcase, Trash2, Edit } from 'lucide-react';
import { SolicitudComercial, Cliente } from '../types';
import { comercialService, clientesService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { tc } from '../utils/themeClasses';
import { getSwalConfig, getSwalDeleteConfig } from '../utils/swalTheme';
import Swal from 'sweetalert2';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';

const estadoBadge = (estado: SolicitudComercial['estado']) => {
  if (estado === 'Aprobada') return 'success';
  if (estado === 'Rechazada') return 'danger';
  if (estado === 'Propuesta Enviada') return 'info';
  return 'warning';
};

const Comercial: React.FC = () => {
  const { user, can } = useAuth();
  const { isDark } = useTheme();
  const isCliente = user?.rolCodigo === 'cliente' || user?.rol === 'Cliente';
  const canManage = can('comercial.gestionar');

  const [solicitudes, setSolicitudes] = useState<SolicitudComercial[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<SolicitudComercial | null>(null);

  const [form, setForm] = useState({
    cliente_id: '',
    titulo: '',
    descripcion: '',
    monto_estimado: '',
    estado: 'Nueva',
  });

  const fetchData = useCallback(async () => {
    try {
      const [solRes, cliRes] = await Promise.allSettled([
        comercialService.getSolicitudes(),
        clientesService.getAll(),
      ]);
      if (solRes.status === 'fulfilled') setSolicitudes(solRes.value);
      if (cliRes.status === 'fulfilled') setClientes(cliRes.value);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const abrirNuevo = () => {
    setEditando(null);
    setForm({ cliente_id: '', titulo: '', descripcion: '', monto_estimado: '', estado: 'Nueva' });
    setModalOpen(true);
  };

  const abrirEditar = (s: SolicitudComercial) => {
    setEditando(s);
    setForm({
      cliente_id: s.clienteId || '',
      titulo: s.titulo,
      descripcion: s.descripcion,
      monto_estimado: s.montoEstimado !== undefined ? String(s.montoEstimado) : '',
      estado: s.estado,
    });
    setModalOpen(true);
  };

  const handleGuardar = async () => {
    if (!form.titulo.trim()) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Título requerido' });
      return;
    }
    try {
      if (editando) {
        await comercialService.updateSolicitud(editando.id, {
          cliente_id: form.cliente_id ? Number(form.cliente_id) : null,
          titulo: form.titulo.trim(),
          descripcion: form.descripcion.trim(),
          monto_estimado: form.monto_estimado ? Number(form.monto_estimado) : null,
          estado: form.estado,
        });
      } else {
        await comercialService.createSolicitud({
          cliente_id: form.cliente_id ? Number(form.cliente_id) : null,
          titulo: form.titulo.trim(),
          descripcion: form.descripcion.trim(),
          monto_estimado: form.monto_estimado ? Number(form.monto_estimado) : null,
          estado: form.estado,
        });
      }
      setModalOpen(false);
      await fetchData();
      Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Guardado', timer: 1600, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo guardar la solicitud.' });
    }
  };

  const handleEliminar = (s: SolicitudComercial) => {
    Swal.fire({
      ...getSwalDeleteConfig(isDark),
      title: '¿Eliminar solicitud?',
      text: s.titulo,
    }).then(async (res) => {
      if (res.isConfirmed) {
        await comercialService.deleteSolicitud(s.id);
        await fetchData();
      }
    });
  };

  if (isLoading) return <Loading text="Cargando solicitudes comerciales..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>
            {isCliente ? 'Mis Solicitudes' : 'Gestión Comercial y Requerimientos'}
          </h1>
          <p className={`mt-1 ${tc.textMuted}`}>
            {isCliente ? 'Seguimiento de tus requerimientos y propuestas' : 'Seguimiento comercial de oportunidades y requerimientos de clientes'}
          </p>
        </div>
        {canManage && (
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={abrirNuevo}>
            Nueva Solicitud
          </Button>
        )}
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {solicitudes.map((s) => (
          <motion.div key={s.id} whileHover={{ y: -3 }} className={`${tc.card} p-6`}>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-light-accent dark:text-codaini-cyan" />
                <h3 className={`font-bold ${tc.textPrimary}`}>{s.titulo}</h3>
              </div>
              <Badge variant={estadoBadge(s.estado)} dot>{s.estado}</Badge>
            </div>
            <p className={`text-sm ${tc.textMuted} mb-4`}>{s.descripcion || 'Sin descripción adicional.'}</p>
            <div className={`text-xs space-y-1 ${tc.textMuted}`}>
              <p><strong className={tc.textPrimary}>Cliente:</strong> {s.clienteNombre || 'Mi empresa'}</p>
              {s.montoEstimado !== undefined && (
                <p><strong className={tc.textPrimary}>Inversión estimada:</strong> S/. {s.montoEstimado.toLocaleString()}</p>
              )}
            </div>
            {canManage && !isCliente && (
              <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-light-border dark:border-codaini-border">
                <button onClick={() => abrirEditar(s)} className="p-1.5 rounded text-blue-500 hover:bg-blue-500/10" title="Editar">
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => handleEliminar(s)} className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10" title="Eliminar">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </motion.div>
        ))}
        {solicitudes.length === 0 && (
          <div className={`col-span-2 ${tc.cardShadow} p-12 text-center ${tc.textMuted}`}>
            No hay solicitudes comerciales registradas.
          </div>
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editando ? 'Actualizar Solicitud' : 'Nueva Solicitud Comercial'}>
        <div className="space-y-4">
          {!isCliente && clientes.length > 0 && (
            <div>
              <label className={tc.inputLabel}>Cliente</label>
              <select value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: e.target.value })} className={tc.input}>
                <option value="">-- Seleccionar Cliente --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.empresa}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className={tc.inputLabel}>Título del requerimiento *</label>
            <input type="text" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={tc.input} placeholder="Ej. Módulo de reportes personalizados" />
          </div>
          <div>
            <label className={tc.inputLabel}>Descripción</label>
            <textarea value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} className={`${tc.input} min-h-[80px]`} />
          </div>
          {!isCliente && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={tc.inputLabel}>Monto Estimado (S/.)</label>
                <input type="number" value={form.monto_estimado} onChange={(e) => setForm({ ...form, monto_estimado: e.target.value })} className={tc.input} />
              </div>
              <div>
                <label className={tc.inputLabel}>Estado</label>
                <select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} className={tc.input}>
                  <option value="Nueva">Nueva</option>
                  <option value="En Evaluación">En Evaluación</option>
                  <option value="Propuesta Enviada">Propuesta Enviada</option>
                  <option value="Aprobada">Aprobada</option>
                  <option value="Rechazada">Rechazada</option>
                </select>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleGuardar}>Guardar</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Comercial;
