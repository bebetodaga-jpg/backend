import prisma from '../../config/database';

export interface CreateClienteDTO {
  nombre: string;
  documento?: string;
  telefono?: string;
  email?: string;
  direccion?: string;
}

export interface UpdateClienteDTO extends Partial<CreateClienteDTO> {}

export const ClienteService = {
  // Obtener todos los clientes
  async findAll(search?: string) {
    const where = search
      ? {
          OR: [
            { nombre: { contains: search } },
            { documento: { contains: search } },
            { telefono: { contains: search } },
            { email: { contains: search } },
          ],
        }
      : {};

    return prisma.cliente.findMany({
      where,
      include: {
        _count: {
          select: { facturas: true },
        },
      },
      orderBy: { nombre: 'asc' },
    });
  },

  // Obtener cliente por ID
  async findById(id: number) {
    return prisma.cliente.findUnique({
      where: { id },
      include: {
        facturas: {
          orderBy: { fechaEmision: 'desc' },
          take: 10,
        },
        _count: {
          select: { facturas: true },
        },
      },
    });
  },

  // Buscar por documento
  async findByDocumento(documento: string) {
    return prisma.cliente.findUnique({
      where: { documento },
    });
  },

  // Crear cliente
  async create(data: CreateClienteDTO) {
    return prisma.cliente.create({
      data,
    });
  },

  // Actualizar cliente
  async update(id: number, data: UpdateClienteDTO) {
    return prisma.cliente.update({
      where: { id },
      data,
    });
  },

  // Eliminar cliente
  async delete(id: number) {
    // Verificar si tiene facturas
    const cliente = await prisma.cliente.findUnique({
      where: { id },
      include: { _count: { select: { facturas: true } } },
    });

    if (cliente && cliente._count.facturas > 0) {
      throw new Error('No se puede eliminar un cliente con facturas asociadas');
    }

    return prisma.cliente.delete({
      where: { id },
    });
  },

  // Estadísticas del cliente
  async getEstadisticas(id: number) {
    const facturas = await prisma.factura.findMany({
      where: { clienteId: id, estado: 'pagada' },
    });

    const totalCompras = facturas.reduce((sum, f) => sum + f.total, 0);
    const cantidadFacturas = facturas.length;

    return {
      totalCompras,
      cantidadFacturas,
      promedioCompra: cantidadFacturas > 0 ? totalCompras / cantidadFacturas : 0,
    };
  },
};
