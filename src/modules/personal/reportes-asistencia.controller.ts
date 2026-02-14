import { Request, Response } from 'express';
import { reportesAsistenciaService } from './reportes-asistencia.service';

export const reportesAsistenciaController = {
  /**
   * GET /api/reportes/asistencia/resumen
   */
  async getResumenGeneral(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin, empleadoId } = req.query;
      
      const resumen = await reportesAsistenciaService.getResumenGeneral({
        fechaInicio: fechaInicio as string,
        fechaFin: fechaFin as string,
        empleadoId: empleadoId ? Number(empleadoId) : undefined,
      });
      
      res.json(resumen);
    } catch (error) {
      console.error('Error en getResumenGeneral:', error);
      res.status(500).json({ error: 'Error al obtener resumen de asistencia' });
    }
  },

  /**
   * GET /api/reportes/asistencia/por-dia
   */
  async getAsistenciaPorDia(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;
      
      const datos = await reportesAsistenciaService.getAsistenciaPorDia({
        fechaInicio: fechaInicio as string,
        fechaFin: fechaFin as string,
      });
      
      res.json(datos);
    } catch (error) {
      console.error('Error en getAsistenciaPorDia:', error);
      res.status(500).json({ error: 'Error al obtener asistencia por día' });
    }
  },

  /**
   * GET /api/reportes/asistencia/por-empleado
   */
  async getAsistenciaPorEmpleado(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;
      
      const datos = await reportesAsistenciaService.getAsistenciaPorEmpleado({
        fechaInicio: fechaInicio as string,
        fechaFin: fechaFin as string,
      });
      
      res.json(datos);
    } catch (error) {
      console.error('Error en getAsistenciaPorEmpleado:', error);
      res.status(500).json({ error: 'Error al obtener asistencia por empleado' });
    }
  },

  /**
   * GET /api/reportes/asistencia/horas-trabajadas
   */
  async getHorasTrabajadas(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;
      
      const datos = await reportesAsistenciaService.getHorasTrabajadas({
        fechaInicio: fechaInicio as string,
        fechaFin: fechaFin as string,
      });
      
      res.json(datos);
    } catch (error) {
      console.error('Error en getHorasTrabajadas:', error);
      res.status(500).json({ error: 'Error al obtener horas trabajadas' });
    }
  },

  /**
   * GET /api/reportes/asistencia/ranking-puntualidad
   */
  async getRankingPuntualidad(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin, limite } = req.query;
      
      const datos = await reportesAsistenciaService.getRankingPuntualidad(
        {
          fechaInicio: fechaInicio as string,
          fechaFin: fechaFin as string,
        },
        limite ? Number(limite) : 10
      );
      
      res.json(datos);
    } catch (error) {
      console.error('Error en getRankingPuntualidad:', error);
      res.status(500).json({ error: 'Error al obtener ranking de puntualidad' });
    }
  },

  /**
   * GET /api/reportes/asistencia/metodos
   */
  async getDistribucionMetodos(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;
      
      const datos = await reportesAsistenciaService.getDistribucionMetodos({
        fechaInicio: fechaInicio as string,
        fechaFin: fechaFin as string,
      });
      
      res.json(datos);
    } catch (error) {
      console.error('Error en getDistribucionMetodos:', error);
      res.status(500).json({ error: 'Error al obtener distribución de métodos' });
    }
  },
};
