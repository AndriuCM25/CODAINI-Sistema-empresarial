import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, TrendingUp, TrendingDown, Clock, Plus, Trash2, CheckCircle } from 'lucide-react';
import { MovimientoFinanciero, ResumenFinanciero, Proyecto } from '../types';
import { finanzasService, proyectosService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { tc } from '../utils/themeClasses';
import { getSwalConfig, getSwalDeleteConfig } from '../utils/swalTheme';
import Swal from 'sweetalert2';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';
import StatCard from '../components/dashboard/StatCard';

const Finanzas: React.FC = () => {
  const { can } = useAuth();
  const { isDark } = useTheme();
  const canManage = can('finanzas.gestionar');

  const [movimientos, setMovimientos] = useState<MovimientoFinanciero[]>([]);
  const [resumen, setResumen] = useState<ResumenFinanciero>({
    totalIngresos: 0, totalEgresos: 0, balanceNeto: 0, porCobrar: 0, presupuestoTotal: 0,
  });
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [filtroTipo, setFiltroTipo] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    proyecto_id: '',
    tipo: 'Ingreso',
    categoria: 'Facturación Proyecto',
    descripcion: '',
    monto: '',
    fecha: new Date().toISOString().split('T')[0],
    estado: 'Pagado',
  });

  const fetchData = useCallback(async () => {
    try {
      const [finData, proyData] = await Promise.allSettled([
        finanzasService.getAll(),
        proyectosService.getAll(),
      ]);
      if (finData.status === 'fulfilled') {
        setMovimientos(finData.value.movimientos);
        setResumen(finData.value.resumen);
      }
      if (proyData.status === 'fulfilled') {
        setProyectos(proyData.value);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleCrear = async () => {
    if (!form.descripcion.trim() || !form.categoria.trim() || Number(form.monto) <= 0) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Datos incompletos', text: 'Completa categoría, descripción y monto mayor a 0.' });
      return;
    }
    try {
      await finanzasService.create({
        proyecto_id: form.proyecto_id ? Number(form.proyecto_id) : null,
        tipo: form.tipo,
        categoria: form.categoria.trim(),
        descripcion: form.descripcion.trim(),
        monto: Number(form.monto),
        fecha: form.fecha,
        estado: form.estado,
      });
      setModalOpen(false);
      setForm({
        proyecto_id: '', tipo: 'Ingreso', categoria: 'Facturación Proyecto',
        descripcion: '', monto: '', fecha: new Date().toISOString().split('T')[0], estado: 'Pagado',
      });
      await fetchData();
      Swal.fire({ ...getSwalConfig(isDark), icon: 'success', title: 'Movimiento registrado', timer: 1800, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo registrar el movimiento.' });
    }
  };

  const handleMarcarPagado = async (m: MovimientoFinanciero) => {
    try {
      await finanzasService.update(m.id, { estado: 'Pagado' });
      await fetchData();
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo actualizar.' });
    }
  };

  const handleEliminar = (m: MovimientoFinanciero) => {
    Swal.fire({
      ...getSwalDeleteConfig(isDark),
      title: '¿Eliminar movimiento?',
      text: `Se eliminará "${m.descripcion}".`,
    }).then(async (res) => {
      if (res.isConfirmed) {
        try {
          await finanzasService.delete(m.id);
          await fetchData();
        } catch {
          Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo eliminar.' });
        }
      }
    });
  };

  const filtered = filtroTipo ? movimientos.filter((m) => m.tipo === filtroTipo) : movimientos;

  if (isLoading) return <Loading text="Cargando módulo financiero..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Contabilidad y Finanzas</h1>
          <p className={`mt-1 ${tc.textMuted}`}>Control de ingresos, egresos y presupuestos de proyectos</p>
        </div>
        {canManage && (
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
            Nuevo Movimiento
          </Button>
        )}
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Ingresos Totales" value={`S/. ${resumen.totalIngresos.toLocaleString()}`} icon={TrendingUp} color="success" />
        <StatCard title="Egresos Totales" value={`S/. ${resumen.totalEgresos.toLocaleString()}`} icon={TrendingDown} color="danger" />
        <StatCard title="Balance Neto" value={`S/. ${resumen.balanceNeto.toLocaleString()}`} icon={DollarSign} color="primary" />
        <StatCard title="Presupuestos Proyectos" value={`S/. ${resumen.presupuestoTotal.toLocaleString()}`} icon={Clock} color="info" />
      </div>

      <div className={`${tc.cardShadow} p-6`}>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <h3 className={`text-lg font-bold ${tc.textHeading}`}>Movimientos Financieros</h3>
          <div className="flex gap-2">
            {['', 'Ingreso', 'Egreso'].map((t) => (
              <button
                key={t || 'todos'}
                onClick={() => setFiltroTipo(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filtroTipo === t
                    ? 'bg-light-accent dark:bg-codaini-cyan text-white dark:text-codaini-navy'
                    : `${tc.surface2} ${tc.textMuted} border ${tc.border}`
                }`}
              >
                {t || 'Todos'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr>
                {['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Proyecto', 'Monto', 'Estado', ...(canManage ? ['Acciones'] : [])].map((h) => (
                  <th key={h} className={`px-4 py-3 text-left ${tc.tableHead}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y ${tc.divider}`}>
              {filtered.map((m) => (
                <tr key={m.id} className={tc.tableRow}>
                  <td className={tc.tableCellMuted}>{m.fecha}</td>
                  <td className="px-4 py-3">
                    <Badge variant={m.tipo === 'Ingreso' ? 'success' : 'danger'}>{m.tipo}</Badge>
                  </td>
                  <td className={tc.tableCellMuted}>{m.categoria}</td>
                  <td className={`px-4 py-3 text-sm font-medium ${tc.textPrimary}`}>{m.descripcion}</td>
                  <td className={tc.tableCellMuted}>{m.proyectoNombre || 'General'}</td>
                  <td className={`px-4 py-3 text-sm font-bold ${m.tipo === 'Ingreso' ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {m.tipo === 'Ingreso' ? '+' : '-'} S/. {m.monto.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={m.estado === 'Pagado' ? 'success' : m.estado === 'Pendiente' ? 'warning' : 'danger'} dot>
                      {m.estado}
                    </Badge>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {m.estado === 'Pendiente' && (
                          <button onClick={() => void handleMarcarPagado(m)} title="Marcar pagado" className="p-1.5 rounded text-emerald-500 hover:bg-emerald-500/10">
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => handleEliminar(m)} title="Eliminar" className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className={`text-center py-8 text-sm ${tc.textMuted}`}>No hay movimientos registrados.</p>
          )}
        </div>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Nuevo Movimiento Financiero" size="md">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Tipo</label>
              <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} className={tc.input}>
                <option value="Ingreso">Ingreso</option>
                <option value="Egreso">Egreso</option>
              </select>
            </div>
            <div>
              <label className={tc.inputLabel}>Estado</label>
              <select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} className={tc.input}>
                <option value="Pagado">Pagado</option>
                <option value="Pendiente">Pendiente</option>
              </select>
            </div>
          </div>
          <div>
            <label className={tc.inputLabel}>Categoría *</label>
            <input type="text" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} className={tc.input} placeholder="Ej. Facturación Proyecto, Nómina, Cloud" />
          </div>
          <div>
            <label className={tc.inputLabel}>Descripción *</label>
            <input type="text" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} className={tc.input} placeholder="Detalle del ingreso o gasto" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Monto (S/.) *</label>
              <input type="number" step="0.01" value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} className={tc.input} placeholder="1500.00" />
            </div>
            <div>
              <label className={tc.inputLabel}>Fecha</label>
              <input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} className={tc.input} />
            </div>
          </div>
          <div>
            <label className={tc.inputLabel}>Proyecto (Opcional)</label>
            <select value={form.proyecto_id} onChange={(e) => setForm({ ...form, proyecto_id: e.target.value })} className={tc.input}>
              <option value="">General / Sin proyecto</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleCrear}>Guardar</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Finanzas;
