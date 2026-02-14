import { Request, Response } from 'express';
import { FacialService } from './facial.service';
import fs from 'fs';

export const FacialController = {
  // POST /api/facial/registrar/:empleadoId
  async registrarRostro(req: Request, res: Response) {
    try {
      const { empleadoId } = req.params;

      if (!req.file) {
        return res.status(400).json({ error: 'Se requiere una imagen del rostro' });
      }

      // Leer imagen del archivo subido
      const imageBuffer = fs.readFileSync(req.file.path);

      await FacialService.registrarRostro(Number(empleadoId), imageBuffer);

      // Eliminar archivo temporal
      fs.unlinkSync(req.file.path);

      res.json({ 
        success: true, 
        message: 'Rostro registrado correctamente' 
      });
    } catch (error: any) {
      // Limpiar archivo si existe
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      console.error('Error registrando rostro:', error);
      res.status(400).json({ error: error.message || 'Error al registrar rostro' });
    }
  },

  // POST /api/facial/identificar
  async identificar(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Se requiere una imagen' });
      }

      const imageBuffer = fs.readFileSync(req.file.path);
      const resultado = await FacialService.identificarEmpleado(imageBuffer);

      // Eliminar archivo temporal
      fs.unlinkSync(req.file.path);

      res.json(resultado);
    } catch (error: any) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      console.error('Error identificando:', error);
      res.status(500).json({ error: error.message || 'Error al identificar' });
    }
  },

  // POST /api/facial/verificar/:empleadoId
  async verificar(req: Request, res: Response) {
    try {
      const { empleadoId } = req.params;

      if (!req.file) {
        return res.status(400).json({ error: 'Se requiere una imagen' });
      }

      const imageBuffer = fs.readFileSync(req.file.path);
      const resultado = await FacialService.verificarEmpleado(Number(empleadoId), imageBuffer);

      fs.unlinkSync(req.file.path);

      res.json(resultado);
    } catch (error: any) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      console.error('Error verificando:', error);
      res.status(400).json({ error: error.message || 'Error al verificar' });
    }
  },

  // DELETE /api/facial/:empleadoId
  async eliminarRostro(req: Request, res: Response) {
    try {
      const { empleadoId } = req.params;
      await FacialService.eliminarRostro(Number(empleadoId));
      res.json({ success: true, message: 'Datos faciales eliminados' });
    } catch (error: any) {
      console.error('Error eliminando rostro:', error);
      res.status(400).json({ error: error.message || 'Error al eliminar' });
    }
  },

  // GET /api/facial/estadisticas
  async getEstadisticas(req: Request, res: Response) {
    try {
      const stats = await FacialService.getEstadisticas();
      res.json(stats);
    } catch (error: any) {
      console.error('Error obteniendo estadísticas:', error);
      res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
  },

  // POST /api/facial/detectar
  async detectar(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Se requiere una imagen' });
      }

      const imageBuffer = fs.readFileSync(req.file.path);
      const resultado = await FacialService.detectFace(imageBuffer);

      fs.unlinkSync(req.file.path);

      res.json({
        detected: resultado.detected,
        confidence: resultado.confidence,
        box: resultado.box,
      });
    } catch (error: any) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      console.error('Error detectando:', error);
      res.status(500).json({ error: error.message || 'Error al detectar' });
    }
  },
};
