import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import os from 'os';
import { AsistenciaController } from './asistencia.controller';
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
    cb(null, `asist-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

// Aplicar middleware de autenticación
router.use(authMiddleware);

// Rutas de asistencia
router.get('/hoy', AsistenciaController.getHoy);
router.get('/resumen', AsistenciaController.getResumen);
router.get('/empleado/:id', AsistenciaController.getByEmpleado);
router.get('/', AsistenciaController.getAll);
router.post('/marcar', upload.single('imagen'), AsistenciaController.marcar);
router.post('/manual', AsistenciaController.registrarManual);
router.delete('/:id', AsistenciaController.delete);

export default router;
