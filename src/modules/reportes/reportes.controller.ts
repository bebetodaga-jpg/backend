import { Request, Response } from 'express';
import { ReportesService } from './reportes.service';

export const ReportesController = {
  // Reporte de ventas por período
  async getVentasPorPeriodo(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;

      if (!fechaInicio || !fechaFin) {
        return res.status(400).json({ error: 'Se requiere fechaInicio y fechaFin' });
      }

      const resultado = await ReportesService.getVentasPorPeriodo(
        new Date(fechaInicio as string),
        new Date(fechaFin as string)
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo reporte de ventas:', error);
      res.status(500).json({ error: 'Error al obtener reporte de ventas' });
    }
  },

  // Productos más vendidos
  async getProductosMasVendidos(req: Request, res: Response) {
    try {
      const { limite, fechaInicio, fechaFin } = req.query;

      const resultado = await ReportesService.getProductosMasVendidos(
        limite ? parseInt(limite as string) : 10,
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo productos más vendidos:', error);
      res.status(500).json({ error: 'Error al obtener productos más vendidos' });
    }
  },

  // Ventas por método de pago
  async getVentasPorMetodoPago(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;

      const resultado = await ReportesService.getVentasPorMetodoPago(
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo ventas por método de pago:', error);
      res.status(500).json({ error: 'Error al obtener ventas por método de pago' });
    }
  },

  // Clientes top
  async getClientesTop(req: Request, res: Response) {
    try {
      const { limite, fechaInicio, fechaFin } = req.query;

      const resultado = await ReportesService.getClientesTop(
        limite ? parseInt(limite as string) : 10,
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo clientes top:', error);
      res.status(500).json({ error: 'Error al obtener clientes top' });
    }
  },

  // Ventas por categoría
  async getVentasPorCategoria(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;

      const resultado = await ReportesService.getVentasPorCategoria(
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo ventas por categoría:', error);
      res.status(500).json({ error: 'Error al obtener ventas por categoría' });
    }
  },

  // Reporte de inventario
  async getReporteInventario(_req: Request, res: Response) {
    try {
      const resultado = await ReportesService.getReporteInventario();
      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo reporte de inventario:', error);
      res.status(500).json({ error: 'Error al obtener reporte de inventario' });
    }
  },

  // Movimientos de inventario
  async getMovimientosInventario(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin, productoId } = req.query;

      const resultado = await ReportesService.getMovimientosInventario(
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined,
        productoId ? parseInt(productoId as string) : undefined
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo movimientos de inventario:', error);
      res.status(500).json({ error: 'Error al obtener movimientos de inventario' });
    }
  },

  // Ventas por hora
  async getVentasPorHora(req: Request, res: Response) {
    try {
      const { fecha } = req.query;

      const resultado = await ReportesService.getVentasPorHora(
        fecha ? new Date(fecha as string) : undefined
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo ventas por hora:', error);
      res.status(500).json({ error: 'Error al obtener ventas por hora' });
    }
  },

  // Comparativa de períodos
  async getComparativaPeriodos(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;

      if (!fechaInicio || !fechaFin) {
        return res.status(400).json({ error: 'Se requiere fechaInicio y fechaFin' });
      }

      const resultado = await ReportesService.getComparativaPeriodos(
        new Date(fechaInicio as string),
        new Date(fechaFin as string)
      );

      res.json(resultado);
    } catch (error) {
      console.error('Error obteniendo comparativa de períodos:', error);
      res.status(500).json({ error: 'Error al obtener comparativa de períodos' });
    }
  },
};
