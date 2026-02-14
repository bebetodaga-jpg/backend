import { Router } from 'express';
import { ProveedorController } from './proveedor.controller';

const router = Router();

router.get('/', ProveedorController.getAll);
router.get('/:id', ProveedorController.getById);
router.post('/', ProveedorController.create);
router.put('/:id', ProveedorController.update);
router.delete('/:id', ProveedorController.delete);

export { router as proveedorRoutes };
