import { Request, Response } from 'express';
import { FacturaService } from './factura.service';
import { PDFService } from './pdf.service';

export const FacturaController = {
  // GET /api/facturas
  async getAll(req: Request, res: Response) {
    try {
      const { clienteId, estado, fechaInicio, fechaFin } = req.query;

      const filters = {
        clienteId: clienteId ? Number(clienteId) : undefined,
        estado: estado as string,
        fechaInicio: fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin: fechaFin ? new Date(fechaFin as string) : undefined,
      };

      const facturas = await FacturaService.findAll(filters);
      res.json(facturas);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener facturas' });
    }
  },

  // GET /api/facturas/:id
  async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const factura = await FacturaService.findById(Number(id));
      if (!factura) {
        return res.status(404).json({ error: 'Factura no encontrada' });
      }
      res.json(factura);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener factura' });
    }
  },

  // GET /api/facturas/numero/:numero
  async getByNumero(req: Request, res: Response) {
    try {
      const numero = req.params.numero as string;
      const factura = await FacturaService.findByNumero(numero);
      if (!factura) {
        return res.status(404).json({ error: 'Factura no encontrada' });
      }
      res.json(factura);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener factura' });
    }
  },

  // POST /api/facturas
  async create(req: Request, res: Response) {
    try {
      const { clienteId, metodoPago, descuento, detalles, tipoComprobante, enviarSunat } = req.body;

      if (!detalles || !Array.isArray(detalles) || detalles.length === 0) {
        return res.status(400).json({ error: 'Se requiere al menos un producto' });
      }

      // Validar que para factura/boleta se necesita cliente
      if ((tipoComprobante === 'factura' || tipoComprobante === 'boleta') && enviarSunat && !clienteId) {
        return res.status(400).json({ error: 'Se requiere un cliente para emitir comprobante electrónico' });
      }

      const factura = await FacturaService.create({
        clienteId,
        metodoPago,
        descuento,
        detalles,
        tipoComprobante,
        enviarSunat,
      });

      res.status(201).json(factura);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Error al crear factura' });
    }
  },

  // POST /api/facturas/:id/enviar-sunat
  async enviarSunat(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const response = await FacturaService.enviarASunat(Number(id));
      res.json({
        success: response.aceptada_por_sunat,
        message: response.sunat_description,
        hash: response.codigo_hash,
        enlacePdf: response.enlace_del_pdf,
        enlaceXml: response.enlace_del_xml,
        serie: response.serie,
        numero: response.numero,
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Error al enviar a SUNAT' });
    }
  },

  // POST /api/facturas/:id/anular
  async anular(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const factura = await FacturaService.anular(Number(id));
      res.json(factura);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Error al anular factura' });
    }
  },

  // GET /api/facturas/estadisticas
  async getEstadisticas(req: Request, res: Response) {
    try {
      const { fechaInicio, fechaFin } = req.query;

      const estadisticas = await FacturaService.getEstadisticas(
        fechaInicio ? new Date(fechaInicio as string) : undefined,
        fechaFin ? new Date(fechaFin as string) : undefined
      );

      res.json(estadisticas);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
  },

  // GET /api/facturas/ventas-por-dia
  async getVentasPorDia(req: Request, res: Response) {
    try {
      const ventas = await FacturaService.getVentasPorDia();
      res.json(ventas);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener ventas por día' });
    }
  },

  // GET /api/facturas/:id/pdf
  async getPDF(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const pdfBuffer = await PDFService.generarFacturaPDF(Number(id));
      
      const factura = await FacturaService.findById(Number(id));
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${factura?.numeroFactura || 'factura'}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (error: unknown) {
      const err = error as Error;
      res.status(400).json({ error: err.message || 'Error al generar PDF' });
    }
  },

  // POST /api/facturas/:id/devolucion
  async procesarDevolucion(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { detalles, motivo } = req.body;

      if (!detalles || !Array.isArray(detalles) || detalles.length === 0) {
        return res.status(400).json({ error: 'Se requiere al menos un producto para devolver' });
      }

      const devolucion = await FacturaService.procesarDevolucion(Number(id), {
        detalles,
        motivo,
      });

      res.status(201).json(devolucion);
    } catch (error: unknown) {
      const err = error as Error;
      res.status(400).json({ error: err.message || 'Error al procesar devolución' });
    }
  },
};
