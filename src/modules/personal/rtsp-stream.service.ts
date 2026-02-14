import prisma from '../../config/database';
import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import path from 'path';

interface CamaraConfig {
  id: number;
  nombre: string;
  tipo: string;
  ip: string | null;
  puerto: number;
  usuario: string | null;
  password: string | null;
  rtspPath: string;
  activo: boolean;
  usarParaAsistencia: boolean;
}

interface FrameData {
  timestamp: number;
  buffer: Buffer;
}

class RTSPStreamService extends EventEmitter {
  private ffmpegProcess: ChildProcess | null = null;
  private isStreaming: boolean = false;
  private currentConfig: CamaraConfig | null = null;
  private frameBuffer: Buffer[] = [];
  private lastFrame: Buffer | null = null;

  /**
   * Obtiene la configuración de la cámara
   */
  async getConfig(): Promise<CamaraConfig | null> {
    const config = await prisma.configuracionCamara.findFirst();
    return config;
  }

  /**
   * Guarda la configuración de la cámara
   */
  async saveConfig(data: Partial<CamaraConfig>): Promise<CamaraConfig> {
    const existing = await prisma.configuracionCamara.findFirst();
    
    if (existing) {
      return prisma.configuracionCamara.update({
        where: { id: existing.id },
        data,
      });
    } else {
      return prisma.configuracionCamara.create({
        data: data as any,
      });
    }
  }

  /**
   * Construye la URL RTSP según el tipo de cámara
   */
  buildRtspUrl(config: CamaraConfig): string {
    if (!config.ip) throw new Error('IP de cámara no configurada');

    const auth = config.usuario && config.password 
      ? `${config.usuario}:${config.password}@` 
      : '';

    // URLs RTSP según fabricante
    switch (config.tipo) {
      case 'ezviz':
        // EZVIZ: rtsp://admin:password@IP:554/h264_stream
        return `rtsp://${auth}${config.ip}:${config.puerto}${config.rtspPath || '/h264_stream'}`;
      
      case 'hikvision':
        // Hikvision: rtsp://admin:password@IP:554/Streaming/Channels/101
        return `rtsp://${auth}${config.ip}:${config.puerto}/Streaming/Channels/101`;
      
      case 'dahua':
        // Dahua: rtsp://admin:password@IP:554/cam/realmonitor?channel=1&subtype=0
        return `rtsp://${auth}${config.ip}:${config.puerto}/cam/realmonitor?channel=1&subtype=0`;
      
      default:
        // Generic
        return `rtsp://${auth}${config.ip}:${config.puerto}${config.rtspPath || ''}`;
    }
  }

  /**
   * Inicia el streaming RTSP
   */
  async startStream(): Promise<boolean> {
    if (this.isStreaming) {
      console.log('Stream ya está activo');
      return true;
    }

    const config = await this.getConfig();
    if (!config || !config.activo) {
      console.log('Cámara no configurada o desactivada');
      return false;
    }

    if (!config.ip) {
      console.log('IP de cámara no configurada');
      return false;
    }

    this.currentConfig = config;
    const rtspUrl = this.buildRtspUrl(config);
    console.log('Iniciando stream RTSP:', rtspUrl.replace(/:[^:@]+@/, ':****@'));

    try {
      // FFmpeg convierte RTSP a frames MJPEG
      this.ffmpegProcess = spawn('ffmpeg', [
        '-rtsp_transport', 'tcp',
        '-i', rtspUrl,
        '-f', 'mjpeg',
        '-q:v', '5',
        '-r', '10', // 10 FPS para reconocimiento facial
        '-vf', 'scale=640:480',
        '-'
      ]);

      this.isStreaming = true;
      this.frameBuffer = [];

      // Procesar frames de salida
      this.ffmpegProcess.stdout?.on('data', (data: Buffer) => {
        this.processFrame(data);
      });

      this.ffmpegProcess.stderr?.on('data', (data: Buffer) => {
        const message = data.toString();
        if (message.includes('error') || message.includes('Error')) {
          console.error('FFmpeg error:', message);
        }
      });

      this.ffmpegProcess.on('close', (code) => {
        console.log(`FFmpeg cerrado con código ${code}`);
        this.isStreaming = false;
        this.ffmpegProcess = null;
        this.emit('streamEnded');
      });

      this.ffmpegProcess.on('error', (err) => {
        console.error('Error iniciando FFmpeg:', err);
        this.isStreaming = false;
        this.emit('error', err);
      });

      return true;
    } catch (error) {
      console.error('Error iniciando stream:', error);
      return false;
    }
  }

  /**
   * Procesa los frames MJPEG
   */
  private processFrame(data: Buffer) {
    // Agregar datos al buffer
    this.frameBuffer.push(data);
    const combined = Buffer.concat(this.frameBuffer);

    // Buscar inicio y fin de frame JPEG
    const SOI = Buffer.from([0xFF, 0xD8]); // Start of Image
    const EOI = Buffer.from([0xFF, 0xD9]); // End of Image

    let startIdx = combined.indexOf(SOI);
    let endIdx = combined.indexOf(EOI);

    while (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      // Extraer frame completo
      const frame = combined.slice(startIdx, endIdx + 2);
      this.lastFrame = frame;
      
      // Emitir evento con el frame
      this.emit('frame', {
        timestamp: Date.now(),
        buffer: frame,
      } as FrameData);

      // Buscar siguiente frame
      const remaining = combined.slice(endIdx + 2);
      this.frameBuffer = [remaining];
      
      startIdx = remaining.indexOf(SOI);
      endIdx = remaining.indexOf(EOI);
    }
  }

  /**
   * Detiene el streaming
   */
  stopStream() {
    if (this.ffmpegProcess) {
      this.ffmpegProcess.kill('SIGTERM');
      this.ffmpegProcess = null;
    }
    this.isStreaming = false;
    this.lastFrame = null;
    this.frameBuffer = [];
  }

  /**
   * Obtiene el último frame capturado
   */
  getLastFrame(): Buffer | null {
    return this.lastFrame;
  }

  /**
   * Captura un frame para reconocimiento facial
   */
  async captureFrame(): Promise<Buffer | null> {
    if (!this.isStreaming) {
      await this.startStream();
      // Esperar a que llegue el primer frame
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          resolve(null);
        }, 5000);

        this.once('frame', (data: FrameData) => {
          clearTimeout(timeout);
          resolve(data.buffer);
        });
      });
    }

    return this.lastFrame;
  }

  /**
   * Verifica si el stream está activo
   */
  isActive(): boolean {
    return this.isStreaming;
  }

  /**
   * Prueba la conexión a la cámara
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    const config = await this.getConfig();
    if (!config || !config.ip) {
      return { success: false, message: 'Cámara no configurada' };
    }

    const rtspUrl = this.buildRtspUrl(config);
    
    return new Promise((resolve) => {
      const testProcess = spawn('ffmpeg', [
        '-rtsp_transport', 'tcp',
        '-i', rtspUrl,
        '-t', '2', // Solo 2 segundos
        '-f', 'null',
        '-'
      ]);

      let hasOutput = false;
      
      testProcess.stderr?.on('data', (data: Buffer) => {
        const message = data.toString();
        if (message.includes('Video:') || message.includes('Stream')) {
          hasOutput = true;
        }
      });

      const timeout = setTimeout(() => {
        testProcess.kill();
        resolve({ success: false, message: 'Timeout - No se pudo conectar' });
      }, 10000);

      testProcess.on('close', (code) => {
        clearTimeout(timeout);
        if (hasOutput || code === 0) {
          resolve({ success: true, message: 'Conexión exitosa' });
        } else {
          resolve({ success: false, message: 'No se pudo conectar a la cámara' });
        }
      });
    });
  }
}

// Singleton
export const rtspStreamService = new RTSPStreamService();
