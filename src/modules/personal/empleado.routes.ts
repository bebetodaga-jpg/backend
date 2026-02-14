import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { EmpleadoController } from './empleado.controller';
import { authMiddleware } from '../../common/middleware/auth.middleware';

const router = Router();

// Configuración de Multer para subida de fotos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../../uploads/empleados'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `emp-${req.params.id}-${uniqueSuffix}${ext}`);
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
    fileSize: 5 * 1024 * 1024, // 5MB máximo
  },
});

// Aplicar middleware de autenticación a todas las rutas
router.use(authMiddleware);

// Rutas de estadísticas y listados especiales (antes de :id para evitar conflictos)
router.get('/estadisticas', EmpleadoController.getEstadisticas);
router.get('/cargos', EmpleadoController.getCargos);
router.get('/activos', EmpleadoController.getActivos);

// Rutas de búsqueda por código y DNI
router.get('/codigo/:codigo', EmpleadoController.getByCodigo);
router.get('/dni/:dni', EmpleadoController.getByDni);

// CRUD básico
router.get('/', EmpleadoController.getAll);
router.get('/:id', EmpleadoController.getById);
router.post('/', EmpleadoController.create);
router.put('/:id', EmpleadoController.update);
router.delete('/:id', EmpleadoController.delete);

// Acciones especiales
router.patch('/:id/toggle-activo', EmpleadoController.toggleActivo);
router.post('/:id/foto', upload.single('foto'), EmpleadoController.uploadFoto);

export default router;
