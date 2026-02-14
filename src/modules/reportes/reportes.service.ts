import prisma from '../../config/database';

export const ReportesService = {
  // Reporte de ventas por período
  async getVentasPorPeriodo(fechaInicio: Date, fechaFin: Date) {
    const facturas = await prisma.factura.findMany({
      where: {
        estado: { in: ['pagada', 'nota_credito'] },
        fechaEmision: {
          gte: fechaInicio,
          lte: fechaFin,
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
      orderBy: { fechaEmision: 'desc' },
    });

    const totales = await prisma.factura.aggregate({
      where: {
        estado: 'pagada',
        fechaEmision: {
          gte: fechaInicio,
          lte: fechaFin,
        },
      },
      _sum: { total: true, descuento: true },
      _count: true,
    });

    return {
      facturas,
      resumen: {
        totalVentas: totales._sum.total || 0,
        totalDescuentos: totales._sum.descuento || 0,
        cantidadFacturas: totales._count,
        promedioVenta: totales._count > 0 ? (totales._sum.total || 0) / totales._count : 0,
      },
    };
  },

  // Productos más vendidos
  async getProductosMasVendidos(limite: number = 10, fechaInicio?: Date, fechaFin?: Date) {
    const where: any = {
      factura: { estado: 'pagada' },
    };

    if (fechaInicio || fechaFin) {
      where.factura.fechaEmision = {};
      if (fechaInicio) where.factura.fechaEmision.gte = fechaInicio;
      if (fechaFin) where.factura.fechaEmision.lte = fechaFin;
    }

    const detalles = await prisma.detalleFactura.groupBy({
      by: ['productoId'],
      where,
      _sum: { cantidad: true, subtotal: true },
      orderBy: { _sum: { cantidad: 'desc' } },
      take: limite,
    });

    // Obtener información de los productos
    const productosConInfo = await Promise.all(
      detalles.map(async (d) => {
        const producto = await prisma.producto.findUnique({
          where: { id: d.productoId },
          select: { id: true, codigo: true, nombre: true, categoria: true },
        });
        return {
          producto,
          cantidadVendida: d._sum.cantidad || 0,
          totalVentas: d._sum.subtotal || 0,
        };
      })
    );

    return productosConInfo;
  },

  // Ventas por método de pago
  async getVentasPorMetodoPago(fechaInicio?: Date, fechaFin?: Date) {
    const where: any = { estado: 'pagada' };

    if (fechaInicio || fechaFin) {
      where.fechaEmision = {};
      if (fechaInicio) where.fechaEmision.gte = fechaInicio;
      if (fechaFin) where.fechaEmision.lte = fechaFin;
    }

    const resultado = await prisma.factura.groupBy({
      by: ['metodoPago'],
      where,
      _sum: { total: true },
      _count: true,
    });

    return resultado.map((r) => ({
      metodoPago: r.metodoPago,
      total: r._sum.total || 0,
      cantidad: r._count,
    }));
  },

  // Clientes top
  async getClientesTop(limite: number = 10, fechaInicio?: Date, fechaFin?: Date) {
    const where: any = { estado: 'pagada', clienteId: { not: null } };

    if (fechaInicio || fechaFin) {
      where.fechaEmision = {};
      if (fechaInicio) where.fechaEmision.gte = fechaInicio;
      if (fechaFin) where.fechaEmision.lte = fechaFin;
    }

    const resultado = await prisma.factura.groupBy({
      by: ['clienteId'],
      where,
      _sum: { total: true },
      _count: true,
      orderBy: { _sum: { total: 'desc' } },
      take: limite,
    });

    const clientesConInfo = await Promise.all(
      resultado.map(async (r) => {
        const cliente = await prisma.cliente.findUnique({
          where: { id: r.clienteId! },
        });
        return {
          cliente,
          totalCompras: r._sum.total || 0,
          cantidadCompras: r._count,
        };
      })
    );

    return clientesConInfo;
  },

  // Ventas por categoría
  async getVentasPorCategoria(fechaInicio?: Date, fechaFin?: Date) {
    const where: any = {
      factura: { estado: 'pagada' },
      producto: { categoriaId: { not: null } },
    };

    if (fechaInicio || fechaFin) {
      where.factura.fechaEmision = {};
      if (fechaInicio) where.factura.fechaEmision.gte = fechaInicio;
      if (fechaFin) where.factura.fechaEmision.lte = fechaFin;
    }

    // Obtener directamente por categoría
    const detalles = await prisma.detalleFactura.findMany({
      where,
      include: {
        producto: {
          include: { categoria: true },
        },
      },
    });

    // Agrupar por categoría
    const categoriaMap = new Map<string, { nombre: string; total: number; cantidad: number }>();

    for (const detalle of detalles) {
      const catNombre = detalle.producto.categoria?.nombre || 'Sin categoría';
      const existing = categoriaMap.get(catNombre) || { nombre: catNombre, total: 0, cantidad: 0 };
      existing.total += detalle.subtotal;
      existing.cantidad += detalle.cantidad;
      categoriaMap.set(catNombre, existing);
    }

    return Array.from(categoriaMap.values()).sort((a, b) => b.total - a.total);
  },

  // Reporte de inventario
  async getReporteInventario() {
    const productos = await prisma.producto.findMany({
      include: { categoria: true, proveedor: true },
      orderBy: { stockActual: 'asc' },
    });

    const resumen = {
      totalProductos: productos.length,
      productosStockBajo: productos.filter((p) => p.stockActual <= p.stockMinimo).length,
      productosSinStock: productos.filter((p) => p.stockActual === 0).length,
      valorInventario: productos.reduce((sum, p) => sum + p.precioVenta * p.stockActual, 0),
      costoInventario: productos.reduce((sum, p) => sum + p.precioCompra * p.stockActual, 0),
      gananciaPotencial: productos.reduce(
        (sum, p) => sum + (p.precioVenta - p.precioCompra) * p.stockActual,
        0
      ),
    };

    return {
      productos,
      resumen,
    };
  },

  // Movimientos de inventario
  async getMovimientosInventario(fechaInicio?: Date, fechaFin?: Date, productoId?: number) {
    const where: any = {};

    if (productoId) where.productoId = productoId;

    if (fechaInicio || fechaFin) {
      where.createdAt = {};
      if (fechaInicio) where.createdAt.gte = fechaInicio;
      if (fechaFin) where.createdAt.lte = fechaFin;
    }

    const movimientos = await prisma.movimientoInventario.findMany({
      where,
      include: {
        producto: {
          select: { id: true, codigo: true, nombre: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const resumen = {
      totalEntradas: movimientos
        .filter((m) => m.tipo === 'entrada')
        .reduce((sum, m) => sum + m.cantidad, 0),
      totalSalidas: movimientos
        .filter((m) => m.tipo === 'salida')
        .reduce((sum, m) => sum + m.cantidad, 0),
      totalMovimientos: movimientos.length,
    };

    return { movimientos, resumen };
  },

  // Ventas por hora del día
  async getVentasPorHora(fecha?: Date) {
    const fechaBase = fecha || new Date();
    const inicio = new Date(fechaBase);
    inicio.setHours(0, 0, 0, 0);
    const fin = new Date(fechaBase);
    fin.setHours(23, 59, 59, 999);

    const facturas = await prisma.factura.findMany({
      where: {
        estado: 'pagada',
        fechaEmision: {
          gte: inicio,
          lte: fin,
        },
      },
      select: { fechaEmision: true, total: true },
    });

    // Agrupar por hora
    const porHora = Array.from({ length: 24 }, (_, i) => ({
      hora: i,
      total: 0,
      cantidad: 0,
    }));

    for (const factura of facturas) {
      const hora = new Date(factura.fechaEmision).getHours();
      porHora[hora].total += factura.total;
      porHora[hora].cantidad++;
    }

    return porHora;
  },

  // Comparativa con período anterior
  async getComparativaPeriodos(fechaInicio: Date, fechaFin: Date) {
    const diasPeriodo = Math.ceil(
      (fechaFin.getTime() - fechaInicio.getTime()) / (1000 * 60 * 60 * 24)
    );

    const fechaInicioAnterior = new Date(fechaInicio);
    fechaInicioAnterior.setDate(fechaInicioAnterior.getDate() - diasPeriodo);
    const fechaFinAnterior = new Date(fechaFin);
    fechaFinAnterior.setDate(fechaFinAnterior.getDate() - diasPeriodo);

    const [actual, anterior] = await Promise.all([
      prisma.factura.aggregate({
        where: {
          estado: 'pagada',
          fechaEmision: { gte: fechaInicio, lte: fechaFin },
        },
        _sum: { total: true },
        _count: true,
      }),
      prisma.factura.aggregate({
        where: {
          estado: 'pagada',
          fechaEmision: { gte: fechaInicioAnterior, lte: fechaFinAnterior },
        },
        _sum: { total: true },
        _count: true,
      }),
    ]);

    const totalActual = actual._sum.total || 0;
    const totalAnterior = anterior._sum.total || 0;
    const variacion = totalAnterior > 0
      ? ((totalActual - totalAnterior) / totalAnterior) * 100
      : totalActual > 0 ? 100 : 0;

    return {
      periodoActual: {
        fechaInicio,
        fechaFin,
        totalVentas: totalActual,
        cantidadFacturas: actual._count,
      },
      periodoAnterior: {
        fechaInicio: fechaInicioAnterior,
        fechaFin: fechaFinAnterior,
        totalVentas: totalAnterior,
        cantidadFacturas: anterior._count,
      },
      variacionPorcentaje: variacion,
    };
  },
};
