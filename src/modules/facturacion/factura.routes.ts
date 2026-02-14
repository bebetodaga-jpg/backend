import { Router } from 'express';
import { FacturaController } from './factura.controller';

const router = Router();

// Rutas especiales primero
router.get('/estadisticas', FacturaController.getEstadisticas);
router.get('/ventas-por-dia', FacturaController.getVentasPorDia);
router.get('/numero/:numero', FacturaController.getByNumero);

// CRUD
router.get('/', FacturaController.getAll);
router.get('/:id', FacturaController.getById);
router.get('/:id/pdf', FacturaController.getPDF);
router.post('/', FacturaController.create);
router.post('/:id/anular', FacturaController.anular);
router.post('/:id/devolucion', FacturaController.procesarDevolucion);
router.post('/:id/enviar-sunat', FacturaController.enviarSunat);

export { router as facturaRoutes };
