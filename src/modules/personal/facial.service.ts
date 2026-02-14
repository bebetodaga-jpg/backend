import * as faceapi from 'face-api.js';
import * as canvas from 'canvas';
import * as path from 'path';
import * as fs from 'fs';
import prisma from '../../config/database';

// Configurar canvas para Node.js
const { Canvas, Image, ImageData } = canvas;
// @ts-ignore - Necesario para face-api.js en Node.js
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

const MODELS_PATH = path.join(__dirname, '../../models/face-api');
const RECOGNITION_THRESHOLD = 0.5; // Menor = más estricto (0.4-0.6 recomendado)

let modelsLoaded = false;

export interface FaceDetectionResult {
  detected: boolean;
  confidence: number;
  descriptor?: Float32Array;
  box?: { x: number; y: number; width: number; height: number };
}

export interface IdentificationResult {
  identified: boolean;
  empleado?: {
    id: number;
    codigo: string;
    nombre: string;
    apellido: string;
  };
  confidence: number;
  distance: number;
}

export const FacialService = {
  // Cargar modelos de face-api.js
  async loadModels(): Promise<void> {
    if (modelsLoaded) return;

    console.log('🔄 Cargando modelos de reconocimiento facial...');
    
    try {
      // Verificar que existan los modelos
      if (!fs.existsSync(MODELS_PATH)) {
        throw new Error(`Directorio de modelos no encontrado: ${MODELS_PATH}`);
      }

      await faceapi.nets.ssdMobilenetv1.loadFromDisk(MODELS_PATH);
      await faceapi.nets.faceLandmark68Net.loadFromDisk(MODELS_PATH);
      await faceapi.nets.faceRecognitionNet.loadFromDisk(MODELS_PATH);
      
      modelsLoaded = true;
      console.log('✅ Modelos cargados correctamente');
    } catch (error) {
      console.error('❌ Error cargando modelos:', error);
      throw error;
    }
  },

  // Detectar rostro en una imagen
  async detectFace(imageBuffer: Buffer): Promise<FaceDetectionResult> {
    await this.loadModels();

    try {
      // Cargar imagen desde buffer
      const img = await canvas.loadImage(imageBuffer);
      
      // Detectar rostro con landmarks y descriptor
      const detection = await faceapi
        .detectSingleFace(img as any)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        return { detected: false, confidence: 0 };
      }

      return {
        detected: true,
        confidence: detection.detection.score,
        descriptor: detection.descriptor,
        box: {
          x: detection.detection.box.x,
          y: detection.detection.box.y,
          width: detection.detection.box.width,
          height: detection.detection.box.height,
        },
      };
    } catch (error) {
      console.error('Error detectando rostro:', error);
      throw error;
    }
  },

  // Registrar descriptor facial de un empleado
  async registrarRostro(empleadoId: number, imageBuffer: Buffer): Promise<void> {
    const detection = await this.detectFace(imageBuffer);

    if (!detection.detected || !detection.descriptor) {
      throw new Error('No se detectó un rostro válido en la imagen');
    }

    if (detection.confidence < 0.8) {
      throw new Error('La calidad de detección es muy baja. Intente con mejor iluminación');
    }

    // Convertir descriptor a JSON para almacenar
    const descriptorJson = JSON.stringify(Array.from(detection.descriptor));

    // Guardar o actualizar datos faciales
    await prisma.datosFaciales.upsert({
      where: { empleadoId },
      update: {
        descriptor: descriptorJson,
        updatedAt: new Date(),
      },
      create: {
        empleadoId,
        descriptor: descriptorJson,
      },
    });
  },

  // Identificar empleado a partir de una imagen
  async identificarEmpleado(imageBuffer: Buffer): Promise<IdentificationResult> {
    const detection = await this.detectFace(imageBuffer);

    if (!detection.detected || !detection.descriptor) {
      return { identified: false, confidence: 0, distance: 1 };
    }

    // Obtener todos los empleados activos con datos faciales
    const empleadosConRostro = await prisma.empleado.findMany({
      where: {
        activo: true,
        datosFaciales: { isNot: null },
      },
      include: {
        datosFaciales: true,
      },
    });

    if (empleadosConRostro.length === 0) {
      return { identified: false, confidence: detection.confidence, distance: 1 };
    }

    // Crear labeled descriptors para comparación
    const labeledDescriptors = empleadosConRostro
      .filter((emp) => emp.datosFaciales)
      .map((emp) => {
        const descriptorArray = JSON.parse(emp.datosFaciales!.descriptor);
        const descriptor = new Float32Array(descriptorArray);
        return new faceapi.LabeledFaceDescriptors(
          emp.id.toString(),
          [descriptor]
        );
      });

    if (labeledDescriptors.length === 0) {
      return { identified: false, confidence: detection.confidence, distance: 1 };
    }

    // Crear matcher y buscar la mejor coincidencia
    const faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, RECOGNITION_THRESHOLD);
    const bestMatch = faceMatcher.findBestMatch(detection.descriptor);

    if (bestMatch.label === 'unknown') {
      return {
        identified: false,
        confidence: detection.confidence,
        distance: bestMatch.distance,
      };
    }

    // Encontrar el empleado identificado
    const empleadoId = parseInt(bestMatch.label);
    const empleado = empleadosConRostro.find((emp) => emp.id === empleadoId);

    if (!empleado) {
      return { identified: false, confidence: detection.confidence, distance: bestMatch.distance };
    }

    return {
      identified: true,
      empleado: {
        id: empleado.id,
        codigo: empleado.codigo,
        nombre: empleado.nombre,
        apellido: empleado.apellido,
      },
      confidence: 1 - bestMatch.distance, // Convertir distancia a confianza
      distance: bestMatch.distance,
    };
  },

  // Verificar si una imagen corresponde a un empleado específico
  async verificarEmpleado(empleadoId: number, imageBuffer: Buffer): Promise<{ match: boolean; confidence: number }> {
    const detection = await this.detectFace(imageBuffer);

    if (!detection.detected || !detection.descriptor) {
      return { match: false, confidence: 0 };
    }

    // Obtener datos faciales del empleado
    const datosFaciales = await prisma.datosFaciales.findUnique({
      where: { empleadoId },
    });

    if (!datosFaciales) {
      throw new Error('El empleado no tiene rostro registrado');
    }

    // Comparar descriptores
    const storedDescriptor = new Float32Array(JSON.parse(datosFaciales.descriptor));
    const distance = faceapi.euclideanDistance(detection.descriptor, storedDescriptor);

    return {
      match: distance < RECOGNITION_THRESHOLD,
      confidence: 1 - distance,
    };
  },

  // Eliminar datos faciales de un empleado
  async eliminarRostro(empleadoId: number): Promise<void> {
    await prisma.datosFaciales.delete({
      where: { empleadoId },
    });
  },

  // Obtener estadísticas de reconocimiento
  async getEstadisticas() {
    const [totalEmpleados, conRostro] = await Promise.all([
      prisma.empleado.count({ where: { activo: true } }),
      prisma.datosFaciales.count(),
    ]);

    return {
      totalEmpleadosActivos: totalEmpleados,
      conRostroRegistrado: conRostro,
      sinRostroRegistrado: totalEmpleados - conRostro,
      porcentajeRegistrado: totalEmpleados > 0 
        ? Math.round((conRostro / totalEmpleados) * 100) 
        : 0,
      modelosCargados: modelsLoaded,
    };
  },
};
