import { Request, Response } from 'express';
import { EmpleadoService } from './empleado.service';
import path from 'path';
import fs from 'fs';

export const EmpleadoController = {
  // GET /api/empleados
  async getAll(req: Request, res: Response) {
    try {
      const { activo, cargo, search } = req.query;

      const filters = {
        activo: activo !== undefined ? activo === 'true' : undefined,
        cargo: cargo as string | undefined,
        search: search as string | undefined,
      };

      const empleados = await EmpleadoService.findAll(filters);
      res.json(empleados);
    } catch (error) {
      console.error('Error al obtener empleados:', error);
      res.status(500).json({ error: 'Error al obtener empleados' });
    }
  },

  // GET /api/empleados/estadisticas
  async getEstadisticas(req: Request, res: Response) {
    try {
      const estadisticas = await EmpleadoService.getEstadisticas();
      res.json(estadisticas);
    } catch (error) {
      console.error('Error al obtener estadísticas:', error);
      res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
  },

  // GET /api/empleados/cargos
  async getCargos(req: Request, res: Response) {
    try {
      const cargos = await EmpleadoService.getCargos();
      res.json(cargos);
    } catch (error) {
      console.error('Error al obtener cargos:', error);
      res.status(500).json({ error: 'Error al obtener cargos' });
    }
  },

  // GET /api/empleados/:id
  async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const empleado = await EmpleadoService.findById(Number(id));

      if (!empleado) {
        return res.status(404).json({ error: 'Empleado no encontrado' });
      }

      res.json(empleado);
    } catch (error) {
      console.error('Error al obtener empleado:', error);
      res.status(500).json({ error: 'Error al obtener empleado' });
    }
  },

  // GET /api/empleados/codigo/:codigo
  async getByCodigo(req: Request, res: Response) {
    try {
      const codigo = req.params.codigo as string;
      const empleado = await EmpleadoService.findByCodigo(codigo);

      if (!empleado) {
        return res.status(404).json({ error: 'Empleado no encontrado' });
      }

      res.json(empleado);
    } catch (error) {
      console.error('Error al obtener empleado:', error);
      res.status(500).json({ error: 'Error al obtener empleado' });
    }
  },

  // GET /api/empleados/dni/:dni
  async getByDni(req: Request, res: Response) {
    try {
      const dni = req.params.dni as string;
      const empleado = await EmpleadoService.findByDni(dni);

      if (!empleado) {
        return res.status(404).json({ error: 'Empleado no encontrado' });
      }

      res.json(empleado);
    } catch (error) {
      console.error('Error al obtener empleado:', error);
      res.status(500).json({ error: 'Error al obtener empleado' });
    }
  },

  // POST /api/empleados
  async create(req: Request, res: Response) {
    try {
      const { codigo, nombre, apellido, dni, cargo, horaEntrada, horaSalida, activo } = req.body;

      // Validaciones básicas
      if (!codigo || !nombre || !apellido || !dni || !cargo || !horaEntrada || !horaSalida) {
        return res.status(400).json({
          error: 'Campos requeridos: codigo, nombre, apellido, dni, cargo, horaEntrada, horaSalida',
        });
      }

      // Validar formato de DNI (8 dígitos para Perú)
      if (!/^\d{8}$/.test(dni)) {
        return res.status(400).json({ error: 'El DNI debe tener 8 dígitos' });
      }

      const empleado = await EmpleadoService.create({
        codigo,
        nombre,
        apellido,
        dni,
        cargo,
        horaEntrada,
        horaSalida,
        activo,
      });

      res.status(201).json(empleado);
    } catch (error: any) {
      console.error('Error al crear empleado:', error);
      res.status(400).json({ error: error.message || 'Error al crear empleado' });
    }
  },

  // PUT /api/empleados/:id
  async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = req.body;

      // Validar DNI si se proporciona
      if (data.dni && !/^\d{8}$/.test(data.dni)) {
        return res.status(400).json({ error: 'El DNI debe tener 8 dígitos' });
      }

      const empleado = await EmpleadoService.update(Number(id), data);
      res.json(empleado);
    } catch (error: any) {
      console.error('Error al actualizar empleado:', error);
      res.status(400).json({ error: error.message || 'Error al actualizar empleado' });
    }
  },

  // DELETE /api/empleados/:id
  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await EmpleadoService.delete(Number(id));
      res.json({ message: 'Empleado eliminado correctamente' });
    } catch (error: any) {
      console.error('Error al eliminar empleado:', error);
      res.status(400).json({ error: error.message || 'Error al eliminar empleado' });
    }
  },

  // PATCH /api/empleados/:id/toggle-activo
  async toggleActivo(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const empleado = await EmpleadoService.toggleActivo(Number(id));
      res.json(empleado);
    } catch (error: any) {
      console.error('Error al cambiar estado:', error);
      res.status(400).json({ error: error.message || 'Error al cambiar estado' });
    }
  },

  // POST /api/empleados/:id/foto
  async uploadFoto(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!req.file) {
        return res.status(400).json({ error: 'No se proporcionó ninguna imagen' });
      }

      // Verificar que el empleado existe
      const empleadoExiste = await EmpleadoService.findById(Number(id));
      if (!empleadoExiste) {
        // Eliminar archivo subido
        fs.unlinkSync(req.file.path);
        return res.status(404).json({ error: 'Empleado no encontrado' });
      }

      // Si había foto anterior, eliminarla
      if (empleadoExiste.fotoUrl) {
        const oldPath = path.join(__dirname, '../../../uploads', empleadoExiste.fotoUrl);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }

      // Guardar ruta relativa
      const fotoUrl = `empleados/${req.file.filename}`;
      const empleado = await EmpleadoService.updateFoto(Number(id), fotoUrl);

      res.json(empleado);
    } catch (error: any) {
      console.error('Error al subir foto:', error);
      res.status(500).json({ error: error.message || 'Error al subir foto' });
    }
  },

  // GET /api/empleados/activos
  async getActivos(req: Request, res: Response) {
    try {
      const empleados = await EmpleadoService.findActivos();
      res.json(empleados);
    } catch (error) {
      console.error('Error al obtener empleados activos:', error);
      res.status(500).json({ error: 'Error al obtener empleados activos' });
    }
  },
};
