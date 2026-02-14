import { prisma } from '../../config/database';

interface FiltrosReporte {
  fechaInicio?: string;
  fechaFin?: string;
  empleadoId?: number;
}

interface ResumenAsistencia {
  totalDias: number;
  diasTrabajados: number;
  diasAusencia: number;
  totalTardanzas: number;
  minutosRetardoTotal: number;
  promedioHoraEntrada: string;
  promedioHoraSalida: string;
}

interface AsistenciaPorDia {
  fecha: string;
  presentes: number;
  ausentes: number;
  tardanzas: number;
}

interface AsistenciaPorEmpleado {
  empleadoId: number;
  nombre: string;
  apellido: string;
  cargo: string;
  diasTrabajados: number;
  diasAusencia: number;
  tardanzas: number;
  minutosRetardo: number;
  puntualidad: number; // porcentaje
}

interface HorasTrabajadas {
  empleadoId: number;
  nombre: string;
  apellido: string;
  horasEsperadas: number;
  horasTrabajadas: number;
  diferencia: number;
  porcentaje: number;
}

export const reportesAsistenciaService = {
  /**
   * Obtiene resumen general de asistencia
   */
  async getResumenGeneral(filtros: FiltrosReporte): Promise<ResumenAsistencia> {
    const where: any = {};
    
    if (filtros.fechaInicio || filtros.fechaFin) {
      where.horaRegistro = {};
      if (filtros.fechaInicio) {
        where.horaRegistro.gte = new Date(filtros.fechaInicio);
      }
      if (filtros.fechaFin) {
        const fechaFin = new Date(filtros.fechaFin);
        fechaFin.setHours(23, 59, 59, 999);
        where.horaRegistro.lte = fechaFin;
      }
    }
    
    if (filtros.empleadoId) {
      where.empleadoId = filtros.empleadoId;
    }

    // Obtener registros
    const registros = await prisma.registroAsistencia.findMany({
      where,
      include: { empleado: true },
      orderBy: { horaRegistro: 'asc' },
    });

    // Calcular días únicos
    const diasUnicos = new Set(
      registros.map((r) => r.horaRegistro.toISOString().split('T')[0])
    );

    // Calcular tardanzas
    const entradas = registros.filter((r) => r.tipo === 'entrada');
    const tardanzas = entradas.filter((r) => r.tardanza === true);
    const minutosRetardoTotal = tardanzas.length * 15; // Estimado 15 min por tardanza

    // Calcular promedio de hora de entrada
    let promedioHoraEntrada = '--:--';
    let promedioHoraSalida = '--:--';

    if (entradas.length > 0) {
      const minutosEntrada = entradas.map((r) => 
        r.horaRegistro.getHours() * 60 + r.horaRegistro.getMinutes()
      );
      const promedioMinutosEntrada = Math.round(
        minutosEntrada.reduce((a, b) => a + b, 0) / minutosEntrada.length
      );
      const horasE = Math.floor(promedioMinutosEntrada / 60);
      const minsE = promedioMinutosEntrada % 60;
      promedioHoraEntrada = `${horasE.toString().padStart(2, '0')}:${minsE.toString().padStart(2, '0')}`;
    }

    const salidas = registros.filter((r) => r.tipo === 'salida');
    if (salidas.length > 0) {
      const minutosSalida = salidas.map((r) => 
        r.horaRegistro.getHours() * 60 + r.horaRegistro.getMinutes()
      );
      const promedioMinutosSalida = Math.round(
        minutosSalida.reduce((a, b) => a + b, 0) / minutosSalida.length
      );
      const horasS = Math.floor(promedioMinutosSalida / 60);
      const minsS = promedioMinutosSalida % 60;
      promedioHoraSalida = `${horasS.toString().padStart(2, '0')}:${minsS.toString().padStart(2, '0')}`;
    }

    // Contar empleados activos para calcular ausencias
    const empleadosActivos = await prisma.empleado.count({ where: { activo: true } });
    const totalDias = diasUnicos.size || 1;
    const diasTrabajados = diasUnicos.size;

    return {
      totalDias,
      diasTrabajados,
      diasAusencia: Math.max(0, totalDias * empleadosActivos - entradas.length),
      totalTardanzas: tardanzas.length,
      minutosRetardoTotal,
      promedioHoraEntrada,
      promedioHoraSalida,
    };
  },

  /**
   * Obtiene asistencia por día para gráfico
   */
  async getAsistenciaPorDia(filtros: FiltrosReporte): Promise<AsistenciaPorDia[]> {
    const fechaInicio = filtros.fechaInicio 
      ? new Date(filtros.fechaInicio) 
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Últimos 30 días
    
    const fechaFin = filtros.fechaFin ? new Date(filtros.fechaFin) : new Date();
    fechaFin.setHours(23, 59, 59, 999);

    const empleadosActivos = await prisma.empleado.count({ where: { activo: true } });

    const registros = await prisma.registroAsistencia.findMany({
      where: {
        horaRegistro: {
          gte: fechaInicio,
          lte: fechaFin,
        },
        tipo: 'entrada',
      },
    });

    // Agrupar por día
    const porDia = new Map<string, { presentes: Set<number>; tardanzas: number }>();
    
    registros.forEach((r) => {
      const fecha = r.horaRegistro.toISOString().split('T')[0];
      if (!porDia.has(fecha)) {
        porDia.set(fecha, { presentes: new Set(), tardanzas: 0 });
      }
      const dia = porDia.get(fecha)!;
      dia.presentes.add(r.empleadoId);
      if (r.tardanza === true) {
        dia.tardanzas++;
      }
    });

    // Crear array de resultados
    const resultado: AsistenciaPorDia[] = [];
    const current = new Date(fechaInicio);
    
    while (current <= fechaFin) {
      // Solo días laborables (lunes a sábado)
      if (current.getDay() !== 0) {
        const fechaStr = current.toISOString().split('T')[0];
        const dia = porDia.get(fechaStr);
        const presentes = dia?.presentes.size || 0;
        
        resultado.push({
          fecha: fechaStr,
          presentes,
          ausentes: empleadosActivos - presentes,
          tardanzas: dia?.tardanzas || 0,
        });
      }
      current.setDate(current.getDate() + 1);
    }

    return resultado;
  },

  /**
   * Obtiene estadísticas por empleado
   */
  async getAsistenciaPorEmpleado(filtros: FiltrosReporte): Promise<AsistenciaPorEmpleado[]> {
    const where: any = {
      tipo: 'entrada',
    };
    
    if (filtros.fechaInicio || filtros.fechaFin) {
      where.horaRegistro = {};
      if (filtros.fechaInicio) {
        where.horaRegistro.gte = new Date(filtros.fechaInicio);
      }
      if (filtros.fechaFin) {
        const fechaFin = new Date(filtros.fechaFin);
        fechaFin.setHours(23, 59, 59, 999);
        where.horaRegistro.lte = fechaFin;
      }
    }

    const empleados = await prisma.empleado.findMany({
      where: { activo: true },
      include: {
        asistencias: { where },
      },
    });

    // Calcular días laborables en el período
    const fechaInicio = filtros.fechaInicio 
      ? new Date(filtros.fechaInicio) 
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const fechaFin = filtros.fechaFin ? new Date(filtros.fechaFin) : new Date();
    
    let diasLaborables = 0;
    const current = new Date(fechaInicio);
    while (current <= fechaFin) {
      if (current.getDay() !== 0) diasLaborables++; // Excluir domingos
      current.setDate(current.getDate() + 1);
    }

    return empleados.map((emp) => {
      const diasTrabajados = new Set(
        emp.asistencias.map((a) => a.horaRegistro.toISOString().split('T')[0])
      ).size;
      
      const tardanzas = emp.asistencias.filter((a) => a.tardanza === true).length;
      const minutosRetardo = tardanzas * 15; // Estimado 15 min por tardanza
      const diasAusencia = Math.max(0, diasLaborables - diasTrabajados);
      
      const puntualidad = diasTrabajados > 0 
        ? Math.round(((diasTrabajados - tardanzas) / diasTrabajados) * 100)
        : 0;

      return {
        empleadoId: emp.id,
        nombre: emp.nombre,
        apellido: emp.apellido,
        cargo: emp.cargo,
        diasTrabajados,
        diasAusencia,
        tardanzas,
        minutosRetardo,
        puntualidad,
      };
    }).sort((a, b) => b.puntualidad - a.puntualidad);
  },

  /**
   * Calcular horas trabajadas por empleado
   */
  async getHorasTrabajadas(filtros: FiltrosReporte): Promise<HorasTrabajadas[]> {
    const where: any = {};
    
    if (filtros.fechaInicio || filtros.fechaFin) {
      where.horaRegistro = {};
      if (filtros.fechaInicio) {
        where.horaRegistro.gte = new Date(filtros.fechaInicio);
      }
      if (filtros.fechaFin) {
        const fechaFin = new Date(filtros.fechaFin);
        fechaFin.setHours(23, 59, 59, 999);
        where.horaRegistro.lte = fechaFin;
      }
    }

    const empleados = await prisma.empleado.findMany({
      where: { activo: true },
      include: {
        asistencias: {
          where,
          orderBy: { horaRegistro: 'asc' },
        },
      },
    });

    // Calcular días laborables
    const fechaInicio = filtros.fechaInicio 
      ? new Date(filtros.fechaInicio) 
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const fechaFin = filtros.fechaFin ? new Date(filtros.fechaFin) : new Date();
    
    let diasLaborables = 0;
    const current = new Date(fechaInicio);
    while (current <= fechaFin) {
      if (current.getDay() !== 0) diasLaborables++;
      current.setDate(current.getDate() + 1);
    }

    return empleados.map((emp) => {
      // Calcular horas esperadas según horario del empleado
      const [horaEntrada, minEntrada] = emp.horaEntrada.split(':').map(Number);
      const [horaSalida, minSalida] = emp.horaSalida.split(':').map(Number);
      const horasPorDia = (horaSalida + minSalida / 60) - (horaEntrada + minEntrada / 60);
      const horasEsperadas = horasPorDia * diasLaborables;

      // Calcular horas trabajadas
      let horasTrabajadas = 0;
      const asistenciasPorDia = new Map<string, { entrada?: Date; salida?: Date }>();

      emp.asistencias.forEach((a) => {
        const fecha = a.horaRegistro.toISOString().split('T')[0];
        if (!asistenciasPorDia.has(fecha)) {
          asistenciasPorDia.set(fecha, {});
        }
        const dia = asistenciasPorDia.get(fecha)!;
        if (a.tipo === 'entrada' && !dia.entrada) {
          dia.entrada = a.horaRegistro;
        } else if (a.tipo === 'salida') {
          dia.salida = a.horaRegistro;
        }
      });

      asistenciasPorDia.forEach((dia) => {
        if (dia.entrada && dia.salida) {
          const diff = (dia.salida.getTime() - dia.entrada.getTime()) / (1000 * 60 * 60);
          horasTrabajadas += diff;
        }
      });

      const diferencia = horasTrabajadas - horasEsperadas;
      const porcentaje = horasEsperadas > 0 
        ? Math.round((horasTrabajadas / horasEsperadas) * 100)
        : 0;

      return {
        empleadoId: emp.id,
        nombre: emp.nombre,
        apellido: emp.apellido,
        horasEsperadas: Math.round(horasEsperadas * 10) / 10,
        horasTrabajadas: Math.round(horasTrabajadas * 10) / 10,
        diferencia: Math.round(diferencia * 10) / 10,
        porcentaje,
      };
    }).sort((a, b) => b.porcentaje - a.porcentaje);
  },

  /**
   * Obtener ranking de puntualidad
   */
  async getRankingPuntualidad(filtros: FiltrosReporte, limite: number = 10): Promise<AsistenciaPorEmpleado[]> {
    const empleados = await this.getAsistenciaPorEmpleado(filtros);
    return empleados.slice(0, limite);
  },

  /**
   * Obtener distribución de métodos de registro
   */
  async getDistribucionMetodos(filtros: FiltrosReporte): Promise<{ metodo: string; cantidad: number; porcentaje: number }[]> {
    const where: any = {};
    
    if (filtros.fechaInicio || filtros.fechaFin) {
      where.horaRegistro = {};
      if (filtros.fechaInicio) {
        where.horaRegistro.gte = new Date(filtros.fechaInicio);
      }
      if (filtros.fechaFin) {
        const fechaFin = new Date(filtros.fechaFin);
        fechaFin.setHours(23, 59, 59, 999);
        where.horaRegistro.lte = fechaFin;
      }
    }

    const registros = await prisma.registroAsistencia.findMany({ where });
    
    const facial = registros.filter((r) => r.metodo === 'facial').length;
    const manual = registros.filter((r) => r.metodo === 'manual').length;
    const total = registros.length || 1;

    return [
      { metodo: 'Reconocimiento Facial', cantidad: facial, porcentaje: Math.round((facial / total) * 100) },
      { metodo: 'Registro Manual', cantidad: manual, porcentaje: Math.round((manual / total) * 100) },
    ];
  },
};
