import prisma from '../../config/database';
import { FacialService } from './facial.service';
import { smsService } from '../notificaciones/sms.service';

export interface RegistroAsistenciaDTO {
  empleadoId: number;
  tipo: 'entrada' | 'salida';
  metodo?: 'facial' | 'manual';
  confianza?: number;
  fotoCaptura?: string;
  observacion?: string;
}

export interface AsistenciaFilters {
  empleadoId?: number;
  tipo?: 'entrada' | 'salida';
  fechaInicio?: Date;
  fechaFin?: Date;
  tardanza?: boolean;
}

export interface ResumenAsistencia {
  empleadoId: number;
  nombre: string;
  apellido: string;
  horasEsperadas: number;
  horasTrabajadas: number;
  diasTrabajados: number;
  tardanzas: number;
  faltas: number;
}

export const AsistenciaService = {
  // Registrar asistencia manualmente
  async registrarManual(data: RegistroAsistenciaDTO) {
    const empleado = await prisma.empleado.findUnique({
      where: { id: data.empleadoId },
    });

    if (!empleado) {
      throw new Error('Empleado no encontrado');
    }

    if (!empleado.activo) {
      throw new Error('El empleado está inactivo');
    }

    // Determinar si es tardanza (solo para entradas)
    let tardanza = false;
    if (data.tipo === 'entrada') {
      const ahora = new Date();
      const [horaEntrada, minEntrada] = empleado.horaEntrada.split(':').map(Number);
      const horaLimite = new Date(ahora);
      horaLimite.setHours(horaEntrada, minEntrada + 10, 0, 0); // 10 minutos de tolerancia
      
      tardanza = ahora > horaLimite;
    }

    return prisma.registroAsistencia.create({
      data: {
        empleadoId: data.empleadoId,
        tipo: data.tipo,
        metodo: data.metodo || 'manual',
        confianza: data.confianza,
        fotoCaptura: data.fotoCaptura,
        observacion: data.observacion,
        tardanza,
      },
      include: {
        empleado: {
          select: { id: true, codigo: true, nombre: true, apellido: true },
        },
      },
    }).then((registro) => {
      // Notificar por SMS si es tardanza
      if (tardanza && data.tipo === 'entrada') {
        const ahora = new Date();
        smsService.notificarTardanza({
          nombre: empleado.nombre,
          apellido: empleado.apellido,
          horaEntrada: ahora.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        }).catch(err => console.error('Error enviando SMS tardanza:', err));
      }
      return registro;
    });
  },

  // Marcar asistencia por reconocimiento facial
  async marcarPorReconocimiento(imageBuffer: Buffer, fotoCaptura?: string) {
    // Identificar al empleado
    const identificacion = await FacialService.identificarEmpleado(imageBuffer);

    if (!identificacion.identified || !identificacion.empleado) {
      return {
        success: false,
        message: 'No se pudo identificar al empleado',
        confidence: identificacion.confidence,
      };
    }

    // Determinar si es entrada o salida basado en el último registro del día
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    const manana = new Date(hoy);
    manana.setDate(manana.getDate() + 1);

    const ultimoRegistro = await prisma.registroAsistencia.findFirst({
      where: {
        empleadoId: identificacion.empleado.id,
        horaRegistro: {
          gte: hoy,
          lt: manana,
        },
      },
      orderBy: { horaRegistro: 'desc' },
    });

    // Lógica para determinar tipo
    let tipo: 'entrada' | 'salida';
    if (!ultimoRegistro) {
      tipo = 'entrada';
    } else if (ultimoRegistro.tipo === 'entrada') {
      tipo = 'salida';
    } else {
      // Ya tiene entrada y salida, verificar tiempo desde última salida
      const tiempoDesdeUltimo = Date.now() - ultimoRegistro.horaRegistro.getTime();
      const unaHora = 60 * 60 * 1000;
      
      if (tiempoDesdeUltimo < unaHora) {
        return {
          success: false,
          message: 'Ya registró salida recientemente. Espere al menos 1 hora para nueva entrada.',
          empleado: identificacion.empleado,
        };
      }
      tipo = 'entrada';
    }

    // Registrar asistencia
    const registro = await this.registrarManual({
      empleadoId: identificacion.empleado.id,
      tipo,
      metodo: 'facial',
      confianza: identificacion.confidence,
      fotoCaptura,
    });

    return {
      success: true,
      message: `${tipo === 'entrada' ? 'Entrada' : 'Salida'} registrada`,
      registro,
      empleado: identificacion.empleado,
      confidence: identificacion.confidence,
    };
  },

  // Obtener registros con filtros
  async findAll(filters: AsistenciaFilters = {}, page = 1, limit = 50) {
    const where: any = {};

    if (filters.empleadoId) {
      where.empleadoId = filters.empleadoId;
    }

    if (filters.tipo) {
      where.tipo = filters.tipo;
    }

    if (filters.tardanza !== undefined) {
      where.tardanza = filters.tardanza;
    }

    if (filters.fechaInicio || filters.fechaFin) {
      where.horaRegistro = {};
      if (filters.fechaInicio) {
        where.horaRegistro.gte = filters.fechaInicio;
      }
      if (filters.fechaFin) {
        where.horaRegistro.lte = filters.fechaFin;
      }
    }

    const [registros, total] = await Promise.all([
      prisma.registroAsistencia.findMany({
        where,
        include: {
          empleado: {
            select: { id: true, codigo: true, nombre: true, apellido: true, cargo: true },
          },
        },
        orderBy: { horaRegistro: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.registroAsistencia.count({ where }),
    ]);

    return {
      data: registros,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  // Obtener registros del día actual
  async getHoy() {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    const manana = new Date(hoy);
    manana.setDate(manana.getDate() + 1);

    return prisma.registroAsistencia.findMany({
      where: {
        horaRegistro: {
          gte: hoy,
          lt: manana,
        },
      },
      include: {
        empleado: {
          select: { id: true, codigo: true, nombre: true, apellido: true, cargo: true, fotoUrl: true },
        },
      },
      orderBy: { horaRegistro: 'desc' },
    });
  },

  // Obtener resumen del día
  async getResumenHoy() {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    const manana = new Date(hoy);
    manana.setDate(manana.getDate() + 1);

    const [empleadosActivos, registrosHoy] = await Promise.all([
      prisma.empleado.findMany({
        where: { activo: true },
        select: { id: true, nombre: true, apellido: true },
      }),
      prisma.registroAsistencia.findMany({
        where: {
          horaRegistro: {
            gte: hoy,
            lt: manana,
          },
        },
        select: { empleadoId: true, tipo: true, tardanza: true },
      }),
    ]);

    // Calcular presentes (tienen al menos una entrada)
    const empleadosConEntrada = new Set(
      registrosHoy.filter((r) => r.tipo === 'entrada').map((r) => r.empleadoId)
    );
    
    // Calcular los que ya salieron
    const empleadosConSalida = new Set(
      registrosHoy.filter((r) => r.tipo === 'salida').map((r) => r.empleadoId)
    );

    // Presentes = entrada pero aún no salida
    const presentes = [...empleadosConEntrada].filter(
      (id) => !empleadosConSalida.has(id)
    ).length;

    // Tardanzas
    const tardanzas = registrosHoy.filter((r) => r.tardanza).length;

    return {
      totalEmpleados: empleadosActivos.length,
      presentes,
      ausentes: empleadosActivos.length - empleadosConEntrada.size,
      yaSeRetiraron: empleadosConSalida.size,
      tardanzas,
      registrosHoy: registrosHoy.length,
    };
  },

  // Obtener asistencia de un empleado en un rango de fechas
  async getAsistenciaEmpleado(empleadoId: number, fechaInicio: Date, fechaFin: Date) {
    const registros = await prisma.registroAsistencia.findMany({
      where: {
        empleadoId,
        horaRegistro: {
          gte: fechaInicio,
          lte: fechaFin,
        },
      },
      orderBy: { horaRegistro: 'asc' },
    });

    // Agrupar por día
    const porDia: { [fecha: string]: typeof registros } = {};
    
    for (const registro of registros) {
      const fecha = registro.horaRegistro.toISOString().split('T')[0];
      if (!porDia[fecha]) {
        porDia[fecha] = [];
      }
      porDia[fecha].push(registro);
    }

    // Calcular horas trabajadas por día
    const diasTrabajados = Object.entries(porDia).map(([fecha, regs]) => {
      const entradas = regs.filter((r) => r.tipo === 'entrada');
      const salidas = regs.filter((r) => r.tipo === 'salida');
      
      let horasTrabajadas = 0;
      
      // Emparejar entradas con salidas
      for (let i = 0; i < Math.min(entradas.length, salidas.length); i++) {
        const entrada = entradas[i].horaRegistro;
        const salida = salidas[i].horaRegistro;
        horasTrabajadas += (salida.getTime() - entrada.getTime()) / (1000 * 60 * 60);
      }
      
      const tardanza = entradas.some((e) => e.tardanza);
      
      return {
        fecha,
        registros: regs.length,
        horasTrabajadas: Math.round(horasTrabajadas * 100) / 100,
        tardanza,
        primeraEntrada: entradas[0]?.horaRegistro,
        ultimaSalida: salidas[salidas.length - 1]?.horaRegistro,
      };
    });

    return {
      empleadoId,
      fechaInicio,
      fechaFin,
      diasTrabajados,
      totalHoras: diasTrabajados.reduce((sum, d) => sum + d.horasTrabajadas, 0),
      totalTardanzas: diasTrabajados.filter((d) => d.tardanza).length,
    };
  },

  // Eliminar registro de asistencia
  async delete(id: number) {
    const registro = await prisma.registroAsistencia.findUnique({ where: { id } });
    if (!registro) {
      throw new Error('Registro no encontrado');
    }

    return prisma.registroAsistencia.delete({ where: { id } });
  },
};
