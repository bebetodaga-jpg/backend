import { Request, Response } from 'express';
import { AsistenciaService } from './asistencia.service';
import fs from 'fs';
import path from 'path';

export const AsistenciaController = {
  // POST /api/asistencia/marcar - Marcar asistencia por reconocimiento facial
  async marcar(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Se requiere una imagen' });
      }

      const imageBuffer = fs.readFileSync(req.file.path);
      
      // Guardar foto de captura si está configurado
      let fotoCaptura: string | undefined;
      const guardarFoto = req.body.guardarFoto === 'true';
      
      if (guardarFoto) {
        const uploadDir = path.join(__dirname, '../../../uploads/asistencia');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        const timestamp = Date.now();
        const filename = `asist-${timestamp}.jpg`;
        const destPath = path.join(uploadDir, filename);
        fs.copyFileSync(req.file.path, destPath);
        fotoCaptura = `asistencia/${filename}`;
      }

      const resultado = await AsistenciaService.marcarPorReconocimiento(imageBuffer, fotoCaptura);

      // Limpiar archivo temporal
      fs.unlinkSync(req.file.path);

      if (!resultado.success) {
        return res.status(400).json(resultado);
      }

      res.json(resultado);
    } catch (error: any) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      console.error('Error marcando asistencia:', error);
      res.status(500).json({ error: error.message || 'Error al marcar asistencia' });
    }
  },

  // POST /api/asistencia/manual - Registro manual de asistencia
  async registrarManual(req: Request, res: Response) {
    try {
      const { empleadoId, tipo, observacion } = req.body;

      if (!empleadoId || !tipo) {
        return res.status(400).json({ error: 'empleadoId y tipo son requeridos' });
      }

      if (!['entrada', 'salida'].includes(tipo)) {
        return res.status(400).json({ error: 'tipo debe ser "entrada" o "salida"' });
      }

      const registro = await AsistenciaService.registrarManual({
        empleadoId: Number(empleadoId),
        tipo,
        metodo: 'manual',
        observacion,
      });

      res.status(201).json(registro);
    } catch (error: any) {
      console.error('Error registrando asistencia manual:', error);
      res.status(400).json({ error: error.message || 'Error al registrar' });
    }
  },

  // GET /api/asistencia - Listar registros con filtros
  async getAll(req: Request, res: Response) {
    try {
      const { empleadoId, tipo, fechaInicio, fechaFin, tardanza, page, limit } = req.query;

      const filters = {
        empleadoId: empleadoId ? Number(empleadoId) : undefined,
        tipo: tipo as 'entrada' | 'salida' | undefined,
        tardanza: tardanza !== undefined ? tardanza === 'true' : undefined,
        fechaInicio: fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin: fechaFin ? (() => {
          const fecha = new Date(fechaFin as string);
          fecha.setHours(23, 59, 59, 999);
          return fecha;
        })() : undefined,
      };

      const result = await AsistenciaService.findAll(
        filters,
        page ? Number(page) : 1,
        limit ? Number(limit) : 50
      );

      res.json(result);
    } catch (error: any) {
      console.error('Error obteniendo asistencia:', error);
      res.status(500).json({ error: 'Error al obtener registros' });
    }
  },

  // GET /api/asistencia/hoy - Registros del día
  async getHoy(req: Request, res: Response) {
    try {
      const registros = await AsistenciaService.getHoy();
      res.json(registros);
    } catch (error: any) {
      console.error('Error obteniendo registros de hoy:', error);
      res.status(500).json({ error: 'Error al obtener registros' });
    }
  },

  // GET /api/asistencia/resumen - Resumen del día
  async getResumen(req: Request, res: Response) {
    try {
      const resumen = await AsistenciaService.getResumenHoy();
      res.json(resumen);
    } catch (error: any) {
      console.error('Error obteniendo resumen:', error);
      res.status(500).json({ error: 'Error al obtener resumen' });
    }
  },

  // GET /api/asistencia/empleado/:id - Asistencia de un empleado
  async getByEmpleado(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { fechaInicio, fechaFin } = req.query;

      // Por defecto, últimos 30 días
      const fin = fechaFin 
        ? new Date(fechaFin as string) 
        : new Date();
      fin.setHours(23, 59, 59, 999);

      const inicio = fechaInicio
        ? new Date(fechaInicio as string)
        : new Date(fin.getTime() - 30 * 24 * 60 * 60 * 1000);
      inicio.setHours(0, 0, 0, 0);

      const resultado = await AsistenciaService.getAsistenciaEmpleado(
        Number(id),
        inicio,
        fin
      );

      res.json(resultado);
    } catch (error: any) {
      console.error('Error obteniendo asistencia de empleado:', error);
      res.status(500).json({ error: 'Error al obtener asistencia' });
    }
  },

  // DELETE /api/asistencia/:id - Eliminar registro
  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await AsistenciaService.delete(Number(id));
      res.json({ message: 'Registro eliminado correctamente' });
    } catch (error: any) {
      console.error('Error eliminando registro:', error);
      res.status(400).json({ error: error.message || 'Error al eliminar' });
    }
  },
};
