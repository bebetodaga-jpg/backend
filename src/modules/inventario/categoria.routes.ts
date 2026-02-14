import { Router } from 'express';
import { CategoriaController } from './categoria.controller';

const router = Router();

router.get('/', CategoriaController.getAll);
router.get('/:id', CategoriaController.getById);
router.post('/', CategoriaController.create);
router.put('/:id', CategoriaController.update);
router.delete('/:id', CategoriaController.delete);

export { router as categoriaRoutes };
