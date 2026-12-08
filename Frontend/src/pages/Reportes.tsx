import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { FileText, Download } from 'lucide-react';
import Button from '../components/ui/Button';
import Swal from 'sweetalert2';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getSwalSuccessConfig } from '../utils/swalTheme';
import { tc, getChartColors } from '../utils/themeClasses';
import { ChartTooltipProps } from '../types';
import {
  proyectosService,
  tareasService,
  asistenciasService,
  clientesService,
  finanzasService,
  dashboardService,
} from '../services/api';

const Reportes: React.FC = () => {
  const { isDark } = useTheme();
  const { can } = useAuth();
  const chart = getChartColors(isDark);
  const [chartData, setChartData] = useState<Array<{ estado: string; cantidad: number }>>([]);

  useEffect(() => {
    dashboardService.getStats()
      .then((s) => {
        setChartData(s.proyectosPorEstado.map((p) => ({ estado: p.name, cantidad: p.value })));
      })
      .catch(() => setChartData([]));
  }, []);

  const triggerCsvDownload = (filename: string, csvContent: string) => {
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownload = async (tipo: string) => {
    const dateStr = new Date().toISOString().split('T')[0];
    try {
      if (tipo === 'Proyectos') {
        const data = await proyectosService.getAll();
        const header = 'ID,Nombre,Cliente,Responsable,Estado,Progreso,Fecha Inicio,Fecha Limite,Presupuesto\n';
        const rows = data.map((p) =>
          `"${p.id}","${p.nombre.replace(/"/g, '""')}","${p.cliente}","${p.responsable}","${p.estado}","${p.progreso}%","${p.fechaInicio}","${p.fechaLimite}","${p.presupuesto ?? 0}"`
        ).join('\n');
        triggerCsvDownload(`reporte_proyectos_${dateStr}.csv`, header + rows);
      } else if (tipo === 'Tareas') {
        const data = await tareasService.getAll();
        const header = 'ID,Titulo,Proyecto,Responsable,Prioridad,Estado,Fase,Fecha Limite\n';
        const rows = data.map((t) =>
          `"${t.id}","${t.titulo.replace(/"/g, '""')}","${t.proyecto}","${t.responsable}","${t.prioridad}","${t.estado}","${t.fase || ''}","${t.fechaLimite}"`
        ).join('\n');
        triggerCsvDownload(`reporte_tareas_${dateStr}.csv`, header + rows);
      } else if (tipo === 'Asistencias') {
        const data = await asistenciasService.getAll();
        const header = 'ID,Trabajador,Fecha,Hora Entrada,Hora Salida,Estado\n';
        const rows = data.map((a) =>
          `"${a.id}","${a.trabajador}","${a.fecha}","${a.horaEntrada}","${a.horaSalida || ''}","${a.estado}"`
        ).join('\n');
        triggerCsvDownload(`reporte_asistencias_${dateStr}.csv`, header + rows);
      } else if (tipo === 'Clientes') {
        const data = await clientesService.getAll();
        const header = 'ID,Empresa,RUC,Contacto,Email,Telefono,Estado\n';
        const rows = data.map((c) =>
          `"${c.id}","${c.empresa.replace(/"/g, '""')}","${c.ruc}","${c.contacto}","${c.email}","${c.telefono}","${c.estado}"`
        ).join('\n');
        triggerCsvDownload(`reporte_clientes_${dateStr}.csv`, header + rows);
      } else if (tipo === 'Finanzas') {
        const data = await finanzasService.getAll();
        const header = 'ID,Fecha,Tipo,Categoria,Descripcion,Proyecto,Monto,Estado\n';
        const rows = data.movimientos.map((m) =>
          `"${m.id}","${m.fecha}","${m.tipo}","${m.categoria}","${m.descripcion.replace(/"/g, '""')}","${m.proyectoNombre || 'General'}","${m.monto}","${m.estado}"`
        ).join('\n');
        triggerCsvDownload(`reporte_finanzas_${dateStr}.csv`, header + rows);
      }

      Swal.fire({
        ...getSwalSuccessConfig(isDark),
        title: 'Reporte generado',
        text: `El reporte de ${tipo} ha sido descargado exitosamente.`,
        timer: 2000,
        showConfirmButton: false,
      });
    } catch {
      Swal.fire({
        ...getSwalSuccessConfig(isDark),
        icon: 'error',
        title: 'Error',
        text: `No se tienes permisos o no se pudo exportar el reporte de ${tipo}.`,
      });
    }
  };

  const CustomTooltip: React.FC<ChartTooltipProps> = ({ active, payload, label }) => {
    if (active && payload?.length) {
      return (
        <div className={`${tc.card} p-3 text-sm`}>
          <p className={`font-semibold ${tc.textPrimary} mb-1`}>{label}</p>
          {payload.map((p, i: number) => (
            <p key={i} style={{ color: p.color }}>{p.name}: {p.value}</p>
          ))}
        </div>
      );
    }
    return null;
  };

  const disponibles = [
    ...(can('proyectos.ver_todos') ? ['Proyectos'] : []),
    ...(can('tareas.ver_todas') ? ['Tareas'] : []),
    ...(can('asistencias.ver_todas') ? ['Asistencias'] : []),
    ...(can('clientes.ver') ? ['Clientes'] : []),
    ...(can('finanzas.ver') ? ['Finanzas'] : []),
  ];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className={`text-3xl font-bold ${tc.textHeading}`}>Reportes</h1>
        <p className={`mt-1 ${tc.textMuted}`}>Exportación CSV y métricas en tiempo real desde la base de datos</p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {disponibles.map((tipo, index) => (
          <motion.div key={tipo} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.08 }}
            className={`${tc.card} p-6 hover:shadow-md dark:hover:shadow-codaini transition-all`}>
            <div className="flex items-center space-x-3 mb-3">
              <div className="p-3 rounded-xl bg-light-accent/10 dark:bg-codaini-cyan/10">
                <FileText className="w-6 h-6 text-light-accent dark:text-codaini-cyan" />
              </div>
              <h3 className={`font-bold text-lg ${tc.textPrimary}`}>Reporte de {tipo}</h3>
            </div>
            <p className={`text-sm ${tc.textMuted} mb-5`}>
              Descargar reporte actualizado de {tipo.toLowerCase()} en formato CSV
            </p>
            <Button variant="primary" icon={<Download className="w-4 h-4" />} onClick={() => handleDownload(tipo)} className="w-full">
              Descargar CSV
            </Button>
          </motion.div>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className={`${tc.cardShadow} p-6`}>
        <h3 className={`text-lg font-bold ${tc.textHeading} mb-6`}>Distribución Real de Proyectos por Estado</h3>
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={chartData} barCategoryGap="30%">
            <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
            <XAxis dataKey="estado" tick={{ fill: chart.axis }} axisLine={{ stroke: chart.grid }} />
            <YAxis allowDecimals={false} tick={{ fill: chart.axis }} axisLine={{ stroke: chart.grid }} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ color: chart.axis }} />
            <Bar dataKey="cantidad" fill={chart.primary} name="Proyectos" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>
    </div>
  );
};

export default Reportes;
