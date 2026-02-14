// Script para descargar los modelos de face-api.js
import https from 'https';
import fs from 'fs';
import path from 'path';

const MODELS_URL = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights';
const MODELS_DIR = path.join(__dirname, '../models/face-api');

const MODELS = [
  // SSD MobileNet V1 - Detector de rostros
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model-shard1',
  'ssd_mobilenetv1_model-shard2',
  
  // Face Landmark 68 - Puntos de referencia faciales
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model-shard1',
  
  // Face Recognition - Descriptores faciales
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model-shard1',
  'face_recognition_model-shard2',
];

async function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // Follow redirect
        https.get(response.headers.location!, (redirectResponse) => {
          redirectResponse.pipe(file);
          file.on('finish', () => {
            file.close();
            resolve();
          });
        }).on('error', reject);
      } else if (response.statusCode === 200) {
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      } else {
        reject(new Error(`Failed to download: ${response.statusCode}`));
      }
    }).on('error', reject);
  });
}

async function main() {
  console.log('📥 Descargando modelos de face-api.js...\n');
  
  // Crear directorio si no existe
  if (!fs.existsSync(MODELS_DIR)) {
    fs.mkdirSync(MODELS_DIR, { recursive: true });
  }
  
  for (const model of MODELS) {
    const url = `${MODELS_URL}/${model}`;
    const dest = path.join(MODELS_DIR, model);
    
    if (fs.existsSync(dest)) {
      console.log(`✅ ${model} (ya existe)`);
      continue;
    }
    
    try {
      console.log(`⏳ Descargando ${model}...`);
      await downloadFile(url, dest);
      console.log(`✅ ${model}`);
    } catch (error) {
      console.error(`❌ Error descargando ${model}:`, error);
    }
  }
  
  console.log('\n✨ Modelos descargados correctamente');
}

main().catch(console.error);
