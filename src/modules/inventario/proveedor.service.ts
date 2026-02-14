import prisma from '../../config/database';

export interface CreateProveedorDTO {
  nombre: string;
  telefono?: string;
  email?: string;
  direccion?: string;
}

export interface UpdateProveedorDTO extends Partial<CreateProveedorDTO> {}

export const ProveedorService = {
  // Obtener todos los proveedores
  async findAll(search?: string) {
    const where = search
      ? {
          OR: [
            { nombre: { contains: search } },
            { email: { contains: search } },
            { telefono: { contains: search } },
          ],
        }
      : {};

    return prisma.proveedor.findMany({
      where,
      include: {
        _count: {
          select: { productos: true },
        },
      },
      orderBy: { nombre: 'asc' },
    });
  },

  // Obtener proveedor por ID
  async findById(id: number) {
    return prisma.proveedor.findUnique({
      where: { id },
      include: {
        productos: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            stockActual: true,
            precioVenta: true,
          },
        },
      },
    });
  },

  // Crear proveedor
  async create(data: CreateProveedorDTO) {
    return prisma.proveedor.create({
      data,
    });
  },

  // Actualizar proveedor
  async update(id: number, data: UpdateProveedorDTO) {
    return prisma.proveedor.update({
      where: { id },
      data,
    });
  },

  // Eliminar proveedor
  async delete(id: number) {
    // Verificar si tiene productos asociados
    const proveedor = await prisma.proveedor.findUnique({
      where: { id },
      include: { _count: { select: { productos: true } } },
    });

    if (proveedor && proveedor._count.productos > 0) {
      throw new Error('No se puede eliminar un proveedor con productos asociados');
    }

    return prisma.proveedor.delete({
      where: { id },
    });
  },
};
