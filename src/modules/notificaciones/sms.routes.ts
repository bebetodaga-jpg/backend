import { Router } from 'express';
import { smsController } from './sms.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authMiddleware);

// Configuración
router.get('/config', smsController.getConfig);
router.put('/config', smsController.saveConfig);

// Prueba
router.post('/prueba', smsController.enviarPrueba);

// Historial
router.get('/historial', smsController.getHistorial);

// Preferencias de usuario
router.put('/preferencias/:usuarioId', smsController.updatePreferencias);

export default router;
