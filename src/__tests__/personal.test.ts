/// <reference types="jest" />
import { EmpleadoService } from '../modules/personal/empleado.service';
import { AsistenciaService } from '../modules/personal/asistencia.service';

// Mock de Prisma
jest.mock('../config/database', () => ({
  __esModule: true,
  default: {
    empleado: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    datosFaciales: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
    },
    registroAsistencia: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  },
}));

// Mock de FacialService
jest.mock('../modules/personal/facial.service', () => ({
  FacialService: {
    identificarEmpleado: jest.fn(),
    extraerYGuardarDescriptor: jest.fn(),
  },
}));

import prisma from '../config/database';

describe('EmpleadoService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('debería retornar todos los empleados', async () => {
      const mockEmpleados = [
        { id: 1, codigo: 'EMP001', nombre: 'Juan', apellido: 'Pérez', dni: '12345678', cargo: 'Vendedor' },
        { id: 2, codigo: 'EMP002', nombre: 'María', apellido: 'García', dni: '87654321', cargo: 'Cajera' },
      ];

      (prisma.empleado.findMany as jest.Mock).mockResolvedValue(mockEmpleados);

      const result = await EmpleadoService.findAll();

      expect(result).toEqual(mockEmpleados);
      expect(prisma.empleado.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          datosFaciales: {
            select: { id: true, createdAt: true },
          },
        },
        orderBy: { nombre: 'asc' },
      });
    });

    it('debería filtrar empleados por búsqueda', async () => {
      const mockEmpleados = [
        { id: 1, codigo: 'EMP001', nombre: 'Juan', apellido: 'Pérez', dni: '12345678', cargo: 'Vendedor' },
      ];

      (prisma.empleado.findMany as jest.Mock).mockResolvedValue(mockEmpleados);

      const result = await EmpleadoService.findAll({ search: 'Juan' });

      expect(result).toEqual(mockEmpleados);
      expect(prisma.empleado.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { nombre: { contains: 'Juan' } },
            { apellido: { contains: 'Juan' } },
            { dni: { contains: 'Juan' } },
            { codigo: { contains: 'Juan' } },
          ],
        },
        include: {
          datosFaciales: {
            select: { id: true, createdAt: true },
          },
        },
        orderBy: { nombre: 'asc' },
      });
    });

    it('debería filtrar empleados activos', async () => {
      const mockEmpleados = [
        { id: 1, codigo: 'EMP001', nombre: 'Juan', apellido: 'Pérez', activo: true },
      ];

      (prisma.empleado.findMany as jest.Mock).mockResolvedValue(mockEmpleados);

      const result = await EmpleadoService.findAll({ activo: true });

      expect(result).toEqual(mockEmpleados);
      expect(prisma.empleado.findMany).toHaveBeenCalledWith({
        where: { activo: true },
        include: {
          datosFaciales: {
            select: { id: true, createdAt: true },
          },
        },
        orderBy: { nombre: 'asc' },
      });
    });
  });

  describe('findById', () => {
    it('debería retornar un empleado por ID', async () => {
      const mockEmpleado = {
        id: 1,
        codigo: 'EMP001',
        nombre: 'Juan',
        apellido: 'Pérez',
        dni: '12345678',
        datosFaciales: { id: 1, createdAt: new Date() },
        asistencias: [],
      };

      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(mockEmpleado);

      const result = await EmpleadoService.findById(1);

      expect(result).toEqual(mockEmpleado);
      expect(prisma.empleado.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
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
    });

    it('debería retornar null si el empleado no existe', async () => {
      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await EmpleadoService.findById(999);

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('debería crear un nuevo empleado', async () => {
      const nuevoEmpleado = {
        codigo: 'EMP003',
        nombre: 'Carlos',
        apellido: 'López',
        dni: '11111111',
        cargo: 'Almacenero',
        horaEntrada: '08:00',
        horaSalida: '17:00',
      };

      const mockCreado = {
        id: 3,
        ...nuevoEmpleado,
        activo: true,
        fotoUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.empleado.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.empleado.create as jest.Mock).mockResolvedValue(mockCreado);

      const result = await EmpleadoService.create(nuevoEmpleado);

      expect(result).toEqual(mockCreado);
      expect(prisma.empleado.create).toHaveBeenCalledWith({
        data: nuevoEmpleado,
      });
    });

    it('debería lanzar error si el código ya existe', async () => {
      const empleadoExistente = { id: 1, codigo: 'EMP001' };

      (prisma.empleado.findFirst as jest.Mock).mockResolvedValue(empleadoExistente);

      await expect(
        EmpleadoService.create({
          codigo: 'EMP001',
          nombre: 'Test',
          apellido: 'Test',
          dni: '99999999',
          cargo: 'Test',
          horaEntrada: '08:00',
          horaSalida: '17:00',
        })
      ).rejects.toThrow('Ya existe un empleado con este código');
    });

    it('debería lanzar error si el DNI ya existe', async () => {
      (prisma.empleado.findFirst as jest.Mock)
        .mockResolvedValueOnce(null) // No existe por código
        .mockResolvedValueOnce({ id: 1, dni: '12345678' }); // Existe por DNI

      await expect(
        EmpleadoService.create({
          codigo: 'EMP999',
          nombre: 'Test',
          apellido: 'Test',
          dni: '12345678',
          cargo: 'Test',
          horaEntrada: '08:00',
          horaSalida: '17:00',
        })
      ).rejects.toThrow('Ya existe un empleado con este DNI');
    });
  });

  describe('update', () => {
    it('debería actualizar un empleado existente', async () => {
      const mockActualizado = {
        id: 1,
        codigo: 'EMP001',
        nombre: 'Juan Carlos',
        apellido: 'Pérez',
        cargo: 'Supervisor',
      };

      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue({ id: 1 });
      (prisma.empleado.update as jest.Mock).mockResolvedValue(mockActualizado);

      const result = await EmpleadoService.update(1, { nombre: 'Juan Carlos', cargo: 'Supervisor' });

      expect(result).toEqual(mockActualizado);
      expect(prisma.empleado.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { nombre: 'Juan Carlos', cargo: 'Supervisor' },
      });
    });

    it('debería lanzar error si el empleado no existe', async () => {
      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        EmpleadoService.update(999, { nombre: 'Test' })
      ).rejects.toThrow('Empleado no encontrado');
    });
  });

  describe('delete', () => {
    it('debería eliminar un empleado', async () => {
      const mockEmpleado = { id: 1, codigo: 'EMP001' };

      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(mockEmpleado);
      (prisma.empleado.delete as jest.Mock).mockResolvedValue(mockEmpleado);

      const result = await EmpleadoService.delete(1);

      expect(result).toEqual(mockEmpleado);
      expect(prisma.empleado.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('debería lanzar error si el empleado no existe', async () => {
      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(EmpleadoService.delete(999)).rejects.toThrow('Empleado no encontrado');
    });
  });
});

describe('AsistenciaService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('registrarManual', () => {
    it('debería registrar una entrada manual', async () => {
      const mockEmpleado = {
        id: 1,
        nombre: 'Juan',
        apellido: 'Pérez',
        horaEntrada: '08:00',
        activo: true,
      };

      const mockRegistro = {
        id: 1,
        empleadoId: 1,
        tipo: 'entrada',
        metodo: 'manual',
        tardanza: false,
        horaRegistro: new Date(),
        empleado: { id: 1, codigo: 'EMP001', nombre: 'Juan', apellido: 'Pérez' },
      };

      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(mockEmpleado);
      (prisma.registroAsistencia.create as jest.Mock).mockResolvedValue(mockRegistro);

      const result = await AsistenciaService.registrarManual({
        empleadoId: 1,
        tipo: 'entrada',
        metodo: 'manual',
      });

      expect(result).toEqual(mockRegistro);
      expect(prisma.registroAsistencia.create).toHaveBeenCalled();
    });

    it('debería lanzar error si el empleado no existe', async () => {
      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        AsistenciaService.registrarManual({
          empleadoId: 999,
          tipo: 'entrada',
        })
      ).rejects.toThrow('Empleado no encontrado');
    });

    it('debería lanzar error si el empleado está inactivo', async () => {
      const mockEmpleado = {
        id: 1,
        nombre: 'Juan',
        activo: false,
      };

      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(mockEmpleado);

      await expect(
        AsistenciaService.registrarManual({
          empleadoId: 1,
          tipo: 'entrada',
        })
      ).rejects.toThrow('El empleado está inactivo');
    });

    it('debería registrar una salida manual', async () => {
      const mockEmpleado = {
        id: 1,
        nombre: 'Juan',
        horaSalida: '17:00',
        activo: true,
      };

      const mockRegistro = {
        id: 2,
        empleadoId: 1,
        tipo: 'salida',
        metodo: 'manual',
        horaRegistro: new Date(),
      };

      (prisma.empleado.findUnique as jest.Mock).mockResolvedValue(mockEmpleado);
      (prisma.registroAsistencia.create as jest.Mock).mockResolvedValue(mockRegistro);

      const result = await AsistenciaService.registrarManual({
        empleadoId: 1,
        tipo: 'salida',
        metodo: 'manual',
      });

      expect(result.tipo).toBe('salida');
    });
  });

  describe('findAll', () => {
    it('debería retornar todos los registros de asistencia', async () => {
      const mockRegistros = [
        { id: 1, empleadoId: 1, tipo: 'entrada', horaRegistro: new Date() },
        { id: 2, empleadoId: 1, tipo: 'salida', horaRegistro: new Date() },
      ];

      (prisma.registroAsistencia.findMany as jest.Mock).mockResolvedValue(mockRegistros);

      const result = await AsistenciaService.findAll({});

      expect(result).toEqual(mockRegistros);
      expect(prisma.registroAsistencia.findMany).toHaveBeenCalled();
    });

    it('debería filtrar por empleadoId', async () => {
      const mockRegistros = [
        { id: 1, empleadoId: 1, tipo: 'entrada' },
      ];

      (prisma.registroAsistencia.findMany as jest.Mock).mockResolvedValue(mockRegistros);

      await AsistenciaService.findAll({ empleadoId: 1 });

      expect(prisma.registroAsistencia.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            empleadoId: 1,
          }),
        })
      );
    });

    it('debería filtrar por rango de fechas', async () => {
      const fechaInicio = new Date('2026-02-01');
      const fechaFin = new Date('2026-02-28');

      (prisma.registroAsistencia.findMany as jest.Mock).mockResolvedValue([]);

      await AsistenciaService.findAll({ fechaInicio, fechaFin });

      expect(prisma.registroAsistencia.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            horaRegistro: {
              gte: fechaInicio,
              lte: fechaFin,
            },
          }),
        })
      );
    });
  });

  describe('getHoy', () => {
    it('debería retornar los registros del día actual', async () => {
      const mockRegistros = [
        { id: 1, empleadoId: 1, tipo: 'entrada', horaRegistro: new Date() },
      ];

      (prisma.registroAsistencia.findMany as jest.Mock).mockResolvedValue(mockRegistros);

      const result = await AsistenciaService.getHoy();

      expect(result).toEqual(mockRegistros);
      expect(prisma.registroAsistencia.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            horaRegistro: expect.any(Object),
          }),
        })
      );
    });
  });

  describe('getResumenHoy', () => {
    it('debería retornar el resumen de asistencia del día', async () => {
      const mockEmpleados = [
        { id: 1, nombre: 'Juan', apellido: 'Pérez' },
        { id: 2, nombre: 'María', apellido: 'García' },
      ];

      const mockRegistros = [
        { id: 1, empleadoId: 1, tipo: 'entrada', tardanza: false },
      ];

      (prisma.empleado.findMany as jest.Mock).mockResolvedValue(mockEmpleados);
      (prisma.registroAsistencia.findMany as jest.Mock).mockResolvedValue(mockRegistros);

      const result = await AsistenciaService.getResumenHoy();

      expect(result).toHaveProperty('totalEmpleados');
      expect(result).toHaveProperty('presentes');
      expect(result).toHaveProperty('ausentes');
      expect(result).toHaveProperty('tardanzas');
    });
  });
});
