import { Router } from 'express';
import { CamaraController } from './camara.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Aplicar middleware de autenticación a todas las rutas excepto SSE
router.use((req, res, next) => {
  // SSE necesita manejar auth de forma especial
  if (req.path === '/events') {
    // Para SSE, verificar token en query string
    const token = req.query.token as string;
    if (token) {
      req.headers.authorization = `Bearer ${token}`;
    }
  }
  next();
});

router.use(authMiddleware);

// Estado y configuración
router.get('/status', CamaraController.getStatus);
router.get('/config', CamaraController.getConfig);
router.put('/config', CamaraController.updateConfig);

// Control de detección
router.post('/test', CamaraController.testConnection);
router.post('/start', CamaraController.startDetection);
router.post('/stop', CamaraController.stopDetection);
router.post('/capture', CamaraController.captureOnce);

// Captura de imagen
router.get('/snapshot', CamaraController.getSnapshot);

// Eventos en tiempo real (SSE)
router.get('/events', CamaraController.streamEvents);

// Detecciones recientes
router.get('/recent-detections', CamaraController.getRecentDetections);
router.post('/clear-recent', CamaraController.clearRecentDetections);

export default router;
