import { Router } from 'express';
import { devolucionController } from './devolucion.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authMiddleware);

// GET /api/devoluciones - Listar devoluciones
router.get('/', devolucionController.findAll);

// GET /api/devoluciones/estadisticas - Estadísticas de devoluciones
router.get('/estadisticas', devolucionController.getEstadisticas);

// GET /api/devoluciones/factura/:facturaId - Obtener factura para devolución
router.get('/factura/:facturaId', devolucionController.getFacturaParaDevolucion);

// GET /api/devoluciones/:id - Obtener devolución por ID
router.get('/:id', devolucionController.findById);

// POST /api/devoluciones - Crear devolución
router.post('/', devolucionController.create);

// PATCH /api/devoluciones/:id/estado - Actualizar estado
router.patch('/:id/estado', devolucionController.updateEstado);

export default router;
