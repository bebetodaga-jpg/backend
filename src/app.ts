import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { productoRoutes } from './modules/inventario/producto.routes';
import { categoriaRoutes } from './modules/inventario/categoria.routes';
import { proveedorRoutes } from './modules/inventario/proveedor.routes';
import { movimientoRoutes } from './modules/inventario/movimiento.routes';
import { clienteRoutes } from './modules/facturacion/cliente.routes';
import { facturaRoutes } from './modules/facturacion/factura.routes';
import devolucionRoutes from './modules/facturacion/devolucion.routes';
import reniecRoutes from './modules/facturacion/reniec.routes';
import reportesRoutes from './modules/reportes/reportes.routes';
import authRoutes from './modules/auth/auth.routes';
import usuarioRoutes from './modules/auth/usuario.routes';
import empleadoRoutes from './modules/personal/empleado.routes';
import facialRoutes from './modules/personal/facial.routes';
import asistenciaRoutes from './modules/personal/asistencia.routes';
import camaraRoutes from './modules/personal/camara.routes';
import camaraIPRoutes from './modules/personal/camara-ip.routes';
import reportesAsistenciaRoutes from './modules/personal/reportes-asistencia.routes';
import smsRoutes from './modules/notificaciones/sms.routes';
import { authMiddleware, authorize } from './common/middleware/auth.middleware';
import { authService } from './modules/auth/auth.service';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// Servir archivos estáticos (fotos de empleados)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rutas públicas (sin autenticación)
app.use('/api/auth', authRoutes);

// Ruta de salud
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Servidor funcionando correctamente' });
});

// ====== RUTAS PROTEGIDAS (requieren autenticación) ======
// Rutas de Inventario
app.use('/api/productos', authMiddleware, productoRoutes);
app.use('/api/categorias', authMiddleware, categoriaRoutes);
app.use('/api/proveedores', authMiddleware, proveedorRoutes);
app.use('/api/movimientos', authMiddleware, authorize('read', 'MovimientoInventario'), movimientoRoutes);

// Rutas de Facturación
app.use('/api/clientes', authMiddleware, clienteRoutes);
app.use('/api/facturas', authMiddleware, facturaRoutes);
app.use('/api/devoluciones', devolucionRoutes);
app.use('/api/reniec', authMiddleware, reniecRoutes);

// Rutas de Reportes
app.use('/api/reportes', authMiddleware, reportesRoutes);

// Rutas de Usuarios (solo admin)
app.use('/api/usuarios', usuarioRoutes);

// Rutas de Control de Personal
app.use('/api/empleados', empleadoRoutes);
app.use('/api/facial', facialRoutes);
app.use('/api/asistencia', asistenciaRoutes);
app.use('/api/camara', camaraRoutes);
app.use('/api/camara-ip', camaraIPRoutes);
app.use('/api/reportes/asistencia', reportesAsistenciaRoutes);

// Rutas de Notificaciones SMS
app.use('/api/sms', smsRoutes);

// Iniciar servidor
app.listen(PORT, async () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
  
  // Crear usuario administrador inicial si no existe
  try {
    await authService.createInitialAdmin();
  } catch (error) {
    console.log('Error al crear admin inicial:', error);
  }
});

export default app;
