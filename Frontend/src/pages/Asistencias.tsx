import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Asistencia, Trabajador } from '../types';
import { asistenciasService, trabajadoresService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';
import DataTable from '../components/tables/DataTable';
import Button from '../components/ui/Button';
import SearchBar from '../components/ui/SearchBar';
import Modal from '../components/ui/Modal';
import Loading from '../components/ui/Loading';
import Swal from 'sweetalert2';
import { getSwalConfig, getSwalSuccessConfig } from '../utils/swalTheme';
import { tc } from '../utils/themeClasses';
import { useTheme } from '../context/ThemeContext';
import { Calendar, Clock, Plus } from 'lucide-react';

const Asistencias: React.FC = () => {
  const { isDark } = useTheme();
  const { can } = useAuth();
  const canMark = can('asistencias.marcar');
  const canManage = can('asistencias.gestionar');

  const [asistencias, setAsistencias] = useState<Asistencia[]>([]);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [filtered, setFiltered] = useState<Asistencia[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [manualForm, setManualForm] = useState({
    usuario_id: '',
    fecha: new Date().toISOString().split('T')[0],
    hora_entrada: '09:00',
    hora_salida: '',
    estado: 'Presente',
    observaciones: '',
  });

  const fetchAsistencias = useCallback(async () => {
    try {
      const [aRes, tRes] = await Promise.allSettled([
        asistenciasService.getAll(),
        canManage ? trabajadoresService.getAll() : Promise.resolve([]),
      ]);
      if (aRes.status === 'fulfilled') {
        setAsistencias(aRes.value);
        setFiltered(aRes.value);
      }
      if (tRes.status === 'fulfilled') {
        setTrabajadores(tRes.value);
      }
    } finally {
      setIsLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void fetchAsistencias();
  }, [fetchAsistencias]);

  useEffect(() => {
    const f = asistencias.filter(
      (a) =>
        a.trabajador.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.fecha.includes(searchTerm) ||
        a.estado.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFiltered(f);
  }, [searchTerm, asistencias]);

  const handleMarcarEntrada = async () => {
    try {
      await asistenciasService.marcarEntrada();
      Swal.fire({ ...getSwalSuccessConfig(isDark), title: 'Entrada registrada', text: 'Tu hora de entrada ha sido registrada' });
      await fetchAsistencias();
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo registrar la entrada' });
    }
  };

  const handleMarcarSalida = async () => {
    try {
      await asistenciasService.marcarSalida();
      Swal.fire({ ...getSwalSuccessConfig(isDark), title: 'Salida registrada', text: 'Tu hora de salida ha sido registrada' });
      await fetchAsistencias();
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo registrar la salida' });
    }
  };

  const handleGuardarManual = async () => {
    if (!manualForm.usuario_id) {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'warning', title: 'Selecciona un trabajador' });
      return;
    }
    try {
      await asistenciasService.registrarManual({
        usuario_id: Number(manualForm.usuario_id),
        fecha: manualForm.fecha,
        hora_entrada: manualForm.hora_entrada,
        hora_salida: manualForm.hora_salida || undefined,
        estado: manualForm.estado,
        observaciones: manualForm.observaciones || undefined,
      });
      setModalOpen(false);
      await fetchAsistencias();
      Swal.fire({ ...getSwalSuccessConfig(isDark), title: 'Asistencia registrada', timer: 1600, showConfirmButton: false });
    } catch {
      Swal.fire({ ...getSwalConfig(isDark), icon: 'error', title: 'Error', text: 'No se pudo guardar el registro.' });
    }
  };

  const columns = [
    { header: 'Trabajador',   accessor: 'trabajador'  as keyof Asistencia },
    { header: 'Fecha',        accessor: 'fecha'       as keyof Asistencia },
    { header: 'Hora Entrada', accessor: 'horaEntrada' as keyof Asistencia },
    { header: 'Hora Salida',  accessor: (a: Asistencia) => a.horaSalida || '—' },
    {
      header: 'Estado',
      accessor: (a: Asistencia) => (
        <Badge
          variant={a.estado === 'Presente' ? 'success' : a.estado === 'Tarde' || a.estado === 'Tardanza' ? 'warning' : 'danger'}
          dot
        >
          {a.estado}
        </Badge>
      ),
    },
  ];

  if (isLoading) return <Loading text="Cargando asistencias..." fullPage />;

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Asistencias</h1>
          <p className={`mt-1 ${tc.textMuted}`}>
            {canManage ? 'Supervisión general y registro diario' : 'Tu control de asistencia diaria'}
          </p>
        </div>
        {canManage && (
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
            Registrar Asistencia
          </Button>
        )}
      </motion.div>

      {canMark && (
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <Button variant="success" icon={<Clock className="w-4 h-4" />} onClick={handleMarcarEntrada}>
            Marcar Entrada
          </Button>
          <Button variant="secondary" icon={<Calendar className="w-4 h-4" />} onClick={handleMarcarSalida}>
            Marcar Salida
          </Button>
        </div>
      )}

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className={`${tc.cardShadow} p-6`}>
        <div className="mb-5">
          <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Buscar por trabajador, fecha o estado..." />
        </div>
        <DataTable columns={columns} data={filtered} />
      </motion.div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Registro Manual de Asistencia (RR.HH.)">
        <div className="space-y-4">
          <div>
            <label className={tc.inputLabel}>Trabajador *</label>
            <select value={manualForm.usuario_id} onChange={(e) => setManualForm({ ...manualForm, usuario_id: e.target.value })} className={tc.input}>
              <option value="">-- Seleccionar --</option>
              {trabajadores.map((t) => (
                <option key={t.id} value={t.id}>{t.nombre} {t.apellidos || ''} ({t.rolNombre || t.rol})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Fecha</label>
              <input type="date" value={manualForm.fecha} onChange={(e) => setManualForm({ ...manualForm, fecha: e.target.value })} className={tc.input} />
            </div>
            <div>
              <label className={tc.inputLabel}>Estado</label>
              <select value={manualForm.estado} onChange={(e) => setManualForm({ ...manualForm, estado: e.target.value })} className={tc.input}>
                <option value="Presente">Presente</option>
                <option value="Tarde">Tarde</option>
                <option value="Ausente">Ausente</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={tc.inputLabel}>Hora Entrada</label>
              <input type="time" value={manualForm.hora_entrada} onChange={(e) => setManualForm({ ...manualForm, hora_entrada: e.target.value })} className={tc.input} />
            </div>
            <div>
              <label className={tc.inputLabel}>Hora Salida</label>
              <input type="time" value={manualForm.hora_salida} onChange={(e) => setManualForm({ ...manualForm, hora_salida: e.target.value })} className={tc.input} />
            </div>
          </div>
          <div>
            <label className={tc.inputLabel}>Observaciones</label>
            <input type="text" value={manualForm.observaciones} onChange={(e) => setManualForm({ ...manualForm, observaciones: e.target.value })} className={tc.input} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleGuardarManual}>Guardar</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Asistencias;
