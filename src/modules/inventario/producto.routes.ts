import { Router } from 'express';
import { ProductoController } from './producto.controller';

const router = Router();

// Rutas especiales primero (antes de las rutas con parámetros)
router.get('/stock/bajo', ProductoController.getLowStock);
router.get('/filtros', ProductoController.getWithFilters);
router.get('/estadisticas', ProductoController.getEstadisticas);
router.get('/exportar', ProductoController.exportar);
router.post('/importar', ProductoController.importar);
router.get('/codigo/:codigo', ProductoController.getByCodigo);
router.get('/categoria/:categoriaId', ProductoController.getByCategoria);

// Rutas CRUD estándar
router.get('/', ProductoController.getAll);
router.get('/:id', ProductoController.getById);
router.post('/', ProductoController.create);
router.put('/:id', ProductoController.update);
router.delete('/:id', ProductoController.delete);

// Ruta para actualizar stock
router.post('/:id/stock', ProductoController.updateStock);

export { router as productoRoutes };
