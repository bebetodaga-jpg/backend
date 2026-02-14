import { Request, Response } from 'express';
import { reniecService } from './reniec.service';

export const ReniecController = {
  // Consultar documento (detecta automáticamente si es DNI o RUC)
  async consultarDocumento(req: Request, res: Response) {
    try {
      const { documento } = req.params;

      if (!documento) {
        return res.status(400).json({ error: 'Documento es requerido' });
      }

      const documentoStr = Array.isArray(documento) ? documento[0] : documento;
      const docLimpio = documentoStr.replace(/\D/g, '');
      const resultado = await reniecService.consultarDocumento(docLimpio);

      if (!resultado) {
        return res.status(404).json({
          error: 'No se encontraron datos para el documento proporcionado',
        });
      }

      // Determinar el tipo basándose en la longitud del documento
      const tipo = docLimpio.length === 8 ? 'DNI' : 'RUC';
      res.json({ tipo, datos: resultado });
    } catch (error) {
      console.error('Error consultando documento:', error);
      const err = error as Error;
      res.status(500).json({ error: err.message || 'Error al consultar documento' });
    }
  },

  // Consultar DNI específicamente
  async consultarDNI(req: Request, res: Response) {
    try {
      const { dni } = req.params;

      if (!dni) {
        return res.status(400).json({ error: 'DNI es requerido' });
      }

      const dniStr = Array.isArray(dni) ? dni[0] : dni;
      const datos = await reniecService.consultarDNI(dniStr);

      if (!datos) {
        return res.status(404).json({
          error: 'No se encontraron datos para el DNI proporcionado',
        });
      }

      res.json({
        tipo: 'DNI',
        datos,
      });
    } catch (error) {
      console.error('Error consultando DNI:', error);
      const err = error as Error;
      res.status(500).json({ error: err.message || 'Error al consultar DNI' });
    }
  },

  // Consultar RUC específicamente
  async consultarRUC(req: Request, res: Response) {
    try {
      const { ruc } = req.params;

      if (!ruc) {
        return res.status(400).json({ error: 'RUC es requerido' });
      }

      const rucStr = Array.isArray(ruc) ? ruc[0] : ruc;
      const datos = await reniecService.consultarRUC(rucStr);

      if (!datos) {
        return res.status(404).json({
          error: 'No se encontraron datos para el RUC proporcionado',
        });
      }

      res.json({
        tipo: 'RUC',
        datos,
      });
    } catch (error) {
      console.error('Error consultando RUC:', error);
      const err = error as Error;
      res.status(500).json({ error: err.message || 'Error al consultar RUC' });
    }
  },
};
