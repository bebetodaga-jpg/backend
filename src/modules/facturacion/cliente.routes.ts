import { Router } from 'express';
import { ClienteController } from './cliente.controller';

const router = Router();

router.get('/', ClienteController.getAll);
router.get('/:id', ClienteController.getById);
router.get('/documento/:documento', ClienteController.getByDocumento);
router.get('/:id/estadisticas', ClienteController.getEstadisticas);
router.post('/', ClienteController.create);
router.put('/:id', ClienteController.update);
router.delete('/:id', ClienteController.delete);

export { router as clienteRoutes };
