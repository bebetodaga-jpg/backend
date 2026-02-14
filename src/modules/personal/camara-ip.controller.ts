import { Request, Response } from 'express';
import { rtspStreamService } from './rtsp-stream.service';
import { FacialService } from './facial.service';
import { AsistenciaService } from './asistencia.service';

export const camaraIPController = {
  /**
   * Obtiene la configuración de la cámara
   */
  async getConfig(_req: Request, res: Response) {
    try {
      const config = await rtspStreamService.getConfig();
      
      if (config) {
        // Ocultar password
        res.json({
          ...config,
          password: config.password ? '********' : null,
        });
      } else {
        res.json({
          nombre: 'Cámara Principal',
          tipo: 'ezviz',
          ip: null,
          puerto: 554,
          usuario: null,
          password: null,
          rtspPath: '/h264_stream',
          activo: false,
          usarParaAsistencia: true,
        });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Guarda la configuración de la cámara
   */
  async saveConfig(req: Request, res: Response) {
    try {
      const { nombre, tipo, ip, puerto, usuario, password, rtspPath, activo, usarParaAsistencia } = req.body;

      const data: any = {};
      if (nombre !== undefined) data.nombre = nombre;
      if (tipo !== undefined) data.tipo = tipo;
      if (ip !== undefined) data.ip = ip;
      if (puerto !== undefined) data.puerto = puerto;
      if (usuario !== undefined) data.usuario = usuario;
      if (password && password !== '********') data.password = password;
      if (rtspPath !== undefined) data.rtspPath = rtspPath;
      if (activo !== undefined) data.activo = activo;
      if (usarParaAsistencia !== undefined) data.usarParaAsistencia = usarParaAsistencia;

      const config = await rtspStreamService.saveConfig(data);
      
      res.json({
        ...config,
        password: config.password ? '********' : null,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Prueba la conexión a la cámara
   */
  async testConnection(_req: Request, res: Response) {
    try {
      const result = await rtspStreamService.testConnection();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Inicia el streaming
   */
  async startStream(_req: Request, res: Response) {
    try {
      const started = await rtspStreamService.startStream();
      if (started) {
        res.json({ success: true, message: 'Stream iniciado' });
      } else {
        res.status(400).json({ success: false, message: 'No se pudo iniciar el stream' });
      }
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Detiene el streaming
   */
  async stopStream(_req: Request, res: Response) {
    try {
      rtspStreamService.stopStream();
      res.json({ success: true, message: 'Stream detenido' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Obtiene el estado del stream
   */
  async getStatus(_req: Request, res: Response) {
    try {
      const config = await rtspStreamService.getConfig();
      res.json({
        streaming: rtspStreamService.isActive(),
        configurado: !!config?.ip,
        activo: config?.activo || false,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Captura un frame y lo devuelve como imagen
   */
  async captureFrame(_req: Request, res: Response) {
    try {
      const frame = await rtspStreamService.captureFrame();
      
      if (frame) {
        res.set('Content-Type', 'image/jpeg');
        res.send(frame);
      } else {
        res.status(404).json({ error: 'No hay frame disponible' });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Stream MJPEG para mostrar en el navegador
   */
  async mjpegStream(_req: Request, res: Response) {
    try {
      const config = await rtspStreamService.getConfig();
      if (!config?.activo) {
        return res.status(400).send('Cámara no configurada');
      }

      // Headers para MJPEG stream
      res.writeHead(200, {
        'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      });

      // Iniciar stream si no está activo
      if (!rtspStreamService.isActive()) {
        await rtspStreamService.startStream();
      }

      // Enviar frames
      const onFrame = (data: { buffer: Buffer }) => {
        res.write('--frame\r\n');
        res.write('Content-Type: image/jpeg\r\n');
        res.write(`Content-Length: ${data.buffer.length}\r\n\r\n`);
        res.write(data.buffer);
        res.write('\r\n');
      };

      rtspStreamService.on('frame', onFrame);

      // Limpiar cuando se cierre la conexión
      res.on('close', () => {
        rtspStreamService.removeListener('frame', onFrame);
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Reconoce un rostro desde la cámara IP
   */
  async reconocerDesdeCamera(_req: Request, res: Response) {
    try {
      const frame = await rtspStreamService.captureFrame();
      
      if (!frame) {
        return res.status(400).json({ 
          success: false, 
          message: 'No se pudo capturar frame de la cámara' 
        });
      }

      // Identificar empleado
      const identificacion = await FacialService.identificarEmpleado(frame);

      if (!identificacion.identified || !identificacion.empleado) {
        return res.json({
          success: false,
          message: 'No se identificó a ningún empleado',
          confidence: identificacion.confidence,
        });
      }

      // Registrar asistencia
      const resultado = await AsistenciaService.marcarPorReconocimiento(frame);

      res.json(resultado);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  },
};
