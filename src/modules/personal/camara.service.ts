import fetch from 'node-fetch';
import { FacialService } from './facial.service';
import { AsistenciaService } from './asistencia.service';
import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';

export interface CameraConfig {
  enabled: boolean;
  type: 'http' | 'rtsp' | 'usb';
  url: string;
  username?: string;
  password?: string;
  detectionInterval: number; // ms entre detecciones
  minConfidence: number; // mínima confianza para reconocer (0-1)
  saveCaptures: boolean; // guardar fotos de capturas
}

export interface DetectionEvent {
  timestamp: Date;
  identified: boolean;
  empleado?: {
    id: number;
    codigo: string;
    nombre: string;
    apellido: string;
  };
  confidence: number;
  action?: 'entrada' | 'salida';
  message: string;
}

// Event emitter para notificar detecciones en tiempo real
export const cameraEvents = new EventEmitter();

// Configuración por defecto
const defaultConfig: CameraConfig = {
  enabled: false,
  type: 'http',
  url: process.env.CAMERA_URL || '',
  username: process.env.CAMERA_USERNAME,
  password: process.env.CAMERA_PASSWORD,
  detectionInterval: parseInt(process.env.CAMERA_DETECTION_INTERVAL || '3000'),
  minConfidence: parseFloat(process.env.CAMERA_MIN_CONFIDENCE || '0.6'),
  saveCaptures: process.env.CAMERA_SAVE_CAPTURES === 'true',
};

let currentConfig: CameraConfig = { ...defaultConfig };
let detectionLoop: NodeJS.Timeout | null = null;
let isProcessing = false;
let lastDetectionTime = 0;
let consecutiveErrors = 0;
const MAX_CONSECUTIVE_ERRORS = 5;

// Historial de detecciones recientes (para evitar duplicados)
const recentDetections: Map<number, number> = new Map(); // empleadoId -> timestamp
const DETECTION_COOLDOWN = 60000; // 1 minuto entre detecciones del mismo empleado

export const CameraService = {
  // Obtener configuración actual
  getConfig(): CameraConfig {
    return { ...currentConfig };
  },

  // Actualizar configuración
  updateConfig(config: Partial<CameraConfig>): CameraConfig {
    currentConfig = { ...currentConfig, ...config };
    
    // Si se desactiva, detener el loop
    if (!currentConfig.enabled && detectionLoop) {
      this.stopDetection();
    }
    
    return currentConfig;
  },

  // Obtener estado de la cámara
  getStatus() {
    return {
      enabled: currentConfig.enabled,
      running: detectionLoop !== null,
      type: currentConfig.type,
      url: currentConfig.url ? '***configured***' : 'not configured',
      detectionInterval: currentConfig.detectionInterval,
      minConfidence: currentConfig.minConfidence,
      isProcessing,
      lastDetectionTime: lastDetectionTime ? new Date(lastDetectionTime) : null,
      consecutiveErrors,
    };
  },

  // Capturar imagen de cámara HTTP (snapshot)
  async captureFromHttp(): Promise<Buffer> {
    if (!currentConfig.url) {
      throw new Error('URL de cámara no configurada');
    }

    const headers: Record<string, string> = {};
    
    // Autenticación básica si está configurada
    if (currentConfig.username && currentConfig.password) {
      const auth = Buffer.from(`${currentConfig.username}:${currentConfig.password}`).toString('base64');
      headers['Authorization'] = `Basic ${auth}`;
    }

    try {
      const response = await fetch(currentConfig.url, {
        headers,
        timeout: 10000,
      });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status} ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error: any) {
      if (error.type === 'request-timeout') {
        throw new Error('Timeout conectando a la cámara');
      }
      throw error;
    }
  },

  // Capturar imagen según el tipo de cámara
  async captureImage(): Promise<Buffer> {
    switch (currentConfig.type) {
      case 'http':
        return this.captureFromHttp();
      case 'rtsp':
        // RTSP requiere ffmpeg - no implementado en esta versión básica
        throw new Error('RTSP no implementado. Use modo HTTP con snapshot URL');
      case 'usb':
        // USB se maneja desde el frontend con navigator.mediaDevices
        throw new Error('Cámara USB debe capturarse desde el frontend');
      default:
        throw new Error(`Tipo de cámara no soportado: ${currentConfig.type}`);
    }
  },

  // Procesar una detección
  async processDetection(): Promise<DetectionEvent | null> {
    if (isProcessing) {
      return null;
    }

    isProcessing = true;
    
    try {
      // Capturar imagen
      const imageBuffer = await this.captureImage();
      lastDetectionTime = Date.now();
      consecutiveErrors = 0;

      // Intentar identificar
      const resultado = await FacialService.identificarEmpleado(imageBuffer);

      if (!resultado.identified || !resultado.empleado) {
        // No se identificó a nadie - puede ser que no haya persona o sea desconocida
        return null;
      }

      // Verificar confianza mínima
      if (resultado.confidence < currentConfig.minConfidence) {
        console.log(`Detección con baja confianza: ${resultado.confidence}`);
        return null;
      }

      // Verificar cooldown para evitar registros duplicados
      const lastDetection = recentDetections.get(resultado.empleado.id);
      if (lastDetection && Date.now() - lastDetection < DETECTION_COOLDOWN) {
        console.log(`Empleado ${resultado.empleado.codigo} detectado recientemente, ignorando`);
        return null;
      }

      // Guardar captura si está configurado
      let fotoCaptura: string | undefined;
      if (currentConfig.saveCaptures) {
        const uploadDir = path.join(__dirname, '../../../uploads/asistencia');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        const filename = `auto-${Date.now()}-${resultado.empleado.codigo}.jpg`;
        const filepath = path.join(uploadDir, filename);
        fs.writeFileSync(filepath, imageBuffer);
        fotoCaptura = `asistencia/${filename}`;
      }

      // Registrar asistencia
      const registroResult = await AsistenciaService.marcarPorReconocimiento(
        imageBuffer,
        fotoCaptura
      );

      if (!registroResult.success) {
        return {
          timestamp: new Date(),
          identified: true,
          empleado: resultado.empleado,
          confidence: resultado.confidence,
          message: registroResult.message || 'No se pudo registrar',
        };
      }

      // Actualizar cooldown
      recentDetections.set(resultado.empleado.id, Date.now());

      const event: DetectionEvent = {
        timestamp: new Date(),
        identified: true,
        empleado: resultado.empleado,
        confidence: resultado.confidence,
        action: registroResult.registro?.tipo as 'entrada' | 'salida',
        message: registroResult.message || 'Registro exitoso',
      };

      // Emitir evento para WebSocket/SSE
      cameraEvents.emit('detection', event);

      console.log(`✅ ${event.action?.toUpperCase()}: ${resultado.empleado.nombre} ${resultado.empleado.apellido}`);

      return event;
    } catch (error: any) {
      consecutiveErrors++;
      console.error('Error en detección:', error.message);
      
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        console.error('Demasiados errores consecutivos, deteniendo detección');
        this.stopDetection();
        cameraEvents.emit('error', { 
          message: 'Detección detenida por errores consecutivos',
          error: error.message 
        });
      }
      
      return null;
    } finally {
      isProcessing = false;
    }
  },

  // Iniciar detección automática
  startDetection(): boolean {
    if (!currentConfig.enabled) {
      console.log('Cámara no habilitada');
      return false;
    }

    if (!currentConfig.url) {
      console.log('URL de cámara no configurada');
      return false;
    }

    if (detectionLoop) {
      console.log('Detección ya está en ejecución');
      return true;
    }

    console.log(`🎥 Iniciando detección automática (intervalo: ${currentConfig.detectionInterval}ms)`);
    
    // Cargar modelos primero
    FacialService.loadModels().then(() => {
      detectionLoop = setInterval(() => {
        this.processDetection().catch(console.error);
      }, currentConfig.detectionInterval);

      cameraEvents.emit('started');
    }).catch((error) => {
      console.error('Error cargando modelos:', error);
      cameraEvents.emit('error', { message: 'Error cargando modelos', error: error.message });
    });

    return true;
  },

  // Detener detección automática
  stopDetection(): void {
    if (detectionLoop) {
      clearInterval(detectionLoop);
      detectionLoop = null;
      console.log('🛑 Detección automática detenida');
      cameraEvents.emit('stopped');
    }
  },

  // Probar conexión con la cámara
  async testConnection(): Promise<{ success: boolean; message: string; imageSize?: number }> {
    try {
      const imageBuffer = await this.captureImage();
      return {
        success: true,
        message: 'Conexión exitosa',
        imageSize: imageBuffer.length,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Error de conexión',
      };
    }
  },

  // Limpiar historial de detecciones recientes
  clearRecentDetections(): void {
    recentDetections.clear();
  },

  // Obtener detecciones recientes (para monitoreo)
  getRecentDetections(): { empleadoId: number; lastSeen: Date }[] {
    const now = Date.now();
    const result: { empleadoId: number; lastSeen: Date }[] = [];
    
    recentDetections.forEach((timestamp, empleadoId) => {
      if (now - timestamp < DETECTION_COOLDOWN * 5) {
        result.push({ empleadoId, lastSeen: new Date(timestamp) });
      }
    });
    
    return result;
  },
};
