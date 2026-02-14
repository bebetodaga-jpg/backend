import prisma from '../../config/database';

export interface MovimientoFilters {
  productoId?: number;
  tipo?: 'entrada' | 'salida';
  fechaInicio?: Date;
  fechaFin?: Date;
}

export const MovimientoService = {
  // Obtener todos los movimientos con filtros
  async findAll(filters: MovimientoFilters = {}, page = 1, limit = 50) {
    const where: any = {};

    if (filters.productoId) {
      where.productoId = filters.productoId;
    }

    if (filters.tipo) {
      where.tipo = filters.tipo;
    }

    if (filters.fechaInicio || filters.fechaFin) {
      where.createdAt = {};
      if (filters.fechaInicio) {
        where.createdAt.gte = filters.fechaInicio;
      }
      if (filters.fechaFin) {
        where.createdAt.lte = filters.fechaFin;
      }
    }

    const [movimientos, total] = await Promise.all([
      prisma.movimientoInventario.findMany({
        where,
        include: {
          producto: {
            select: {
              id: true,
              codigo: true,
              nombre: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.movimientoInventario.count({ where }),
    ]);

    return {
      data: movimientos,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  // Obtener movimientos por producto
  async findByProducto(productoId: number) {
    return prisma.movimientoInventario.findMany({
      where: { productoId },
      orderBy: { createdAt: 'desc' },
    });
  },

  // Resumen de movimientos por período
  async getResumen(fechaInicio: Date, fechaFin: Date) {
    const movimientos = await prisma.movimientoInventario.groupBy({
      by: ['tipo'],
      where: {
        createdAt: {
          gte: fechaInicio,
          lte: fechaFin,
        },
      },
      _sum: {
        cantidad: true,
      },
      _count: true,
    });

    return movimientos;
  },
};
