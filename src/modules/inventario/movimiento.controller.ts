import { Request, Response } from 'express';
import { MovimientoService } from './movimiento.service';

export const MovimientoController = {
  // GET /api/movimientos
  async getAll(req: Request, res: Response) {
    try {
      const { productoId, tipo, fechaInicio, fechaFin, page, limit } = req.query;

      // Parse fechaFin to include the entire day (set to 23:59:59.999)
      let fechaFinParsed: Date | undefined;
      if (fechaFin && fechaFin !== '') {
        fechaFinParsed = new Date(fechaFin as string);
        fechaFinParsed.setHours(23, 59, 59, 999);
      }

      const filters = {
        productoId: productoId ? Number(productoId) : undefined,
        tipo: (tipo && tipo !== '') ? tipo as 'entrada' | 'salida' : undefined,
        fechaInicio: (fechaInicio && fechaInicio !== '') ? new Date(fechaInicio as string) : undefined,
        fechaFin: fechaFinParsed,
      };

      const result = await MovimientoService.findAll(
        filters,
        page ? Number(page) : 1,
        limit ? Number(limit) : 50
      );

      res.json(result);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener movimientos' });
    }
  },

  // GET /api/movimientos/producto/:productoId
  async getByProducto(req: Request, res: Response) {
    try {
      const { productoId } = req.params;
      const movimientos = await MovimientoService.findByProducto(Number(productoId));
      res.json(movimientos);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener movimientos del producto' });
    }
  },

  // GET /api/movimientos/resumen
  async getResumen(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;

      const inicio = fechaInicio
        ? new Date(fechaInicio as string)
        : new Date(new Date().setDate(new Date().getDate() - 30));
      const fin = fechaFin ? new Date(fechaFin as string) : new Date();

      const resumen = await MovimientoService.getResumen(inicio, fin);
      res.json(resumen);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener resumen de movimientos' });
    }
  },
};
