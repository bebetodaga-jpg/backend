import { Router } from 'express';
import { MovimientoController } from './movimiento.controller';

const router = Router();

router.get('/', MovimientoController.getAll);
router.get('/resumen', MovimientoController.getResumen);
router.get('/producto/:productoId', MovimientoController.getByProducto);

export { router as movimientoRoutes };
