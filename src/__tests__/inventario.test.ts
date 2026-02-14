/// <reference types="jest" />
import { ProductoService } from '../modules/inventario/producto.service';
import { ProveedorService } from '../modules/inventario/proveedor.service';

// Mock de Prisma
jest.mock('../config/database', () => ({
  __esModule: true,
  default: {
    producto: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    categoria: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      upsert: jest.fn(),
    },
    proveedor: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    movimientoInventario: {
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  },
}));

import prisma from '../config/database';

describe('ProductoService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('debería retornar todos los productos', async () => {
      const mockProductos = [
        { id: 1, codigo: 'PROD001', nombre: 'Martillo', stockActual: 10 },
        { id: 2, codigo: 'PROD002', nombre: 'Destornillador', stockActual: 15 },
      ];

      (prisma.producto.findMany as jest.Mock).mockResolvedValue(mockProductos);

      const result = await ProductoService.findAll();

      expect(result).toEqual(mockProductos);
      expect(prisma.producto.findMany).toHaveBeenCalledWith({
        where: {},
        include: { categoria: true, proveedor: true },
        orderBy: { nombre: 'asc' },
      });
    });

    it('debería filtrar productos por búsqueda', async () => {
      const mockProductos = [
        { id: 1, codigo: 'PROD001', nombre: 'Martillo', stockActual: 10 },
      ];

      (prisma.producto.findMany as jest.Mock).mockResolvedValue(mockProductos);

      const result = await ProductoService.findAll('martillo');

      expect(result).toEqual(mockProductos);
      expect(prisma.producto.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { nombre: { contains: 'martillo' } },
            { codigo: { contains: 'martillo' } },
            { descripcion: { contains: 'martillo' } },
          ],
        },
        include: { categoria: true, proveedor: true },
        orderBy: { nombre: 'asc' },
      });
    });
  });

  describe('findById', () => {
    it('debería retornar un producto por ID', async () => {
      const mockProducto = {
        id: 1,
        codigo: 'PROD001',
        nombre: 'Martillo',
        stockActual: 10,
        movimientos: [],
      };

      (prisma.producto.findUnique as jest.Mock).mockResolvedValue(mockProducto);

      const result = await ProductoService.findById(1);

      expect(result).toEqual(mockProducto);
      expect(prisma.producto.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: {
          categoria: true,
          proveedor: true,
          movimientos: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      });
    });
  });

  describe('create', () => {
    it('debería crear un producto', async () => {
      const nuevoProducto = {
        codigo: 'PROD003',
        nombre: 'Llave inglesa',
        precioCompra: 50,
        precioVenta: 75,
      };

      const mockCreated = { id: 3, ...nuevoProducto, stockActual: 0, stockMinimo: 5 };
      (prisma.producto.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await ProductoService.create(nuevoProducto);

      expect(result).toEqual(mockCreated);
      expect(prisma.producto.create).toHaveBeenCalledWith({
        data: nuevoProducto,
        include: { categoria: true, proveedor: true },
      });
    });
  });

  describe('update', () => {
    it('debería actualizar un producto', async () => {
      const updateData = { nombre: 'Martillo actualizado' };
      const mockUpdated = { id: 1, codigo: 'PROD001', nombre: 'Martillo actualizado' };

      (prisma.producto.update as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await ProductoService.update(1, updateData);

      expect(result).toEqual(mockUpdated);
      expect(prisma.producto.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: updateData,
        include: { categoria: true, proveedor: true },
      });
    });
  });

  describe('delete', () => {
    it('debería eliminar un producto', async () => {
      (prisma.producto.delete as jest.Mock).mockResolvedValue({ id: 1 });

      await ProductoService.delete(1);

      expect(prisma.producto.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });
  });
});

describe('ProveedorService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('debería retornar todos los proveedores', async () => {
      const mockProveedores = [
        { id: 1, nombre: 'Proveedor A', _count: { productos: 5 } },
        { id: 2, nombre: 'Proveedor B', _count: { productos: 3 } },
      ];

      (prisma.proveedor.findMany as jest.Mock).mockResolvedValue(mockProveedores);

      const result = await ProveedorService.findAll();

      expect(result).toEqual(mockProveedores);
    });
  });

  describe('create', () => {
    it('debería crear un proveedor', async () => {
      const nuevoProveedor = {
        nombre: 'Proveedor Nuevo',
        telefono: '1234567890',
        email: 'proveedor@email.com',
      };

      const mockCreated = { id: 1, ...nuevoProveedor };
      (prisma.proveedor.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await ProveedorService.create(nuevoProveedor);

      expect(result).toEqual(mockCreated);
    });
  });

  describe('delete', () => {
    it('no debería eliminar proveedor con productos asociados', async () => {
      (prisma.proveedor.findUnique as jest.Mock).mockResolvedValue({
        id: 1,
        nombre: 'Proveedor A',
        _count: { productos: 5 },
      });

      await expect(ProveedorService.delete(1)).rejects.toThrow(
        'No se puede eliminar un proveedor con productos asociados'
      );
    });

    it('debería eliminar proveedor sin productos', async () => {
      (prisma.proveedor.findUnique as jest.Mock).mockResolvedValue({
        id: 1,
        nombre: 'Proveedor A',
        _count: { productos: 0 },
      });
      (prisma.proveedor.delete as jest.Mock).mockResolvedValue({ id: 1 });

      await ProveedorService.delete(1);

      expect(prisma.proveedor.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });
  });
});
