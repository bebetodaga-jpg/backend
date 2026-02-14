import axios from 'axios';

// Interfaces para respuestas
export interface DatosPersonaDNI {
  dni: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
  direccion?: string;
}

export interface DatosEmpresaRUC {
  ruc: string;
  razonSocial: string;
  nombreComercial?: string;
  direccion?: string;
  estado?: string;
  condicion?: string;
  tipo?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
}

class ReniecService {
  // APIs disponibles para consultar DNI/RUC en Perú
  // Token de apis.net.pe - Obtén uno gratis en https://apis.net.pe
  private readonly APIS_NET_PE_TOKEN = process.env.APIS_NET_PE_TOKEN || '';

  async consultarDNI(dni: string): Promise<DatosPersonaDNI> {
    // Validar formato de DNI
    if (!/^\d{8}$/.test(dni)) {
      throw new Error('El DNI debe tener 8 dígitos numéricos');
    }

    // Intentar primero con apis.net.pe que tiene token configurado
    const apis = [
      () => this.consultarDNI_ApisNetPe(dni),
      () => this.consultarDNI_ReniecCloud(dni),
      () => this.consultarDNI_JneGob(dni),
    ];

    for (const apiCall of apis) {
      try {
        const resultado = await apiCall();
        if (resultado && resultado.nombres) {
          console.log('✅ DNI encontrado exitosamente');
          return resultado;
        }
      } catch (error: any) {
        console.log('API falló, intentando siguiente...', error.message);
      }
    }

    // Si ninguna API funciona, lanzar error
    throw new Error('No se pudo consultar el DNI. Verifique su conexión a internet o configure APIS_NET_PE_TOKEN en .env');
  }

  // API gratuita reniec.cloud
  private async consultarDNI_ReniecCloud(dni: string): Promise<DatosPersonaDNI> {
    console.log(`Consultando DNI ${dni} en reniec.cloud...`);
    const response = await axios.get(`https://api.reniec.cloud/dni/${dni}`, {
      timeout: 10000,
      headers: {
        'Accept': 'application/json',
      }
    });

    if (response.data && response.data.nombres) {
      const data = response.data;
      return {
        dni: dni,
        nombres: data.nombres || '',
        apellidoPaterno: data.apellidoPaterno || data.apellido_paterno || '',
        apellidoMaterno: data.apellidoMaterno || data.apellido_materno || '',
        nombreCompleto: `${data.apellidoPaterno || data.apellido_paterno || ''} ${data.apellidoMaterno || data.apellido_materno || ''}, ${data.nombres || ''}`.trim(),
        direccion: data.direccion || ''
      };
    }
    throw new Error('No se encontró información');
  }

  // API JNE (Jurado Nacional de Elecciones)
  private async consultarDNI_JneGob(dni: string): Promise<DatosPersonaDNI> {
    console.log(`Consultando DNI ${dni} en API alternativa...`);
    const response = await axios.post('https://eldni.com/pe/buscar-por-dni', 
      `dni=${dni}`,
      {
        timeout: 10000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        }
      }
    );

    if (response.data && response.data.nombres) {
      const data = response.data;
      return {
        dni: dni,
        nombres: data.nombres || '',
        apellidoPaterno: data.apellido_paterno || '',
        apellidoMaterno: data.apellido_materno || '',
        nombreCompleto: `${data.apellido_paterno || ''} ${data.apellido_materno || ''}, ${data.nombres || ''}`.trim(),
        direccion: ''
      };
    }
    throw new Error('No se encontró información');
  }

  // API de apis.net.pe (requiere token)
  private async consultarDNI_ApisNetPe(dni: string): Promise<DatosPersonaDNI> {
    if (!this.APIS_NET_PE_TOKEN) {
      throw new Error('Token no configurado');
    }

    console.log(`Consultando DNI ${dni} en apis.net.pe...`);
    const response = await axios.get(`https://api.apis.net.pe/v1/dni?numero=${dni}`, {
      timeout: 10000,
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${this.APIS_NET_PE_TOKEN}`
      }
    });

    if (response.data && response.data.nombres) {
      const data = response.data;
      return {
        dni: dni,
        nombres: data.nombres || '',
        apellidoPaterno: data.apellidoPaterno || '',
        apellidoMaterno: data.apellidoMaterno || '',
        nombreCompleto: data.nombre || `${data.apellidoPaterno} ${data.apellidoMaterno}, ${data.nombres}`,
        direccion: data.direccion || ''
      };
    }
    throw new Error('No se encontró información');
  }

  async consultarRUC(ruc: string): Promise<DatosEmpresaRUC> {
    // Validar formato de RUC
    if (!/^\d{11}$/.test(ruc)) {
      throw new Error('El RUC debe tener 11 dígitos numéricos');
    }

    // Intentar primero con apis.net.pe que tiene token configurado
    const apis = [
      () => this.consultarRUC_ApisNetPe(ruc),
      () => this.consultarRUC_MigoCloud(ruc),
    ];

    for (const apiCall of apis) {
      try {
        const resultado = await apiCall();
        if (resultado && resultado.razonSocial) {
          console.log('✅ RUC encontrado exitosamente');
          return resultado;
        }
      } catch (error: any) {
        console.log('API falló, intentando siguiente...', error.message);
      }
    }

    // Si ninguna API funciona, lanzar error
    throw new Error('No se pudo consultar el RUC. Verifique su conexión a internet o configure APIS_NET_PE_TOKEN en .env');
  }

  // API gratuita migo.pe para RUC
  private async consultarRUC_MigoCloud(ruc: string): Promise<DatosEmpresaRUC> {
    console.log(`Consultando RUC ${ruc} en migo.pe...`);
    const response = await axios.get(`https://api.migo.pe/api/v1/ruc/${ruc}`, {
      timeout: 10000,
      headers: {
        'Accept': 'application/json',
      }
    });

    if (response.data && (response.data.razon_social || response.data.razonSocial)) {
      const data = response.data;
      return {
        ruc: ruc,
        razonSocial: data.razon_social || data.razonSocial || data.nombre || '',
        nombreComercial: data.nombre_comercial || data.nombreComercial || '',
        direccion: data.direccion || data.direccion_fiscal || '',
        estado: data.estado || '',
        condicion: data.condicion || '',
        tipo: data.tipo || data.tipo_contribuyente || '',
        departamento: data.departamento || '',
        provincia: data.provincia || '',
        distrito: data.distrito || ''
      };
    }
    throw new Error('No se encontró información');
  }

  // API de apis.net.pe para RUC (requiere token)
  private async consultarRUC_ApisNetPe(ruc: string): Promise<DatosEmpresaRUC> {
    if (!this.APIS_NET_PE_TOKEN) {
      throw new Error('Token no configurado');
    }
    
    console.log(`Consultando RUC ${ruc} en apis.net.pe...`);
    const response = await axios.get(`https://api.apis.net.pe/v1/ruc?numero=${ruc}`, {
      timeout: 10000,
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${this.APIS_NET_PE_TOKEN}`
      }
    });

    if (response.data && response.data.nombre) {
      const data = response.data;
      return {
        ruc: ruc,
        razonSocial: data.nombre || '',
        nombreComercial: data.nombreComercial || '',
        direccion: data.direccion || '',
        estado: data.estado || '',
        condicion: data.condicion || '',
        tipo: data.tipo || '',
        departamento: data.departamento || '',
        provincia: data.provincia || '',
        distrito: data.distrito || ''
      };
    }
    throw new Error('No se encontró información');
  }

  async consultarDocumento(documento: string): Promise<DatosPersonaDNI | DatosEmpresaRUC> {
    // Determinar si es DNI (8 dígitos) o RUC (11 dígitos)
    if (/^\d{8}$/.test(documento)) {
      return this.consultarDNI(documento);
    } else if (/^\d{11}$/.test(documento)) {
      return this.consultarRUC(documento);
    } else {
      throw new Error('El documento debe ser un DNI (8 dígitos) o RUC (11 dígitos)');
    }
  }
}

export const reniecService = new ReniecService();
