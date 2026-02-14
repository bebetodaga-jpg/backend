import prisma from '../../config/database';
import { smsService } from '../notificaciones/sms.service';

export interface CreateProductoDTO {
  codigo: string;
  nombre: string;
  descripcion?: string;
  precioCompra: number;
  precioVenta: number;
  stockActual?: number;
  stockMinimo?: number;
  unidadMedida?: string;
  categoriaId?: number;
  proveedorId?: number;
}

export interface UpdateProductoDTO extends Partial<CreateProductoDTO> {}

export const ProductoService = {
  // Obtener todos los productos
  async findAll(search?: string) {
    const where = search
      ? {
          OR: [
            { nombre: { contains: search } },
            { codigo: { contains: search } },
            { descripcion: { contains: search } },
          ],
        }
      : {};

    return prisma.producto.findMany({
      where,
      include: {
        categoria: true,
        proveedor: true,
      },
      orderBy: { nombre: 'asc' },
    });
  },

  // Obtener producto por ID
  async findById(id: number) {
    return prisma.producto.findUnique({
      where: { id },
      include: {
        categoria: true,
        proveedor: true,
        movimientos: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });
  },

  // Obtener producto por código
  async findByCodigo(codigo: string) {
    return prisma.producto.findUnique({
      where: { codigo },
      include: {
        categoria: true,
        proveedor: true,
      },
    });
  },

  // Crear producto
  async create(data: CreateProductoDTO) {
    return prisma.producto.create({
      data,
      include: {
        categoria: true,
        proveedor: true,
      },
    });
  },

  // Actualizar producto
  async update(id: number, data: UpdateProductoDTO) {
    return prisma.producto.update({
      where: { id },
      data,
      include: {
        categoria: true,
        proveedor: true,
      },
    });
  },

  // Eliminar producto
  async delete(id: number) {
    return prisma.producto.delete({
      where: { id },
    });
  },

  // Obtener productos con stock bajo
  async findLowStock() {
    // Usamos $queryRaw para comparar stockActual <= stockMinimo
    const productos = await prisma.$queryRaw`
      SELECT p.*, c.nombre as categoriaNombre 
      FROM Producto p 
      LEFT JOIN Categoria c ON p.categoriaId = c.id 
      WHERE p.stockActual <= p.stockMinimo
    ` as any[];

    return productos.map(p => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      descripcion: p.descripcion,
      precioCompra: p.precioCompra,
      precioVenta: p.precioVenta,
      stockActual: p.stockActual,
      stockMinimo: p.stockMinimo,
      unidadMedida: p.unidadMedida,
      categoriaId: p.categoriaId,
      proveedorId: p.proveedorId,
      categoria: p.categoriaNombre ? { id: p.categoriaId, nombre: p.categoriaNombre } : null,
    }));
  },

  // Actualizar stock
  async updateStock(id: number, cantidad: number, tipo: 'entrada' | 'salida', motivo?: string) {
    const producto = await prisma.producto.findUnique({ where: { id } });
    if (!producto) throw new Error('Producto no encontrado');

    const nuevoStock = tipo === 'entrada' 
      ? producto.stockActual + cantidad 
      : producto.stockActual - cantidad;

    if (nuevoStock < 0) throw new Error('Stock insuficiente');

    // Actualizar stock y registrar movimiento
    const [productoActualizado] = await prisma.$transaction([
      prisma.producto.update({
        where: { id },
        data: { stockActual: nuevoStock },
      }),
      prisma.movimientoInventario.create({
        data: {
          productoId: id,
          tipo,
          cantidad,
          motivo,
        },
      }),
    ]);

    // Notificar por SMS si el stock quedó bajo el mínimo
    if (nuevoStock <= producto.stockMinimo) {
      smsService.notificarStockBajo({
        nombre: producto.nombre,
        stock: nuevoStock,
      }).catch(err => console.error('Error enviando SMS stock bajo:', err));
    }

    return productoActualizado;
  },

  // Obtener productos por categoría
  async findByCategoria(categoriaId: number) {
    return prisma.producto.findMany({
      where: { categoriaId },
      include: {
        categoria: true,
        proveedor: true,
      },
    });
  },

  // Filtros avanzados
  async findWithFilters(filters: {
    search?: string;
    categoriaId?: number;
    proveedorId?: number;
    precioMin?: number;
    precioMax?: number;
    stockBajo?: boolean;
    orderBy?: 'nombre' | 'precio' | 'stock' | 'fecha';
    orderDir?: 'asc' | 'desc';
  }) {
    const where: any = {};

    if (filters.search) {
      where.OR = [
        { nombre: { contains: filters.search } },
        { codigo: { contains: filters.search } },
        { descripcion: { contains: filters.search } },
      ];
    }

    if (filters.categoriaId) {
      where.categoriaId = filters.categoriaId;
    }

    if (filters.proveedorId) {
      where.proveedorId = filters.proveedorId;
    }

    if (filters.precioMin !== undefined || filters.precioMax !== undefined) {
      where.precioVenta = {};
      if (filters.precioMin !== undefined) where.precioVenta.gte = filters.precioMin;
      if (filters.precioMax !== undefined) where.precioVenta.lte = filters.precioMax;
    }

    let orderBy: any = { nombre: 'asc' };
    if (filters.orderBy) {
      const field = filters.orderBy === 'precio' ? 'precioVenta' 
        : filters.orderBy === 'stock' ? 'stockActual' 
        : filters.orderBy === 'fecha' ? 'createdAt' 
        : 'nombre';
      orderBy = { [field]: filters.orderDir || 'asc' };
    }

    const productos = await prisma.producto.findMany({
      where,
      include: {
        categoria: true,
        proveedor: true,
      },
      orderBy,
    });

    // Filtrar stock bajo en memoria si se solicita
    if (filters.stockBajo) {
      return productos.filter(p => p.stockActual <= p.stockMinimo);
    }

    return productos;
  },

  // Estadísticas del inventario
  async getEstadisticas() {
    const [totalProductos, totalCategorias, productosStockBajo, valorInventario] = await Promise.all([
      prisma.producto.count(),
      prisma.categoria.count(),
      prisma.$queryRaw`SELECT COUNT(*) as count FROM Producto WHERE stockActual <= stockMinimo` as Promise<[{count: number}]>,
      prisma.producto.aggregate({
        _sum: {
          stockActual: true,
        },
      }),
    ]);

    const valorTotal = await prisma.$queryRaw`
      SELECT SUM(stockActual * precioVenta) as valor FROM Producto
    ` as [{ valor: number }];

    return {
      totalProductos,
      totalCategorias,
      productosStockBajo: Number(productosStockBajo[0]?.count || 0),
      valorInventario: valorTotal[0]?.valor || 0,
    };
  },

  // Exportar productos a JSON
  async exportToJSON() {
    const productos = await prisma.producto.findMany({
      include: {
        categoria: { select: { nombre: true } },
        proveedor: { select: { nombre: true } },
      },
    });

    return productos.map(p => ({
      codigo: p.codigo,
      nombre: p.nombre,
      descripcion: p.descripcion,
      precioCompra: p.precioCompra,
      precioVenta: p.precioVenta,
      stockActual: p.stockActual,
      stockMinimo: p.stockMinimo,
      unidadMedida: p.unidadMedida,
      categoria: p.categoria?.nombre || '',
      proveedor: p.proveedor?.nombre || '',
    }));
  },

  // Importar productos desde JSON
  async importFromJSON(productos: any[]) {
    const resultados = {
      creados: 0,
      actualizados: 0,
      errores: [] as string[],
    };

    for (const prod of productos) {
      try {
        // Buscar o crear categoría
        let categoriaId: number | undefined;
        if (prod.categoria) {
          const categoria = await prisma.categoria.upsert({
            where: { nombre: prod.categoria },
            create: { nombre: prod.categoria },
            update: {},
          });
          categoriaId = categoria.id;
        }

        // Buscar proveedor por nombre
        let proveedorId: number | undefined;
        if (prod.proveedor) {
          const proveedor = await prisma.proveedor.findFirst({
            where: { nombre: prod.proveedor },
          });
          proveedorId = proveedor?.id;
        }

        // Crear o actualizar producto
        const existente = await prisma.producto.findUnique({
          where: { codigo: prod.codigo },
        });

        if (existente) {
          await prisma.producto.update({
            where: { codigo: prod.codigo },
            data: {
              nombre: prod.nombre,
              descripcion: prod.descripcion,
              precioCompra: prod.precioCompra,
              precioVenta: prod.precioVenta,
              stockActual: prod.stockActual,
              stockMinimo: prod.stockMinimo,
              unidadMedida: prod.unidadMedida,
              categoriaId,
              proveedorId,
            },
          });
          resultados.actualizados++;
        } else {
          await prisma.producto.create({
            data: {
              codigo: prod.codigo,
              nombre: prod.nombre,
              descripcion: prod.descripcion,
              precioCompra: prod.precioCompra,
              precioVenta: prod.precioVenta,
              stockActual: prod.stockActual || 0,
              stockMinimo: prod.stockMinimo || 5,
              unidadMedida: prod.unidadMedida || 'unidad',
              categoriaId,
              proveedorId,
            },
          });
          resultados.creados++;
        }
      } catch (error: any) {
        resultados.errores.push(`Error en ${prod.codigo}: ${error.message}`);
      }
    }

    return resultados;
  },
};
