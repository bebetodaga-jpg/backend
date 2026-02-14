import twilio from 'twilio';
import prisma from '../../config/database';

interface SMSResult {
  success: boolean;
  sid?: string;
  error?: string;
}

interface ConfiguracionSMS {
  twilioAccountSid: string | null;
  twilioAuthToken: string | null;
  twilioPhoneNumber: string | null;
  stockMinimoAlerta: number;
  ventaMinimaAlerta: number;
  horaInicioEnvio: string;
  horaFinEnvio: string;
  activo: boolean;
}

export const smsService = {
  /**
   * Obtiene la configuración de SMS
   */
  async getConfig(): Promise<ConfiguracionSMS | null> {
    const config = await prisma.configuracionSMS.findFirst();
    return config;
  },

  /**
   * Guarda o actualiza la configuración de SMS
   */
  async saveConfig(data: Partial<ConfiguracionSMS>): Promise<ConfiguracionSMS> {
    const existing = await prisma.configuracionSMS.findFirst();
    
    if (existing) {
      return prisma.configuracionSMS.update({
        where: { id: existing.id },
        data,
      });
    } else {
      return prisma.configuracionSMS.create({
        data: data as any,
      });
    }
  },

  /**
   * Verifica si está dentro del horario permitido para enviar SMS
   */
  isDentroHorario(horaInicio: string, horaFin: string): boolean {
    const ahora = new Date();
    const horaActual = ahora.getHours() * 60 + ahora.getMinutes();
    
    const [hI, mI] = horaInicio.split(':').map(Number);
    const [hF, mF] = horaFin.split(':').map(Number);
    
    const inicioMinutos = hI * 60 + mI;
    const finMinutos = hF * 60 + mF;
    
    return horaActual >= inicioMinutos && horaActual <= finMinutos;
  },

  /**
   * Envía un SMS usando Twilio
   */
  async enviarSMS(destinatario: string, mensaje: string, tipo: string): Promise<SMSResult> {
    const config = await this.getConfig();
    
    if (!config || !config.activo) {
      return { success: false, error: 'Notificaciones SMS desactivadas' };
    }

    if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioPhoneNumber) {
      return { success: false, error: 'Configuración de Twilio incompleta' };
    }

    // Verificar horario
    if (!this.isDentroHorario(config.horaInicioEnvio, config.horaFinEnvio)) {
      // Guardar como pendiente para enviar luego (opcional)
      await prisma.notificacionSMS.create({
        data: {
          tipo,
          destinatario,
          mensaje,
          estado: 'pendiente',
          error: 'Fuera de horario permitido',
        },
      });
      return { success: false, error: 'Fuera de horario de envío' };
    }

    try {
      const client = twilio(config.twilioAccountSid, config.twilioAuthToken);
      
      const message = await client.messages.create({
        body: mensaje,
        from: config.twilioPhoneNumber,
        to: destinatario,
      });

      // Registrar SMS enviado
      await prisma.notificacionSMS.create({
        data: {
          tipo,
          destinatario,
          mensaje,
          estado: 'enviado',
          twilioSid: message.sid,
        },
      });

      return { success: true, sid: message.sid };
    } catch (error: any) {
      // Registrar error
      await prisma.notificacionSMS.create({
        data: {
          tipo,
          destinatario,
          mensaje,
          estado: 'error',
          error: error.message,
        },
      });

      return { success: false, error: error.message };
    }
  },

  /**
   * Obtiene usuarios con SMS activo para un tipo de notificación
   */
  async getDestinatarios(tipo: 'stockBajo' | 'ventasGrandes' | 'tardanzas' | 'ausencias') {
    const where: any = {
      activo: true,
      celular: { not: null },
    };

    switch (tipo) {
      case 'stockBajo':
        where.smsStockBajo = true;
        break;
      case 'ventasGrandes':
        where.smsVentasGrandes = true;
        break;
      case 'tardanzas':
        where.smsTardanzas = true;
        break;
      case 'ausencias':
        where.smsAusencias = true;
        break;
    }

    return prisma.usuario.findMany({
      where,
      select: { id: true, nombre: true, celular: true },
    });
  },

  /**
   * Notifica stock bajo de un producto
   */
  async notificarStockBajo(producto: { nombre: string; stock: number }) {
    const config = await this.getConfig();
    if (!config || producto.stock > config.stockMinimoAlerta) return;

    const destinatarios = await this.getDestinatarios('stockBajo');
    const mensaje = `⚠️ ALERTA STOCK BAJO\n${producto.nombre}\nStock actual: ${producto.stock} unidades\n- Ferretería Gabi`;

    for (const dest of destinatarios) {
      if (dest.celular) {
        await this.enviarSMS(dest.celular, mensaje, 'stock_bajo');
      }
    }
  },

  /**
   * Notifica una venta grande
   */
  async notificarVentaGrande(venta: { id: number; total: number; cliente?: string }) {
    const config = await this.getConfig();
    if (!config || venta.total < config.ventaMinimaAlerta) return;

    const destinatarios = await this.getDestinatarios('ventasGrandes');
    const cliente = venta.cliente || 'Cliente general';
    const mensaje = `💰 VENTA GRANDE\nFactura #${venta.id}\nTotal: S/ ${venta.total.toFixed(2)}\nCliente: ${cliente}\n- Ferretería Gabi`;

    for (const dest of destinatarios) {
      if (dest.celular) {
        await this.enviarSMS(dest.celular, mensaje, 'venta_grande');
      }
    }
  },

  /**
   * Notifica tardanza de empleado
   */
  async notificarTardanza(empleado: { nombre: string; apellido: string; horaEntrada: string }) {
    const destinatarios = await this.getDestinatarios('tardanzas');
    const mensaje = `⏰ TARDANZA\n${empleado.nombre} ${empleado.apellido}\nHora entrada: ${empleado.horaEntrada}\n- Ferretería Gabi`;

    for (const dest of destinatarios) {
      if (dest.celular) {
        await this.enviarSMS(dest.celular, mensaje, 'tardanza');
      }
    }
  },

  /**
   * Notifica ausencia de empleado
   */
  async notificarAusencia(empleados: { nombre: string; apellido: string }[]) {
    if (empleados.length === 0) return;

    const destinatarios = await this.getDestinatarios('ausencias');
    const listaEmpleados = empleados.map(e => `- ${e.nombre} ${e.apellido}`).join('\n');
    const mensaje = `❌ AUSENCIAS HOY\n${listaEmpleados}\n- Ferretería Gabi`;

    for (const dest of destinatarios) {
      if (dest.celular) {
        await this.enviarSMS(dest.celular, mensaje, 'ausencia');
      }
    }
  },

  /**
   * Obtiene historial de SMS enviados
   */
  async getHistorial(filtros?: { tipo?: string; estado?: string; limit?: number }) {
    const where: any = {};
    
    if (filtros?.tipo) where.tipo = filtros.tipo;
    if (filtros?.estado) where.estado = filtros.estado;

    return prisma.notificacionSMS.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: filtros?.limit || 50,
    });
  },

  /**
   * Envía un SMS de prueba
   */
  async enviarPrueba(destinatario: string): Promise<SMSResult> {
    const mensaje = '✅ SMS de prueba desde Ferretería Gabi. Las notificaciones están funcionando correctamente.';
    return this.enviarSMS(destinatario, mensaje, 'prueba');
  },
};
