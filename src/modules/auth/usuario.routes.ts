import { Router } from 'express';
import { UsuarioController } from './usuario.controller';
import { authMiddleware, adminOnly } from '../../common/middleware/auth.middleware';

const router = Router();

// Todas las rutas requieren autenticación y rol de administrador
router.use(authMiddleware);
router.use(adminOnly);

router.get('/', UsuarioController.getAll);
router.get('/:id', UsuarioController.getById);
router.post('/', UsuarioController.create);
router.put('/:id', UsuarioController.update);
router.post('/:id/reset-password', UsuarioController.resetPassword);
router.post('/:id/toggle-activo', UsuarioController.toggleActivo);
router.delete('/:id', UsuarioController.delete);

export default router;
