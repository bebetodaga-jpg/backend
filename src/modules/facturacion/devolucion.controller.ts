import { Request, Response } from 'express';
import { DevolucionService } from './devolucion.service';

export const devolucionController = {
  /**
   * Obtener todas las devoluciones
   */
  async findAll(req: Request, res: Response) {
    try {
      const { facturaId, estado, fechaInicio, fechaFin } = req.query;

      const filters: any = {};
      if (facturaId) filters.facturaId = parseInt(facturaId as string);
      if (estado) filters.estado = estado;
      if (fechaInicio) filters.fechaInicio = new Date(fechaInicio as string);
      if (fechaFin) filters.fechaFin = new Date(fechaFin as string);

      const devoluciones = await DevolucionService.findAll(filters);
      res.json(devoluciones);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Obtener una devolución por ID
   */
  async findById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const devolucion = await DevolucionService.findById(parseInt(id as string));

      if (!devolucion) {
        return res.status(404).json({ error: 'Devolución no encontrada' });
      }

      res.json(devolucion);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Obtener factura para devolución (con cantidades disponibles)
   */
  async getFacturaParaDevolucion(req: Request, res: Response) {
    try {
      const { facturaId } = req.params;
      const factura = await DevolucionService.getFacturaParaDevolucion(parseInt(facturaId as string));

      if (!factura) {
        return res.status(404).json({ error: 'Factura no encontrada' });
      }

      res.json(factura);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Crear una nueva devolución
   */
  async create(req: Request, res: Response) {
    try {
      const { facturaId, motivo, detalles } = req.body;

      if (!facturaId || !detalles || !Array.isArray(detalles) || detalles.length === 0) {
        return res.status(400).json({ 
          error: 'Debe proporcionar facturaId y al menos un detalle de devolución' 
        });
      }

      const devolucion = await DevolucionService.create({
        facturaId,
        motivo,
        detalles,
      });

      res.status(201).json(devolucion);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  /**
   * Actualizar estado de devolución
   */
  async updateEstado(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { estado } = req.body;

      if (!['pendiente', 'aprobada', 'rechazada'].includes(estado)) {
        return res.status(400).json({ 
          error: 'Estado inválido. Debe ser: pendiente, aprobada o rechazada' 
        });
      }

      const devolucion = await DevolucionService.updateEstado(parseInt(id as string), estado);
      res.json(devolucion);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  /**
   * Obtener estadísticas de devoluciones
   */
  async getEstadisticas(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;
      
      const estadisticas = await DevolucionService.getEstadisticas(
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined
      );
      
      res.json(estadisticas);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
