import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Rutas públicas (sin autenticación)
router.post('/login', AuthController.login);
router.post('/register', AuthController.register);

// Rutas protegidas (requieren autenticación)
router.get('/me', authMiddleware, AuthController.getProfile);
router.post('/change-password', authMiddleware, AuthController.changePassword);
router.post('/verify', authMiddleware, AuthController.verifyToken);

export default router;
