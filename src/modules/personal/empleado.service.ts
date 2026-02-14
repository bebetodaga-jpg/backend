import prisma from '../../config/database';

export interface CreateEmpleadoDTO {
  codigo: string;
  nombre: string;
  apellido: string;
  dni: string;
  cargo: string;
  horaEntrada: string;
  horaSalida: string;
  activo?: boolean;
  fotoUrl?: string;
}

export interface UpdateEmpleadoDTO extends Partial<CreateEmpleadoDTO> {}

export interface EmpleadoFilters {
  activo?: boolean;
  cargo?: string;
  search?: string;
}

export const EmpleadoService = {
  // Obtener todos los empleados con filtros
  async findAll(filters: EmpleadoFilters = {}) {
    const where: any = {};

    if (filters.activo !== undefined) {
      where.activo = filters.activo;
    }

    if (filters.cargo) {
      where.cargo = { contains: filters.cargo };
    }

    if (filters.search) {
      where.OR = [
        { nombre: { contains: filters.search } },
        { apellido: { contains: filters.search } },
        { dni: { contains: filters.search } },
        { codigo: { contains: filters.search } },
      ];
    }

    return prisma.empleado.findMany({
      where,
      include: {
        datosFaciales: {
          select: { id: true, createdAt: true },
        },
      },
      orderBy: { nombre: 'asc' },
    });
  },

  // Obtener empleado por ID
  async findById(id: number) {
    return prisma.empleado.findUnique({
      where: { id },
      include: {
        datosFaciales: {
          select: { id: true, createdAt: true, updatedAt: true },
        },
        asistencias: {
          orderBy: { horaRegistro: 'desc' },
          take: 10,
        },
      },
    });
  },

  // Obtener empleado por código
  async findByCodigo(codigo: string) {
    return prisma.empleado.findUnique({
      where: { codigo },
      include: {
        datosFaciales: {
          select: { id: true },
        },
      },
    });
  },

  // Obtener empleado por DNI
  async findByDni(dni: string) {
    return prisma.empleado.findUnique({
      where: { dni },
    });
  },

  // Crear empleado
  async create(data: CreateEmpleadoDTO) {
    // Validar formato de hora
    const horaRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!horaRegex.test(data.horaEntrada) || !horaRegex.test(data.horaSalida)) {
      throw new Error('Formato de hora inválido. Use HH:MM');
    }

    // Verificar código único
    const existeCodigo = await prisma.empleado.findUnique({
      where: { codigo: data.codigo },
    });
    if (existeCodigo) {
      throw new Error('El código de empleado ya existe');
    }

    // Verificar DNI único
    const existeDni = await prisma.empleado.findUnique({
      where: { dni: data.dni },
    });
    if (existeDni) {
      throw new Error('El DNI ya está registrado');
    }

    return prisma.empleado.create({
      data: {
        ...data,
        activo: data.activo ?? true,
      },
    });
  },

  // Actualizar empleado
  async update(id: number, data: UpdateEmpleadoDTO) {
    const empleado = await prisma.empleado.findUnique({ where: { id } });
    if (!empleado) {
      throw new Error('Empleado no encontrado');
    }

    // Validar formato de hora si se proporciona
    if (data.horaEntrada || data.horaSalida) {
      const horaRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
      if (data.horaEntrada && !horaRegex.test(data.horaEntrada)) {
        throw new Error('Formato de hora de entrada inválido');
      }
      if (data.horaSalida && !horaRegex.test(data.horaSalida)) {
        throw new Error('Formato de hora de salida inválido');
      }
    }

    // Verificar código único si se cambia
    if (data.codigo && data.codigo !== empleado.codigo) {
      const existeCodigo = await prisma.empleado.findUnique({
        where: { codigo: data.codigo },
      });
      if (existeCodigo) {
        throw new Error('El código de empleado ya existe');
      }
    }

    // Verificar DNI único si se cambia
    if (data.dni && data.dni !== empleado.dni) {
      const existeDni = await prisma.empleado.findUnique({
        where: { dni: data.dni },
      });
      if (existeDni) {
        throw new Error('El DNI ya está registrado');
      }
    }

    return prisma.empleado.update({
      where: { id },
      data,
    });
  },

  // Eliminar empleado
  async delete(id: number) {
    const empleado = await prisma.empleado.findUnique({ where: { id } });
    if (!empleado) {
      throw new Error('Empleado no encontrado');
    }

    // Elimina en cascada datos faciales y asistencias
    return prisma.empleado.delete({
      where: { id },
    });
  },

  // Actualizar foto de empleado
  async updateFoto(id: number, fotoUrl: string) {
    const empleado = await prisma.empleado.findUnique({ where: { id } });
    if (!empleado) {
      throw new Error('Empleado no encontrado');
    }

    return prisma.empleado.update({
      where: { id },
      data: { fotoUrl },
    });
  },

  // Cambiar estado activo/inactivo
  async toggleActivo(id: number) {
    const empleado = await prisma.empleado.findUnique({ where: { id } });
    if (!empleado) {
      throw new Error('Empleado no encontrado');
    }

    return prisma.empleado.update({
      where: { id },
      data: { activo: !empleado.activo },
    });
  },

  // Obtener empleados activos (para marcaje de asistencia)
  async findActivos() {
    return prisma.empleado.findMany({
      where: { activo: true },
      include: {
        datosFaciales: {
          select: { id: true, descriptor: true },
        },
      },
      orderBy: { nombre: 'asc' },
    });
  },

  // Estadísticas de empleados
  async getEstadisticas() {
    const [total, activos, conRostro] = await Promise.all([
      prisma.empleado.count(),
      prisma.empleado.count({ where: { activo: true } }),
      prisma.empleado.count({
        where: {
          datosFaciales: { isNot: null },
        },
      }),
    ]);

    return {
      total,
      activos,
      inactivos: total - activos,
      conRostroRegistrado: conRostro,
      sinRostroRegistrado: total - conRostro,
    };
  },

  // Obtener cargos únicos
  async getCargos() {
    const empleados = await prisma.empleado.findMany({
      select: { cargo: true },
      distinct: ['cargo'],
      orderBy: { cargo: 'asc' },
    });
    return empleados.map((e) => e.cargo);
  },
};
