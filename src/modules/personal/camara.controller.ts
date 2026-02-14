import { Request, Response } from 'express';
import { CameraService, cameraEvents } from './camara.service';

// Cola de eventos para SSE
const sseClients: Response[] = [];

export const CamaraController = {
  // GET /api/camara/status
  async getStatus(req: Request, res: Response) {
    try {
      const status = CameraService.getStatus();
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // GET /api/camara/config
  async getConfig(req: Request, res: Response) {
    try {
      const config = CameraService.getConfig();
      // No enviar credenciales
      res.json({
        ...config,
        password: config.password ? '***' : undefined,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // PUT /api/camara/config
  async updateConfig(req: Request, res: Response) {
    try {
      const { enabled, type, url, username, password, detectionInterval, minConfidence, saveCaptures } = req.body;

      const config = CameraService.updateConfig({
        enabled,
        type,
        url,
        username,
        password,
        detectionInterval: detectionInterval ? Number(detectionInterval) : undefined,
        minConfidence: minConfidence ? Number(minConfidence) : undefined,
        saveCaptures,
      });

      res.json({
        ...config,
        password: config.password ? '***' : undefined,
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  // POST /api/camara/test
  async testConnection(req: Request, res: Response) {
    try {
      const result = await CameraService.testConnection();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // POST /api/camara/start
  async startDetection(req: Request, res: Response) {
    try {
      const started = CameraService.startDetection();
      if (started) {
        res.json({ success: true, message: 'Detección iniciada' });
      } else {
        res.status(400).json({ success: false, message: 'No se pudo iniciar la detección' });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // POST /api/camara/stop
  async stopDetection(req: Request, res: Response) {
    try {
      CameraService.stopDetection();
      res.json({ success: true, message: 'Detección detenida' });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // POST /api/camara/capture
  async captureOnce(req: Request, res: Response) {
    try {
      const result = await CameraService.processDetection();
      res.json({
        success: true,
        detection: result,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // GET /api/camara/snapshot
  async getSnapshot(req: Request, res: Response) {
    try {
      const imageBuffer = await CameraService.captureImage();
      res.set('Content-Type', 'image/jpeg');
      res.send(imageBuffer);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // GET /api/camara/events - Server-Sent Events para detecciones en tiempo real
  async streamEvents(req: Request, res: Response) {
    // Configurar SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Enviar evento inicial
    res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date() })}\n\n`);

    // Agregar cliente a la lista
    sseClients.push(res);

    // Handler para detecciones
    const onDetection = (event: any) => {
      res.write(`data: ${JSON.stringify({ type: 'detection', ...event })}\n\n`);
    };

    const onError = (error: any) => {
      res.write(`data: ${JSON.stringify({ type: 'error', ...error })}\n\n`);
    };

    const onStarted = () => {
      res.write(`data: ${JSON.stringify({ type: 'started', timestamp: new Date() })}\n\n`);
    };

    const onStopped = () => {
      res.write(`data: ${JSON.stringify({ type: 'stopped', timestamp: new Date() })}\n\n`);
    };

    // Suscribir a eventos
    cameraEvents.on('detection', onDetection);
    cameraEvents.on('error', onError);
    cameraEvents.on('started', onStarted);
    cameraEvents.on('stopped', onStopped);

    // Cleanup cuando el cliente se desconecta
    req.on('close', () => {
      const index = sseClients.indexOf(res);
      if (index > -1) {
        sseClients.splice(index, 1);
      }
      
      cameraEvents.off('detection', onDetection);
      cameraEvents.off('error', onError);
      cameraEvents.off('started', onStarted);
      cameraEvents.off('stopped', onStopped);
    });
  },

  // GET /api/camara/recent-detections
  async getRecentDetections(req: Request, res: Response) {
    try {
      const detections = CameraService.getRecentDetections();
      res.json(detections);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // POST /api/camara/clear-recent
  async clearRecentDetections(req: Request, res: Response) {
    try {
      CameraService.clearRecentDetections();
      res.json({ success: true, message: 'Historial limpiado' });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
