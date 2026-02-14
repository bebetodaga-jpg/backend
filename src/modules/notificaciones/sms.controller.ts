import { Request, Response } from 'express';
import { smsService } from './sms.service';

export const smsController = {
  /**
   * Obtiene la configuración de SMS
   */
  async getConfig(_req: Request, res: Response) {
    try {
      const config = await smsService.getConfig();
      
      // Ocultar tokens sensibles
      if (config) {
        res.json({
          ...config,
          twilioAccountSid: config.twilioAccountSid ? '****' + config.twilioAccountSid.slice(-4) : null,
          twilioAuthToken: config.twilioAuthToken ? '********' : null,
        });
      } else {
        res.json({
          stockMinimoAlerta: 5,
          ventaMinimaAlerta: 500,
          horaInicioEnvio: '08:00',
          horaFinEnvio: '20:00',
          activo: false,
        });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Guarda la configuración de SMS
   */
  async saveConfig(req: Request, res: Response) {
    try {
      const {
        twilioAccountSid,
        twilioAuthToken,
        twilioPhoneNumber,
        stockMinimoAlerta,
        ventaMinimaAlerta,
        horaInicioEnvio,
        horaFinEnvio,
        activo,
      } = req.body;

      const data: any = {};
      
      if (twilioAccountSid && twilioAccountSid !== '****') {
        data.twilioAccountSid = twilioAccountSid;
      }
      if (twilioAuthToken && twilioAuthToken !== '********') {
        data.twilioAuthToken = twilioAuthToken;
      }
      if (twilioPhoneNumber) data.twilioPhoneNumber = twilioPhoneNumber;
      if (stockMinimoAlerta !== undefined) data.stockMinimoAlerta = stockMinimoAlerta;
      if (ventaMinimaAlerta !== undefined) data.ventaMinimaAlerta = ventaMinimaAlerta;
      if (horaInicioEnvio) data.horaInicioEnvio = horaInicioEnvio;
      if (horaFinEnvio) data.horaFinEnvio = horaFinEnvio;
      if (activo !== undefined) data.activo = activo;

      const config = await smsService.saveConfig(data);
      
      res.json({
        ...config,
        twilioAccountSid: config.twilioAccountSid ? '****' + config.twilioAccountSid.slice(-4) : null,
        twilioAuthToken: config.twilioAuthToken ? '********' : null,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Envía SMS de prueba
   */
  async enviarPrueba(req: Request, res: Response) {
    try {
      const { destinatario } = req.body;
      
      if (!destinatario) {
        return res.status(400).json({ error: 'Número de teléfono requerido' });
      }

      const resultado = await smsService.enviarPrueba(destinatario);
      
      if (resultado.success) {
        res.json({ message: 'SMS de prueba enviado', sid: resultado.sid });
      } else {
        res.status(400).json({ error: resultado.error });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Obtiene historial de SMS
   */
  async getHistorial(req: Request, res: Response) {
    try {
      const { tipo, estado, limit } = req.query;
      
      const historial = await smsService.getHistorial({
        tipo: tipo as string,
        estado: estado as string,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      
      res.json(historial);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  /**
   * Actualiza preferencias SMS de un usuario
   */
  async updatePreferencias(req: Request, res: Response) {
    try {
      const usuarioId = req.params.usuarioId as string;
      const { celular, smsStockBajo, smsVentasGrandes, smsTardanzas, smsAusencias } = req.body;
      
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      
      const usuario = await prisma.usuario.update({
        where: { id: parseInt(usuarioId, 10) },
        data: {
          celular,
          smsStockBajo,
          smsVentasGrandes,
          smsTardanzas,
          smsAusencias,
        },
        select: {
          id: true,
          nombre: true,
          celular: true,
          smsStockBajo: true,
          smsVentasGrandes: true,
          smsTardanzas: true,
          smsAusencias: true,
        },
      });
      
      await prisma.$disconnect();
      res.json(usuario);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
