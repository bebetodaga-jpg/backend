import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import os from 'os';
import { FacialController } from './facial.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Configuración de Multer para archivos temporales
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, os.tmpdir());
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `face-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Tipo de archivo no permitido. Use JPG, PNG o WEBP'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB máximo
  },
});

// Aplicar middleware de autenticación
router.use(authMiddleware);

// Rutas de reconocimiento facial
router.get('/estadisticas', FacialController.getEstadisticas);
router.post('/detectar', upload.single('imagen'), FacialController.detectar);
router.post('/identificar', upload.single('imagen'), FacialController.identificar);
router.post('/verificar/:empleadoId', upload.single('imagen'), FacialController.verificar);
router.post('/registrar/:empleadoId', upload.single('imagen'), FacialController.registrarRostro);
router.delete('/:empleadoId', FacialController.eliminarRostro);

export default router;
