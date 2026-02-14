/// <reference types="jest" />
import { FacturaService } from '../modules/facturacion/factura.service';
import { ClienteService } from '../modules/facturacion/cliente.service';

// Mock Prisma
jest.mock('../config/database', () => ({
  __esModule: true,
  default: {
    cliente: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    factura: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
    },
    producto: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    movimientoInventario: {
      create: jest.fn(),
    },
    $transaction: jest.fn((callback) => callback({
      factura: {
        create: jest.fn().mockResolvedValue({
          id: 1,
          numeroFactura: 'F2026-000001',
          clienteId: null,
          metodoPago: 'efectivo',
          subtotal: 100,
          descuento: 0,
          impuestos: 0,
          total: 100,
          estado: 'pagada',
          detalles: [],
        }),
        update: jest.fn().mockResolvedValue({
          id: 1,
          estado: 'anulada',
        }),
        findUnique: jest.fn().mockResolvedValue({
          id: 1,
          estado: 'pagada',
          detalles: [{ productoId: 1, cantidad: 5 }],
        }),
      },
      producto: {
        findUnique: jest.fn().mockResolvedValue({
          id: 1,
          stockActual: 100,
          nombre: 'Tornillo',
        }),
        update: jest.fn(),
      },
      movimientoInventario: {
        create: jest.fn(),
      },
    })),
  },
}));

import prisma from '../config/database';

// ==================== CLIENTE SERVICE TESTS ====================

describe('ClienteService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('debe retornar todos los clientes', async () => {
      const mockClientes = [
        { id: 1, nombre: 'Juan Pérez', documento: '12345678' },
        { id: 2, nombre: 'María García', documento: '87654321' },
      ];
      (prisma.cliente.findMany as jest.Mock).mockResolvedValue(mockClientes);

      const result = await ClienteService.findAll();

      expect(result).toEqual(mockClientes);
      expect(prisma.cliente.findMany).toHaveBeenCalled();
    });

    it('debe filtrar clientes por búsqueda', async () => {
      const mockClientes = [{ id: 1, nombre: 'Juan Pérez', documento: '12345678' }];
      (prisma.cliente.findMany as jest.Mock).mockResolvedValue(mockClientes);

      const result = await ClienteService.findAll('Juan');

      expect(result).toEqual(mockClientes);
      expect(prisma.cliente.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { nombre: { contains: 'Juan' } },
            { documento: { contains: 'Juan' } },
            { telefono: { contains: 'Juan' } },
            { email: { contains: 'Juan' } },
          ],
        },
        include: { _count: { select: { facturas: true } } },
        orderBy: { nombre: 'asc' },
      });
    });
  });

  describe('findById', () => {
    it('debe retornar un cliente por ID', async () => {
      const mockCliente = { id: 1, nombre: 'Juan Pérez' };
      (prisma.cliente.findUnique as jest.Mock).mockResolvedValue(mockCliente);

      const result = await ClienteService.findById(1);

      expect(result).toEqual(mockCliente);
      expect(prisma.cliente.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: { 
          facturas: {
            orderBy: { fechaEmision: 'desc' },
            take: 10,
          },
          _count: { select: { facturas: true } },
        },
      });
    });
  });

  describe('create', () => {
    it('debe crear un nuevo cliente', async () => {
      const nuevoCliente = {
        nombre: 'Nuevo Cliente',
        documento: '11111111',
        telefono: '555-1234',
      };
      const mockCreado = { id: 1, ...nuevoCliente };
      (prisma.cliente.create as jest.Mock).mockResolvedValue(mockCreado);

      const result = await ClienteService.create(nuevoCliente);

      expect(result).toEqual(mockCreado);
      expect(prisma.cliente.create).toHaveBeenCalledWith({
        data: nuevoCliente,
      });
    });
  });

  describe('update', () => {
    it('debe actualizar un cliente existente', async () => {
      const datosActualizados = { nombre: 'Nombre Actualizado' };
      const mockActualizado = { id: 1, ...datosActualizados };
      (prisma.cliente.update as jest.Mock).mockResolvedValue(mockActualizado);

      const result = await ClienteService.update(1, datosActualizados);

      expect(result).toEqual(mockActualizado);
      expect(prisma.cliente.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: datosActualizados,
      });
    });
  });

  describe('delete', () => {
    it('debe eliminar un cliente sin facturas', async () => {
      const mockCliente = { id: 1, nombre: 'Cliente', _count: { facturas: 0 } };
      const mockEliminado = { id: 1, nombre: 'Cliente Eliminado' };
      (prisma.cliente.findUnique as jest.Mock).mockResolvedValue(mockCliente);
      (prisma.cliente.delete as jest.Mock).mockResolvedValue(mockEliminado);

      const result = await ClienteService.delete(1);

      expect(result).toEqual(mockEliminado);
      expect(prisma.cliente.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('no debe eliminar un cliente con facturas asociadas', async () => {
      const mockCliente = { id: 1, nombre: 'Cliente', _count: { facturas: 5 } };
      (prisma.cliente.findUnique as jest.Mock).mockResolvedValue(mockCliente);

      await expect(ClienteService.delete(1)).rejects.toThrow(
        'No se puede eliminar un cliente con facturas asociadas'
      );
    });
  });
});

// ==================== FACTURA SERVICE TESTS ====================

describe('FacturaService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generarNumeroFactura', () => {
    it('debe generar el primer número de factura del año', async () => {
      (prisma.factura.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await FacturaService.generarNumeroFactura();

      const año = new Date().getFullYear();
      expect(result).toBe(`F${año}-000001`);
    });

    it('debe incrementar el número de factura existente', async () => {
      const año = new Date().getFullYear();
      (prisma.factura.findFirst as jest.Mock).mockResolvedValue({
        numeroFactura: `F${año}-000005`,
      });

      const result = await FacturaService.generarNumeroFactura();

      expect(result).toBe(`F${año}-000006`);
    });
  });

  describe('findAll', () => {
    it('debe retornar todas las facturas', async () => {
      const mockFacturas = [
        { id: 1, numeroFactura: 'F2026-000001', total: 100 },
        { id: 2, numeroFactura: 'F2026-000002', total: 200 },
      ];
      (prisma.factura.findMany as jest.Mock).mockResolvedValue(mockFacturas);

      const result = await FacturaService.findAll();

      expect(result).toEqual(mockFacturas);
      expect(prisma.factura.findMany).toHaveBeenCalled();
    });

    it('debe filtrar facturas por estado', async () => {
      const mockFacturas = [{ id: 1, estado: 'pagada' }];
      (prisma.factura.findMany as jest.Mock).mockResolvedValue(mockFacturas);

      await FacturaService.findAll({ estado: 'pagada' });

      expect(prisma.factura.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { estado: 'pagada' },
        })
      );
    });

    it('debe filtrar facturas por cliente', async () => {
      (prisma.factura.findMany as jest.Mock).mockResolvedValue([]);

      await FacturaService.findAll({ clienteId: 5 });

      expect(prisma.factura.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { clienteId: 5 },
        })
      );
    });
  });

  describe('findById', () => {
    it('debe retornar una factura por ID', async () => {
      const mockFactura = { id: 1, numeroFactura: 'F2026-000001' };
      (prisma.factura.findUnique as jest.Mock).mockResolvedValue(mockFactura);

      const result = await FacturaService.findById(1);

      expect(result).toEqual(mockFactura);
    });
  });

  describe('create', () => {
    it('debe crear una factura con detalles', async () => {
      (prisma.factura.findFirst as jest.Mock).mockResolvedValue(null);

      const datosFactura = {
        metodoPago: 'efectivo',
        detalles: [
          { productoId: 1, cantidad: 2, precioUnitario: 50 },
        ],
      };

      const result = await FacturaService.create(datosFactura);

      expect(result).toBeDefined();
      expect(result.numeroFactura).toBe('F2026-000001');
      expect(prisma.$transaction).toHaveBeenCalled();
    });
  });

  describe('getEstadisticas', () => {
    it('debe retornar estadísticas de ventas', async () => {
      const mockFacturas = [
        { total: 100 },
        { total: 200 },
        { total: 300 },
      ];
      (prisma.factura.findMany as jest.Mock).mockResolvedValue(mockFacturas);
      (prisma.factura.aggregate as jest.Mock).mockResolvedValue({
        _sum: { total: 50 },
        _count: 2,
      });

      const result = await FacturaService.getEstadisticas();

      expect(result.totalVentas).toBe(600);
      expect(result.cantidadFacturas).toBe(3);
      expect(result.promedioVenta).toBe(200);
    });
  });

  describe('getVentasPorDia', () => {
    it('debe retornar ventas de los últimos 7 días', async () => {
      (prisma.factura.aggregate as jest.Mock).mockResolvedValue({
        _sum: { total: 100 },
        _count: 5,
      });

      const result = await FacturaService.getVentasPorDia();

      expect(result).toHaveLength(7);
      expect(prisma.factura.aggregate).toHaveBeenCalledTimes(7);
    });
  });
});
