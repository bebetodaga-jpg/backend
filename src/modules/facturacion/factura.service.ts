import prisma from '../../config/database';
import { smsService } from '../notificaciones/sms.service';
import { nubefactService, TipoComprobante, type NubefactResponse } from './nubefact.service';

export interface DetalleFacturaDTO {
  productoId: number;
  cantidad: number;
  precioUnitario: number;
  descuento?: number;
}

export interface CreateFacturaDTO {
  clienteId?: number;
  metodoPago?: string;
  descuento?: number;
  detalles: DetalleFacturaDTO[];
  // Nuevos campos para SUNAT
  tipoComprobante?: 'factura' | 'boleta' | 'ticket'; // ticket = sin enviar a SUNAT
  enviarSunat?: boolean;
}

export const FacturaService = {
  // Generar número de factura
  async generarNumeroFactura(): Promise<string> {
    const año = new Date().getFullYear();
    const ultimaFactura = await prisma.factura.findFirst({
      where: {
        numeroFactura: {
          startsWith: `F${año}`,
        },
      },
      orderBy: { numeroFactura: 'desc' },
    });

    let numero = 1;
    if (ultimaFactura) {
      const ultimoNumero = parseInt(ultimaFactura.numeroFactura.slice(-6));
      numero = ultimoNumero + 1;
    }

    return `F${año}-${numero.toString().padStart(6, '0')}`;
  },

  // Obtener todas las facturas
  async findAll(filters?: {
    clienteId?: number;
    estado?: string;
    fechaInicio?: Date;
    fechaFin?: Date;
  }) {
    const where: any = {};

    if (filters?.clienteId) {
      where.clienteId = filters.clienteId;
    }

    if (filters?.estado) {
      where.estado = filters.estado;
    }

    if (filters?.fechaInicio || filters?.fechaFin) {
      where.fechaEmision = {};
      if (filters.fechaInicio) {
        where.fechaEmision.gte = filters.fechaInicio;
      }
      if (filters.fechaFin) {
        where.fechaEmision.lte = filters.fechaFin;
      }
    }

    return prisma.factura.findMany({
      where,
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: true,
          },
        },
      },
      orderBy: { fechaEmision: 'desc' },
    });
  },

  // Obtener factura por ID
  async findById(id: number) {
    return prisma.factura.findUnique({
      where: { id },
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: {
              select: {
                id: true,
                codigo: true,
                nombre: true,
                unidadMedida: true,
              },
            },
          },
        },
      },
    });
  },

  // Obtener factura por número
  async findByNumero(numeroFactura: string) {
    return prisma.factura.findUnique({
      where: { numeroFactura },
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: true,
          },
        },
      },
    });
  },

  // Crear factura
  async create(data: CreateFacturaDTO) {
    // Calcular subtotales
    let subtotal = 0;
    const detallesConSubtotal = data.detalles.map((detalle) => {
      const subtotalDetalle = detalle.cantidad * detalle.precioUnitario - (detalle.descuento || 0);
      subtotal += subtotalDetalle;
      return {
        ...detalle,
        subtotal: subtotalDetalle,
      };
    });

    const descuento = data.descuento || 0;
    // Calcular IGV (18%) del subtotal
    const { valorSinIGV, igv } = nubefactService.calcularIGV(subtotal - descuento);
    const impuestos = igv;
    const total = subtotal - descuento;

    const tipoComprobante = data.tipoComprobante || 'ticket';
    const enviarSunat = data.enviarSunat && tipoComprobante !== 'ticket';
    
    // Determinar serie según tipo
    let serieSunat: string | null = null;
    let correlativoSunat: number | null = null;
    
    if (tipoComprobante === 'factura') {
      serieSunat = 'F001';
    } else if (tipoComprobante === 'boleta') {
      serieSunat = 'B001';
    }

    const numeroFactura = await this.generarNumeroFactura();

    // Crear factura con transacción para actualizar stock
    const factura = await prisma.$transaction(async (tx) => {
      // Crear la factura
      const nuevaFactura = await tx.factura.create({
        data: {
          numeroFactura,
          clienteId: data.clienteId,
          metodoPago: data.metodoPago || 'efectivo',
          subtotal: valorSinIGV,
          descuento,
          impuestos,
          total,
          estado: 'pagada',
          tipoComprobante,
          serieSunat,
          estadoSunat: enviarSunat ? 'pendiente' : 'no_enviada',
          detalles: {
            create: detallesConSubtotal.map((d) => ({
              productoId: d.productoId,
              cantidad: d.cantidad,
              precioUnitario: d.precioUnitario,
              descuento: d.descuento || 0,
              subtotal: d.subtotal,
            })),
          },
        },
        include: {
          cliente: true,
          detalles: {
            include: {
              producto: true,
            },
          },
        },
      });

      // Actualizar stock de productos
      for (const detalle of data.detalles) {
        const producto = await tx.producto.findUnique({
          where: { id: detalle.productoId },
        });

        if (!producto) {
          throw new Error(`Producto ${detalle.productoId} no encontrado`);
        }

        if (producto.stockActual < detalle.cantidad) {
          throw new Error(`Stock insuficiente para ${producto.nombre}`);
        }

        await tx.producto.update({
          where: { id: detalle.productoId },
          data: {
            stockActual: producto.stockActual - detalle.cantidad,
          },
        });

        // Registrar movimiento de inventario
        await tx.movimientoInventario.create({
          data: {
            productoId: detalle.productoId,
            tipo: 'salida',
            cantidad: detalle.cantidad,
            motivo: `Venta - Factura ${numeroFactura}`,
          },
        });
      }

      return nuevaFactura;
    });

    // Si se debe enviar a SUNAT, hacerlo de forma asíncrona
    if (enviarSunat && factura.cliente) {
      this.enviarASunat(factura.id).catch(err => {
        console.error('Error enviando a SUNAT:', err);
      });
    }

    // Notificar por SMS si es una venta grande
    smsService.notificarVentaGrande({
      id: factura.id,
      total: factura.total,
      cliente: factura.cliente?.nombre,
    }).catch(err => console.error('Error enviando SMS venta grande:', err));

    return factura;
  },

  // Enviar factura existente a SUNAT
  async enviarASunat(facturaId: number): Promise<NubefactResponse> {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: true,
          },
        },
      },
    });

    if (!factura) {
      throw new Error('Factura no encontrada');
    }

    if (!factura.cliente) {
      throw new Error('La factura debe tener un cliente para enviar a SUNAT');
    }

    if (factura.enviadoSunat && factura.estadoSunat === 'aceptada') {
      throw new Error('La factura ya fue enviada y aceptada por SUNAT');
    }

    // Determinar tipo y serie
    const tipoComprobante = factura.tipoComprobante || 'boleta';
    const serie = factura.serieSunat || (tipoComprobante === 'factura' ? 'F001' : 'B001');
    
    // Obtener correlativo
    const correlativo = await nubefactService.obtenerCorrelativo(
      tipoComprobante === 'factura' ? TipoComprobante.FACTURA : TipoComprobante.BOLETA,
      serie
    );

    // Preparar items
    const items = factura.detalles.map(detalle => ({
      codigo: detalle.producto.codigo,
      descripcion: detalle.producto.nombre,
      unidadMedida: detalle.producto.unidadMedida,
      cantidad: detalle.cantidad,
      precioConIGV: detalle.precioUnitario,
      descuento: detalle.descuento,
    }));

    // Enviar a NUBEFACT
    let response: NubefactResponse;
    
    if (tipoComprobante === 'factura') {
      response = await nubefactService.crearFactura({
        serie,
        numero: correlativo,
        cliente: {
          documento: factura.cliente.documento || '',
          nombre: factura.cliente.nombre,
          direccion: factura.cliente.direccion || undefined,
          email: factura.cliente.email || undefined,
        },
        items,
        descuentoGlobal: factura.descuento,
        enviarAlCliente: !!factura.cliente.email,
      });
    } else {
      response = await nubefactService.crearBoleta({
        serie,
        numero: correlativo,
        cliente: {
          documento: factura.cliente.documento || '',
          nombre: factura.cliente.nombre,
          direccion: factura.cliente.direccion || undefined,
          email: factura.cliente.email || undefined,
        },
        items,
        descuentoGlobal: factura.descuento,
        enviarAlCliente: !!factura.cliente.email,
      });
    }

    // Actualizar factura con datos de SUNAT
    const facturaActualizada = await prisma.factura.update({
      where: { id: facturaId },
      data: {
        serieSunat: response.serie,
        correlativoSunat: response.numero,
        estadoSunat: response.aceptada_por_sunat ? 'aceptada' : 'rechazada',
        codigoHash: response.codigo_hash,
        enlacePdf: response.enlace_del_pdf,
        enlaceXml: response.enlace_del_xml,
        enlaceCdr: response.enlace_del_cdr,
        sunatDescription: response.sunat_description,
        enviadoSunat: true,
        fechaEnvioSunat: new Date(),
        // Actualizar número de factura con serie SUNAT
        numeroFactura: `${response.serie}-${response.numero.toString().padStart(8, '0')}`,
      },
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: true,
          },
        },
      },
    });

    return response;
  },

  // Anular factura
  async anular(id: number) {
    const factura = await prisma.factura.findUnique({
      where: { id },
      include: { detalles: true },
    });

    if (!factura) {
      throw new Error('Factura no encontrada');
    }

    if (factura.estado === 'anulada') {
      throw new Error('La factura ya está anulada');
    }

    // Revertir stock con transacción
    return prisma.$transaction(async (tx) => {
      // Actualizar estado de factura
      const facturaAnulada = await tx.factura.update({
        where: { id },
        data: { estado: 'anulada' },
        include: {
          cliente: true,
          detalles: true,
        },
      });

      // Revertir stock
      for (const detalle of factura.detalles) {
        await tx.producto.update({
          where: { id: detalle.productoId },
          data: {
            stockActual: { increment: detalle.cantidad },
          },
        });

        // Registrar movimiento de inventario (devolución)
        await tx.movimientoInventario.create({
          data: {
            productoId: detalle.productoId,
            tipo: 'entrada',
            cantidad: detalle.cantidad,
            motivo: `Anulación - Factura ${factura.numeroFactura}`,
          },
        });
      }

      return facturaAnulada;
    });
  },

  // Estadísticas de ventas
  async getEstadisticas(fechaInicio?: Date, fechaFin?: Date) {
    const where: any = { estado: 'pagada' };

    if (fechaInicio || fechaFin) {
      where.fechaEmision = {};
      if (fechaInicio) where.fechaEmision.gte = fechaInicio;
      if (fechaFin) where.fechaEmision.lte = fechaFin;
    }

    const facturas = await prisma.factura.findMany({ where });

    const totalVentas = facturas.reduce((sum, f) => sum + f.total, 0);
    const cantidadFacturas = facturas.length;
    const promedioVenta = cantidadFacturas > 0 ? totalVentas / cantidadFacturas : 0;

    // Ventas de hoy
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const mañana = new Date(hoy);
    mañana.setDate(mañana.getDate() + 1);

    const ventasHoy = await prisma.factura.aggregate({
      where: {
        estado: 'pagada',
        fechaEmision: {
          gte: hoy,
          lt: mañana,
        },
      },
      _sum: { total: true },
      _count: true,
    });

    // Ventas del mes actual
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const inicioMesSiguiente = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);

    const ventasMes = await prisma.factura.aggregate({
      where: {
        estado: 'pagada',
        fechaEmision: {
          gte: inicioMes,
          lt: inicioMesSiguiente,
        },
      },
      _sum: { total: true },
    });

    return {
      totalVentas,
      cantidadFacturas,
      promedioVenta,
      ventasHoy: ventasHoy._sum.total || 0,
      facturasHoy: ventasHoy._count,
      ventasMes: ventasMes._sum.total || 0,
    };
  },

  // Ventas por día (últimos 7 días)
  async getVentasPorDia() {
    const dias = 7;
    const resultado = [];

    for (let i = 0; i < dias; i++) {
      const fecha = new Date();
      fecha.setDate(fecha.getDate() - i);
      fecha.setHours(0, 0, 0, 0);

      const siguiente = new Date(fecha);
      siguiente.setDate(siguiente.getDate() + 1);

      const ventas = await prisma.factura.aggregate({
        where: {
          estado: 'pagada',
          fechaEmision: {
            gte: fecha,
            lt: siguiente,
          },
        },
        _sum: { total: true },
        _count: true,
      });

      resultado.push({
        fecha: fecha.toISOString().split('T')[0],
        total: ventas._sum.total || 0,
        cantidad: ventas._count,
      });
    }

    return resultado.reverse();
  },

  // Procesar devolución de productos
  async procesarDevolucion(
    facturaId: number,
    data: { detalles: { productoId: number; cantidad: number }[]; motivo?: string }
  ) {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      include: {
        detalles: true,
      },
    });

    if (!factura) {
      throw new Error('Factura no encontrada');
    }

    if (factura.estado === 'anulada') {
      throw new Error('No se puede devolver una factura anulada');
    }

    // Validar que los productos pertenecen a la factura
    for (const item of data.detalles) {
      const detalleOriginal = factura.detalles.find(
        (d) => d.productoId === item.productoId
      );

      if (!detalleOriginal) {
        throw new Error(`El producto ${item.productoId} no pertenece a esta factura`);
      }

      if (item.cantidad > detalleOriginal.cantidad) {
        throw new Error(
          `La cantidad a devolver (${item.cantidad}) excede la cantidad facturada (${detalleOriginal.cantidad})`
        );
      }
    }

    // Procesar devolución en transacción
    const devolucion = await prisma.$transaction(async (tx) => {
      let montoDevolucion = 0;

      // Restaurar stock y calcular monto
      for (const item of data.detalles) {
        const detalleOriginal = factura.detalles.find(
          (d) => d.productoId === item.productoId
        )!;

        // Calcular monto a devolver
        const precioUnitarioNeto =
          detalleOriginal.precioUnitario -
          detalleOriginal.descuento / detalleOriginal.cantidad;
        montoDevolucion += precioUnitarioNeto * item.cantidad;

        // Restaurar stock
        await tx.producto.update({
          where: { id: item.productoId },
          data: {
            stockActual: { increment: item.cantidad },
          },
        });

        // Registrar movimiento de inventario
        await tx.movimientoInventario.create({
          data: {
            productoId: item.productoId,
            tipo: 'entrada',
            cantidad: item.cantidad,
            motivo: `Devolución - Factura ${factura.numeroFactura}${data.motivo ? `: ${data.motivo}` : ''}`,
          },
        });
      }

      // Crear registro de nota de crédito (devolución)
      const numeroNota = `NC${factura.numeroFactura.slice(1)}`;

      const notaCredito = await tx.factura.create({
        data: {
          numeroFactura: numeroNota,
          clienteId: factura.clienteId,
          metodoPago: factura.metodoPago,
          subtotal: -montoDevolucion,
          descuento: 0,
          impuestos: 0,
          total: -montoDevolucion,
          estado: 'nota_credito',
          detalles: {
            create: data.detalles.map((item) => {
              const detalleOriginal = factura.detalles.find(
                (d) => d.productoId === item.productoId
              )!;
              return {
                productoId: item.productoId,
                cantidad: -item.cantidad,
                precioUnitario: detalleOriginal.precioUnitario,
                descuento: 0,
                subtotal: -(detalleOriginal.precioUnitario * item.cantidad),
              };
            }),
          },
        },
        include: {
          cliente: true,
          detalles: {
            include: {
              producto: true,
            },
          },
        },
      });

      return notaCredito;
    });

    return devolucion;
  },
};
