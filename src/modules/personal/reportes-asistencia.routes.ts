import { Router } from 'express';
import { reportesAsistenciaController } from './reportes-asistencia.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authMiddleware);

// GET /api/reportes/asistencia/resumen - Resumen general
router.get('/resumen', reportesAsistenciaController.getResumenGeneral);

// GET /api/reportes/asistencia/por-dia - Asistencia por día (para gráfico)
router.get('/por-dia', reportesAsistenciaController.getAsistenciaPorDia);

// GET /api/reportes/asistencia/por-empleado - Estadísticas por empleado
router.get('/por-empleado', reportesAsistenciaController.getAsistenciaPorEmpleado);

// GET /api/reportes/asistencia/horas-trabajadas - Horas trabajadas por empleado
router.get('/horas-trabajadas', reportesAsistenciaController.getHorasTrabajadas);

// GET /api/reportes/asistencia/ranking-puntualidad - Ranking de puntualidad
router.get('/ranking-puntualidad', reportesAsistenciaController.getRankingPuntualidad);

// GET /api/reportes/asistencia/metodos - Distribución de métodos de registro
router.get('/metodos', reportesAsistenciaController.getDistribucionMetodos);

export default router;
