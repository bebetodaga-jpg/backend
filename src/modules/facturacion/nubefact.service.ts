import axios from 'axios';

// Configuración de NUBEFACT - debe estar configurado en .env
const NUBEFACT_URL = process.env.NUBEFACT_URL;
const NUBEFACT_TOKEN = process.env.NUBEFACT_TOKEN;

// Validar configuración
function validateNubefactConfig() {
  if (!NUBEFACT_URL || !NUBEFACT_TOKEN) {
    throw new Error('NUBEFACT_URL y NUBEFACT_TOKEN deben estar configurados en .env para facturación electrónica');
  }
}

// Tipos de comprobante SUNAT
export enum TipoComprobante {
  FACTURA = 1,
  BOLETA = 2,
  NOTA_CREDITO = 3,
  NOTA_DEBITO = 4,
}

// Tipos de documento de identidad
export enum TipoDocumento {
  DNI = 1,
  RUC = 6,
  PASAPORTE = 7,
  CARNET_EXTRANJERIA = 4,
  OTROS = 0,
}

// Unidades de medida SUNAT
export enum UnidadMedida {
  UNIDAD = 'NIU',
  KILOGRAMO = 'KGM',
  LITRO = 'LTR',
  METRO = 'MTR',
  CAJA = 'BX',
  DOCENA = 'DZN',
  PIEZA = 'C62',
  SERVICIO = 'ZZ',
}

// Interface para item de comprobante
export interface NubefactItem {
  unidad_de_medida: string;
  codigo: string;
  descripcion: string;
  cantidad: number;
  valor_unitario: number; // Sin IGV
  precio_unitario: number; // Con IGV
  descuento: number;
  subtotal: number; // Sin IGV
  tipo_de_igv: number; // 1 = Gravado
  igv: number;
  total: number;
  anticipo_regularizacion: boolean;
}

// Interface para enviar comprobante
export interface NubefactComprobante {
  operacion: number; // 1 = Generar, 2 = Generar y enviar PDF
  tipo_de_comprobante: TipoComprobante;
  serie: string;
  numero: number;
  sunat_transaction: number; // 1 = Venta interna
  cliente_tipo_de_documento: TipoDocumento;
  cliente_numero_de_documento: string;
  cliente_denominacion: string;
  cliente_direccion: string;
  cliente_email: string;
  cliente_email_1?: string;
  cliente_email_2?: string;
  fecha_de_emision: string; // dd-mm-yyyy
  fecha_de_vencimiento?: string;
  moneda: number; // 1 = Soles, 2 = Dólares
  tipo_de_cambio?: number;
  porcentaje_de_igv: number;
  descuento_global: number;
  total_descuento: number;
  total_anticipo: number;
  total_gravada: number;
  total_inafecta: number;
  total_exonerada: number;
  total_igv: number;
  total_gratuita: number;
  total_otros_cargos: number;
  total: number;
  percepcion_tipo?: number;
  percepcion_base_imponible?: number;
  total_percepcion?: number;
  total_incluido_percepcion?: number;
  detraccion?: boolean;
  observaciones?: string;
  documento_que_se_modifica_tipo?: number;
  documento_que_se_modifica_serie?: string;
  documento_que_se_modifica_numero?: number;
  tipo_de_nota_de_credito?: number; // 1 = Anulación
  tipo_de_nota_de_debito?: number;
  enviar_automaticamente_a_la_sunat: boolean;
  enviar_automaticamente_al_cliente: boolean;
  codigo_unico?: string;
  condiciones_de_pago?: string;
  medio_de_pago?: string;
  placa_vehiculo?: string;
  orden_compra_servicio?: string;
  tabla_personalizada_codigo?: string;
  formato_de_pdf?: string;
  items: NubefactItem[];
}

// Respuesta de NUBEFACT
export interface NubefactResponse {
  aceptada_por_sunat: boolean;
  sunat_description: string;
  sunat_note: string;
  sunat_responsecode: string;
  sunat_soap_error: string;
  pdf_zip_base64?: string;
  xml_zip_base64?: string;
  cdr_zip_base64?: string;
  cadena_para_codigo_qr: string;
  codigo_hash: string;
  codigo_de_barras?: string;
  enlace: string;
  enlace_del_pdf: string;
  enlace_del_xml: string;
  enlace_del_cdr: string;
  numero: number;
  serie: string;
  tipo_de_comprobante: number;
  errors?: string[];
}

// Servicio de NUBEFACT
export const nubefactService = {
  // IGV actual de Perú (18%)
  IGV_RATE: 0.18,

  // Calcular IGV de un monto con IGV incluido
  calcularIGV(montoConIGV: number): { valorSinIGV: number; igv: number } {
    const valorSinIGV = montoConIGV / (1 + this.IGV_RATE);
    const igv = montoConIGV - valorSinIGV;
    return {
      valorSinIGV: Math.round(valorSinIGV * 100) / 100,
      igv: Math.round(igv * 100) / 100,
    };
  },

  // Formatear fecha para NUBEFACT (dd-mm-yyyy)
  formatearFecha(fecha: Date): string {
    const dia = fecha.getDate().toString().padStart(2, '0');
    const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
    const año = fecha.getFullYear();
    return `${dia}-${mes}-${año}`;
  },

  // Determinar tipo de documento por longitud
  determinarTipoDocumento(documento: string): TipoDocumento {
    if (!documento) return TipoDocumento.OTROS;
    const doc = documento.replace(/\D/g, '');
    if (doc.length === 11) return TipoDocumento.RUC;
    if (doc.length === 8) return TipoDocumento.DNI;
    return TipoDocumento.OTROS;
  },

  // Convertir unidad de medida local a SUNAT
  convertirUnidadMedida(unidad: string): string {
    const unidadesMap: Record<string, string> = {
      unidad: UnidadMedida.UNIDAD,
      und: UnidadMedida.UNIDAD,
      pza: UnidadMedida.PIEZA,
      pieza: UnidadMedida.PIEZA,
      kg: UnidadMedida.KILOGRAMO,
      kilogramo: UnidadMedida.KILOGRAMO,
      lt: UnidadMedida.LITRO,
      litro: UnidadMedida.LITRO,
      mt: UnidadMedida.METRO,
      metro: UnidadMedida.METRO,
      caja: UnidadMedida.CAJA,
      docena: UnidadMedida.DOCENA,
      servicio: UnidadMedida.SERVICIO,
    };
    return unidadesMap[unidad?.toLowerCase()] || UnidadMedida.UNIDAD;
  },

  // Generar siguiente correlativo
  async obtenerCorrelativo(tipo: TipoComprobante, serie: string): Promise<number> {
    // Esto debería buscarse en la base de datos
    // Por ahora retornamos un valor basado en timestamp para pruebas
    const prisma = await import('../../config/database').then(m => m.default);
    
    const ultimoComprobante = await prisma.factura.findFirst({
      where: {
        numeroFactura: {
          startsWith: serie,
        },
      },
      orderBy: { id: 'desc' },
    });

    if (ultimoComprobante) {
      const partes = ultimoComprobante.numeroFactura.split('-');
      if (partes.length === 2) {
        return parseInt(partes[1]) + 1;
      }
    }
    return 1;
  },

  // Enviar comprobante a NUBEFACT
  async enviarComprobante(comprobante: NubefactComprobante): Promise<NubefactResponse> {
    validateNubefactConfig();
    try {
      console.log('Enviando comprobante a NUBEFACT:', JSON.stringify(comprobante, null, 2));
      
      const response = await axios.post<NubefactResponse>(
        NUBEFACT_URL!,
        comprobante,
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token token=${NUBEFACT_TOKEN}`,
          },
        }
      );

      console.log('Respuesta NUBEFACT:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('Error NUBEFACT:', error.response?.data || error.message);
      
      if (error.response?.data) {
        const errorData = error.response.data;
        throw new Error(
          errorData.errors?.join(', ') || 
          errorData.message || 
          'Error al enviar comprobante a SUNAT'
        );
      }
      throw error;
    }
  },

  // Crear factura electrónica
  async crearFactura(params: {
    serie?: string;
    numero?: number;
    cliente: {
      documento: string;
      nombre: string;
      direccion?: string;
      email?: string;
    };
    items: Array<{
      codigo: string;
      descripcion: string;
      unidadMedida: string;
      cantidad: number;
      precioConIGV: number;
      descuento?: number;
    }>;
    descuentoGlobal?: number;
    observaciones?: string;
    enviarAlCliente?: boolean;
  }): Promise<NubefactResponse> {
    const serie = params.serie || 'F001';
    const numero = params.numero || await this.obtenerCorrelativo(TipoComprobante.FACTURA, serie);
    
    // Calcular items con IGV
    let totalGravada = 0;
    let totalIGV = 0;
    let totalDescuento = 0;

    const items: NubefactItem[] = params.items.map(item => {
      const { valorSinIGV, igv } = this.calcularIGV(item.precioConIGV);
      const subtotalItem = valorSinIGV * item.cantidad;
      const igvItem = igv * item.cantidad;
      const descuentoItem = item.descuento || 0;

      totalGravada += subtotalItem - descuentoItem;
      totalIGV += igvItem;
      totalDescuento += descuentoItem;

      return {
        unidad_de_medida: this.convertirUnidadMedida(item.unidadMedida),
        codigo: item.codigo,
        descripcion: item.descripcion,
        cantidad: item.cantidad,
        valor_unitario: valorSinIGV,
        precio_unitario: item.precioConIGV,
        descuento: descuentoItem,
        subtotal: subtotalItem,
        tipo_de_igv: 1, // Gravado - Operación Onerosa
        igv: igvItem,
        total: subtotalItem + igvItem,
        anticipo_regularizacion: false,
      };
    });

    const descuentoGlobal = params.descuentoGlobal || 0;
    totalDescuento += descuentoGlobal;
    totalGravada -= descuentoGlobal;
    
    const total = totalGravada + totalIGV;

    const comprobante: NubefactComprobante = {
      operacion: 1, // Generar comprobante
      tipo_de_comprobante: TipoComprobante.FACTURA,
      serie,
      numero,
      sunat_transaction: 1, // Venta interna
      cliente_tipo_de_documento: this.determinarTipoDocumento(params.cliente.documento),
      cliente_numero_de_documento: params.cliente.documento,
      cliente_denominacion: params.cliente.nombre,
      cliente_direccion: params.cliente.direccion || '-',
      cliente_email: params.cliente.email || '',
      fecha_de_emision: this.formatearFecha(new Date()),
      moneda: 1, // Soles
      porcentaje_de_igv: 18,
      descuento_global: descuentoGlobal,
      total_descuento: totalDescuento,
      total_anticipo: 0,
      total_gravada: Math.round(totalGravada * 100) / 100,
      total_inafecta: 0,
      total_exonerada: 0,
      total_igv: Math.round(totalIGV * 100) / 100,
      total_gratuita: 0,
      total_otros_cargos: 0,
      total: Math.round(total * 100) / 100,
      observaciones: params.observaciones,
      enviar_automaticamente_a_la_sunat: true,
      enviar_automaticamente_al_cliente: params.enviarAlCliente || false,
      items,
    };

    return this.enviarComprobante(comprobante);
  },

  // Crear boleta de venta
  async crearBoleta(params: {
    serie?: string;
    numero?: number;
    cliente: {
      documento: string;
      nombre: string;
      direccion?: string;
      email?: string;
    };
    items: Array<{
      codigo: string;
      descripcion: string;
      unidadMedida: string;
      cantidad: number;
      precioConIGV: number;
      descuento?: number;
    }>;
    descuentoGlobal?: number;
    observaciones?: string;
    enviarAlCliente?: boolean;
  }): Promise<NubefactResponse> {
    const serie = params.serie || 'B001';
    const numero = params.numero || await this.obtenerCorrelativo(TipoComprobante.BOLETA, serie);
    
    // Calcular items con IGV
    let totalGravada = 0;
    let totalIGV = 0;
    let totalDescuento = 0;

    const items: NubefactItem[] = params.items.map(item => {
      const { valorSinIGV, igv } = this.calcularIGV(item.precioConIGV);
      const subtotalItem = valorSinIGV * item.cantidad;
      const igvItem = igv * item.cantidad;
      const descuentoItem = item.descuento || 0;

      totalGravada += subtotalItem - descuentoItem;
      totalIGV += igvItem;
      totalDescuento += descuentoItem;

      return {
        unidad_de_medida: this.convertirUnidadMedida(item.unidadMedida),
        codigo: item.codigo,
        descripcion: item.descripcion,
        cantidad: item.cantidad,
        valor_unitario: valorSinIGV,
        precio_unitario: item.precioConIGV,
        descuento: descuentoItem,
        subtotal: subtotalItem,
        tipo_de_igv: 1,
        igv: igvItem,
        total: subtotalItem + igvItem,
        anticipo_regularizacion: false,
      };
    });

    const descuentoGlobal = params.descuentoGlobal || 0;
    totalDescuento += descuentoGlobal;
    totalGravada -= descuentoGlobal;
    
    const total = totalGravada + totalIGV;

    const comprobante: NubefactComprobante = {
      operacion: 1,
      tipo_de_comprobante: TipoComprobante.BOLETA,
      serie,
      numero,
      sunat_transaction: 1,
      cliente_tipo_de_documento: this.determinarTipoDocumento(params.cliente.documento),
      cliente_numero_de_documento: params.cliente.documento || '00000000',
      cliente_denominacion: params.cliente.nombre || 'CLIENTE VARIOS',
      cliente_direccion: params.cliente.direccion || '-',
      cliente_email: params.cliente.email || '',
      fecha_de_emision: this.formatearFecha(new Date()),
      moneda: 1,
      porcentaje_de_igv: 18,
      descuento_global: descuentoGlobal,
      total_descuento: totalDescuento,
      total_anticipo: 0,
      total_gravada: Math.round(totalGravada * 100) / 100,
      total_inafecta: 0,
      total_exonerada: 0,
      total_igv: Math.round(totalIGV * 100) / 100,
      total_gratuita: 0,
      total_otros_cargos: 0,
      total: Math.round(total * 100) / 100,
      observaciones: params.observaciones,
      enviar_automaticamente_a_la_sunat: true,
      enviar_automaticamente_al_cliente: params.enviarAlCliente || false,
      items,
    };

    return this.enviarComprobante(comprobante);
  },

  // Crear nota de crédito (para anulaciones/devoluciones)
  async crearNotaCredito(params: {
    serie?: string;
    numero?: number;
    documentoModificado: {
      tipo: TipoComprobante;
      serie: string;
      numero: number;
    };
    tipoNotaCredito: number; // 1 = Anulación, 2 = Corrección, etc.
    motivo: string;
    cliente: {
      documento: string;
      nombre: string;
      direccion?: string;
      email?: string;
    };
    items: Array<{
      codigo: string;
      descripcion: string;
      unidadMedida: string;
      cantidad: number;
      precioConIGV: number;
      descuento?: number;
    }>;
  }): Promise<NubefactResponse> {
    const serie = params.serie || 'FC01'; // Serie para NC de facturas
    const numero = params.numero || await this.obtenerCorrelativo(TipoComprobante.NOTA_CREDITO, serie);
    
    // Calcular items con IGV
    let totalGravada = 0;
    let totalIGV = 0;

    const items: NubefactItem[] = params.items.map(item => {
      const { valorSinIGV, igv } = this.calcularIGV(item.precioConIGV);
      const subtotalItem = valorSinIGV * item.cantidad;
      const igvItem = igv * item.cantidad;

      totalGravada += subtotalItem;
      totalIGV += igvItem;

      return {
        unidad_de_medida: this.convertirUnidadMedida(item.unidadMedida),
        codigo: item.codigo,
        descripcion: item.descripcion,
        cantidad: item.cantidad,
        valor_unitario: valorSinIGV,
        precio_unitario: item.precioConIGV,
        descuento: 0,
        subtotal: subtotalItem,
        tipo_de_igv: 1,
        igv: igvItem,
        total: subtotalItem + igvItem,
        anticipo_regularizacion: false,
      };
    });

    const total = totalGravada + totalIGV;

    const comprobante: NubefactComprobante = {
      operacion: 1,
      tipo_de_comprobante: TipoComprobante.NOTA_CREDITO,
      serie,
      numero,
      sunat_transaction: 1,
      cliente_tipo_de_documento: this.determinarTipoDocumento(params.cliente.documento),
      cliente_numero_de_documento: params.cliente.documento,
      cliente_denominacion: params.cliente.nombre,
      cliente_direccion: params.cliente.direccion || '-',
      cliente_email: params.cliente.email || '',
      fecha_de_emision: this.formatearFecha(new Date()),
      moneda: 1,
      porcentaje_de_igv: 18,
      descuento_global: 0,
      total_descuento: 0,
      total_anticipo: 0,
      total_gravada: Math.round(totalGravada * 100) / 100,
      total_inafecta: 0,
      total_exonerada: 0,
      total_igv: Math.round(totalIGV * 100) / 100,
      total_gratuita: 0,
      total_otros_cargos: 0,
      total: Math.round(total * 100) / 100,
      documento_que_se_modifica_tipo: params.documentoModificado.tipo,
      documento_que_se_modifica_serie: params.documentoModificado.serie,
      documento_que_se_modifica_numero: params.documentoModificado.numero,
      tipo_de_nota_de_credito: params.tipoNotaCredito,
      observaciones: params.motivo,
      enviar_automaticamente_a_la_sunat: true,
      enviar_automaticamente_al_cliente: false,
      items,
    };

    return this.enviarComprobante(comprobante);
  },

  // Consultar estado de comprobante
  async consultarComprobante(tipo: TipoComprobante, serie: string, numero: number): Promise<any> {
    validateNubefactConfig();
    try {
      const response = await axios.get(
        `${NUBEFACT_URL!}`,
        {
          params: {
            operacion: 'consultar',
            tipo_de_comprobante: tipo,
            serie,
            numero,
          },
          headers: {
            'Authorization': `Token token=${NUBEFACT_TOKEN}`,
          },
        }
      );
      return response.data;
    } catch (error: any) {
      console.error('Error consultando comprobante:', error.response?.data || error.message);
      throw error;
    }
  },
};

export default nubefactService;
