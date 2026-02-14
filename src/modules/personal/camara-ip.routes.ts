import { Router } from 'express';
import { camaraIPController } from './camara-ip.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authMiddleware);

// Configuración
router.get('/config', camaraIPController.getConfig);
router.put('/config', camaraIPController.saveConfig);

// Control de stream
router.post('/start', camaraIPController.startStream);
router.post('/stop', camaraIPController.stopStream);
router.get('/status', camaraIPController.getStatus);

// Test y captura
router.post('/test', camaraIPController.testConnection);
router.get('/capture', camaraIPController.captureFrame);

// Stream MJPEG (para mostrar en <img> o <video>)
router.get('/stream.mjpeg', camaraIPController.mjpegStream);

// Reconocimiento facial desde cámara
router.post('/reconocer', camaraIPController.reconocerDesdeCamera);

export default router;
