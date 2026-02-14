import PDFDocument from 'pdfkit';
import { PassThrough } from 'stream';
import prisma from '../../config/database';

export const PDFService = {
  /**
   * Genera un PDF de factura
   */
  async generarFacturaPDF(facturaId: number): Promise<Buffer> {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      include: {
        cliente: true,
        detalles: {
          include: {
            producto: {
              select: {
                id: true,
                codigo: true,
                nombre: true,
                unidadMedida: true,
              },
            },
          },
        },
      },
    });

    if (!factura) {
      throw new Error('Factura no encontrada');
    }

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ 
        size: 'A4',
        margin: 50,
      });
      
      const chunks: Buffer[] = [];
      const stream = new PassThrough();

      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);

      doc.pipe(stream);

      // Encabezado
      doc
        .fontSize(24)
        .font('Helvetica-Bold')
        .text('FERRETERÍA GABI', 50, 50, { align: 'center' })
        .fontSize(12)
        .font('Helvetica')
        .text('Sistema de Facturación', { align: 'center' })
        .moveDown();

      // Línea separadora
      doc
        .moveTo(50, 100)
        .lineTo(545, 100)
        .stroke();

      // Información de factura
      doc
        .fontSize(14)
        .font('Helvetica-Bold')
        .text(factura.numeroFactura, 50, 120)
        .fontSize(10)
        .font('Helvetica')
        .text(`Fecha: ${new Date(factura.fechaEmision).toLocaleString('es-MX')}`, 50, 140)
        .text(`Estado: ${factura.estado.toUpperCase()}`, 50, 155)
        .text(`Método de Pago: ${factura.metodoPago.toUpperCase()}`, 50, 170);

      // Información del cliente
      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('CLIENTE:', 350, 120)
        .fontSize(10)
        .font('Helvetica')
        .text(factura.cliente?.nombre || 'Cliente General', 350, 140)
        .text(factura.cliente?.documento || '', 350, 155)
        .text(factura.cliente?.telefono || '', 350, 170)
        .text(factura.cliente?.direccion || '', 350, 185);

      // Línea separadora
      doc
        .moveTo(50, 210)
        .lineTo(545, 210)
        .stroke();

      // Encabezado de tabla
      const tableTop = 230;
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('Código', 50, tableTop)
        .text('Descripción', 120, tableTop)
        .text('Cant.', 330, tableTop, { width: 40, align: 'right' })
        .text('Precio', 380, tableTop, { width: 70, align: 'right' })
        .text('Desc.', 450, tableTop, { width: 40, align: 'right' })
        .text('Subtotal', 490, tableTop, { width: 55, align: 'right' });

      doc
        .moveTo(50, tableTop + 15)
        .lineTo(545, tableTop + 15)
        .stroke();

      // Detalles de productos
      let currentY = tableTop + 25;
      doc.font('Helvetica').fontSize(9);

      for (const detalle of factura.detalles) {
        if (currentY > 700) {
          doc.addPage();
          currentY = 50;
        }

        doc
          .text(detalle.producto.codigo, 50, currentY, { width: 65 })
          .text(detalle.producto.nombre, 120, currentY, { width: 200 })
          .text(detalle.cantidad.toString(), 330, currentY, { width: 40, align: 'right' })
          .text(`S/${detalle.precioUnitario.toFixed(2)}`, 380, currentY, { width: 70, align: 'right' })
          .text(`S/${(detalle.descuento || 0).toFixed(2)}`, 450, currentY, { width: 40, align: 'right' })
          .text(`S/${detalle.subtotal.toFixed(2)}`, 490, currentY, { width: 55, align: 'right' });

        currentY += 20;
      }

      // Línea antes de totales
      doc
        .moveTo(350, currentY + 10)
        .lineTo(545, currentY + 10)
        .stroke();

      // Totales
      const totalsY = currentY + 25;
      doc
        .fontSize(10)
        .font('Helvetica')
        .text('Subtotal:', 380, totalsY)
        .text(`S/${factura.subtotal.toFixed(2)}`, 490, totalsY, { width: 55, align: 'right' });

      if (factura.descuento > 0) {
        doc
          .text('Descuento:', 380, totalsY + 15)
          .text(`-S/${factura.descuento.toFixed(2)}`, 490, totalsY + 15, { width: 55, align: 'right' });
      }

      if (factura.impuestos > 0) {
        doc
          .text('Impuestos:', 380, totalsY + 30)
          .text(`S/${factura.impuestos.toFixed(2)}`, 490, totalsY + 30, { width: 55, align: 'right' });
      }

      // Total final
      const totalY = totalsY + (factura.descuento > 0 ? 30 : 15) + (factura.impuestos > 0 ? 15 : 0);
      doc
        .fontSize(14)
        .font('Helvetica-Bold')
        .text('TOTAL:', 380, totalY)
        .text(`S/${factura.total.toFixed(2)}`, 490, totalY, { width: 55, align: 'right' });

      // Pie de página
      doc
        .fontSize(8)
        .font('Helvetica')
        .text('Gracias por su compra', 50, 750, { align: 'center' })
        .text('Ferretería Gabi - Sistema de Gestión', { align: 'center' });

      doc.end();
    });
  },
};
