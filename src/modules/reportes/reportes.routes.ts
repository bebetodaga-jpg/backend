import { Router } from 'express';
import { ReportesController } from './reportes.controller';

const router = Router();

// Reportes de ventas
router.get('/ventas/periodo', ReportesController.getVentasPorPeriodo);
router.get('/ventas/metodo-pago', ReportesController.getVentasPorMetodoPago);
router.get('/ventas/por-hora', ReportesController.getVentasPorHora);
router.get('/ventas/comparativa', ReportesController.getComparativaPeriodos);
router.get('/ventas/por-categoria', ReportesController.getVentasPorCategoria);

// Reportes de productos/clientes
router.get('/productos/mas-vendidos', ReportesController.getProductosMasVendidos);
router.get('/clientes/top', ReportesController.getClientesTop);

// Reportes de inventario
router.get('/inventario', ReportesController.getReporteInventario);
router.get('/inventario/movimientos', ReportesController.getMovimientosInventario);

export default router;
