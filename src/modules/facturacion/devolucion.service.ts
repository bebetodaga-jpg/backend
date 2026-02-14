import prisma from '../../config/database';

export interface DetalleDevolucionDTO {
  productoId: number;
  cantidad: number;
  precioUnitario: number;
}

export interface CreateDevolucionDTO {
  facturaId: number;
  motivo?: string;
  detalles: DetalleDevolucionDTO[];
}

export const DevolucionService = {
  /**
   * Genera número de devolución único
   */
  async generarNumeroDevolucion(): Promise<string> {
    const año = new Date().getFullYear();
    const ultimaDevolucion = await prisma.devolucion.findFirst({
      where: {
        numeroDevolucion: {
          startsWith: `D${año}`,
        },
      },
      orderBy: { numeroDevolucion: 'desc' },
    });

    let numero = 1;
    if (ultimaDevolucion) {
      const ultimoNumero = parseInt(ultimaDevolucion.numeroDevolucion.slice(-6));
      numero = ultimoNumero + 1;
    }

    return `D${año}-${numero.toString().padStart(6, '0')}`;
  },

  /**
   * Obtener todas las devoluciones
   */
  async findAll(filters?: {
    facturaId?: number;
    estado?: string;
    fechaInicio?: Date;
    fechaFin?: Date;
  }) {
    const where: any = {};

    if (filters?.facturaId) {
      where.facturaId = filters.facturaId;
    }

    if (filters?.estado) {
      where.estado = filters.estado;
    }

    if (filters?.fechaInicio || filters?.fechaFin) {
      where.fechaDevolucion = {};
      if (filters.fechaInicio) {
        where.fechaDevolucion.gte = filters.fechaInicio;
      }
      if (filters.fechaFin) {
        where.fechaDevolucion.lte = filters.fechaFin;
      }
    }

    return prisma.devolucion.findMany({
      where,
      include: {
        factura: {
          include: {
            cliente: true,
          },
        },
        detalles: {
          include: {
            producto: true,
          },
        },
      },
      orderBy: { fechaDevolucion: 'desc' },
    });
  },

  /**
   * Obtener una devolución por ID
   */
  async findById(id: number) {
    return prisma.devolucion.findUnique({
      where: { id },
      include: {
        factura: {
          include: {
            cliente: true,
            detalles: {
              include: {
                producto: true,
              },
            },
          },
        },
        detalles: {
          include: {
            producto: true,
          },
        },
      },
    });
  },

  /**
   * Obtener una factura con sus productos disponibles para devolución
   */
  async getFacturaParaDevolucion(facturaId: number) {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: true,
          },
        },
        devoluciones: {
          where: {
            estado: { not: 'rechazada' },
          },
          include: {
            detalles: true,
          },
        },
      },
    });

    if (!factura) return null;

    // Calcular cantidades ya devueltas por producto
    const devolucionesAnteriores: Record<number, number> = {};
    for (const devolucion of factura.devoluciones) {
      for (const detalle of devolucion.detalles) {
        devolucionesAnteriores[detalle.productoId] = 
          (devolucionesAnteriores[detalle.productoId] || 0) + detalle.cantidad;
      }
    }

    // Agregar cantidad disponible para devolver a cada detalle
    const detallesConDisponible = factura.detalles.map(detalle => ({
      ...detalle,
      cantidadDevuelta: devolucionesAnteriores[detalle.productoId] || 0,
      cantidadDisponible: detalle.cantidad - (devolucionesAnteriores[detalle.productoId] || 0),
    }));

    return {
      ...factura,
      detalles: detallesConDisponible,
    };
  },

  /**
   * Crear una nueva devolución
   */
  async create(data: CreateDevolucionDTO) {
    // Validar que la factura exista y esté pagada
    const factura = await prisma.factura.findUnique({
      where: { id: data.facturaId },
      include: {
        detalles: true,
        devoluciones: {
          where: {
            estado: { not: 'rechazada' },
          },
          include: {
            detalles: true,
          },
        },
      },
    });

    if (!factura) {
      throw new Error('Factura no encontrada');
    }

    if (factura.estado === 'anulada') {
      throw new Error('No se puede devolver una factura anulada');
    }

    // Calcular cantidades ya devueltas
    const devolucionesAnteriores: Record<number, number> = {};
    for (const devolucion of factura.devoluciones) {
      for (const detalle of devolucion.detalles) {
        devolucionesAnteriores[detalle.productoId] = 
          (devolucionesAnteriores[detalle.productoId] || 0) + detalle.cantidad;
      }
    }

    // Validar cantidades a devolver
    for (const detalle of data.detalles) {
      const detalleFactura = factura.detalles.find(d => d.productoId === detalle.productoId);
      if (!detalleFactura) {
        throw new Error(`Producto ${detalle.productoId} no está en la factura`);
      }

      const yaDevuelto = devolucionesAnteriores[detalle.productoId] || 0;
      const disponible = detalleFactura.cantidad - yaDevuelto;

      if (detalle.cantidad > disponible) {
        throw new Error(`Solo se pueden devolver ${disponible} unidades del producto ${detalle.productoId}`);
      }
    }

    // Calcular monto total a devolver
    let montoDevuelto = 0;
    const detallesConSubtotal = data.detalles.map(detalle => {
      const subtotal = detalle.cantidad * detalle.precioUnitario;
      montoDevuelto += subtotal;
      return {
        productoId: detalle.productoId,
        cantidad: detalle.cantidad,
        precioUnitario: detalle.precioUnitario,
        subtotal,
      };
    });

    // Generar número de devolución
    const numeroDevolucion = await this.generarNumeroDevolucion();

    // Crear la devolución en una transacción
    const devolucion = await prisma.$transaction(async (tx) => {
      // Crear la devolución
      const nuevaDevolucion = await tx.devolucion.create({
        data: {
          numeroDevolucion,
          facturaId: data.facturaId,
          motivo: data.motivo,
          montoDevuelto,
          estado: 'aprobada', // Por defecto aprobada
          detalles: {
            create: detallesConSubtotal,
          },
        },
        include: {
          factura: {
            include: {
              cliente: true,
            },
          },
          detalles: {
            include: {
              producto: true,
            },
          },
        },
      });

      // Actualizar stock de productos (entrada por devolución)
      for (const detalle of data.detalles) {
        // Incrementar stock
        await tx.producto.update({
          where: { id: detalle.productoId },
          data: {
            stockActual: {
              increment: detalle.cantidad,
            },
          },
        });

        // Registrar movimiento de inventario
        await tx.movimientoInventario.create({
          data: {
            productoId: detalle.productoId,
            tipo: 'entrada',
            cantidad: detalle.cantidad,
            motivo: `Devolución ${numeroDevolucion}`,
          },
        });
      }

      return nuevaDevolucion;
    });

    return devolucion;
  },

  /**
   * Cambiar estado de una devolución
   */
  async updateEstado(id: number, estado: 'pendiente' | 'aprobada' | 'rechazada') {
    const devolucion = await prisma.devolucion.findUnique({
      where: { id },
      include: {
        detalles: true,
      },
    });

    if (!devolucion) {
      throw new Error('Devolución no encontrada');
    }

    // Si cambia a rechazada y antes estaba aprobada, revertir stock
    if (estado === 'rechazada' && devolucion.estado === 'aprobada') {
      await prisma.$transaction(async (tx) => {
        for (const detalle of devolucion.detalles) {
          // Decrementar stock
          await tx.producto.update({
            where: { id: detalle.productoId },
            data: {
              stockActual: {
                decrement: detalle.cantidad,
              },
            },
          });

          // Registrar movimiento
          await tx.movimientoInventario.create({
            data: {
              productoId: detalle.productoId,
              tipo: 'salida',
              cantidad: detalle.cantidad,
              motivo: `Devolución ${devolucion.numeroDevolucion} rechazada`,
            },
          });
        }

        await tx.devolucion.update({
          where: { id },
          data: { estado },
        });
      });
    } else {
      await prisma.devolucion.update({
        where: { id },
        data: { estado },
      });
    }

    return this.findById(id);
  },

  /**
   * Obtener estadísticas de devoluciones
   */
  async getEstadisticas(fechaInicio?: Date, fechaFin?: Date) {
    const where: any = {};
    
    if (fechaInicio || fechaFin) {
      where.fechaDevolucion = {};
      if (fechaInicio) where.fechaDevolucion.gte = fechaInicio;
      if (fechaFin) where.fechaDevolucion.lte = fechaFin;
    }

    const [total, aprobadas, pendientes, rechazadas] = await Promise.all([
      prisma.devolucion.count({ where }),
      prisma.devolucion.count({ where: { ...where, estado: 'aprobada' } }),
      prisma.devolucion.count({ where: { ...where, estado: 'pendiente' } }),
      prisma.devolucion.count({ where: { ...where, estado: 'rechazada' } }),
    ]);

    const montoTotalAprobado = await prisma.devolucion.aggregate({
      where: { ...where, estado: 'aprobada' },
      _sum: {
        montoDevuelto: true,
      },
    });

    return {
      total,
      aprobadas,
      pendientes,
      rechazadas,
      montoTotalAprobado: montoTotalAprobado._sum.montoDevuelto || 0,
    };
  },
};
