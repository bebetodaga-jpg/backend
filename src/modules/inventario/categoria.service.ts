import prisma from '../../config/database';

export interface CreateCategoriaDTO {
  nombre: string;
  descripcion?: string;
}

export interface UpdateCategoriaDTO extends Partial<CreateCategoriaDTO> {}

export const CategoriaService = {
  // Obtener todas las categorías
  async findAll() {
    return prisma.categoria.findMany({
      include: {
        _count: {
          select: { productos: true },
        },
      },
      orderBy: { nombre: 'asc' },
    });
  },

  // Obtener categoría por ID
  async findById(id: number) {
    return prisma.categoria.findUnique({
      where: { id },
      include: {
        productos: true,
        _count: {
          select: { productos: true },
        },
      },
    });
  },

  // Crear categoría
  async create(data: CreateCategoriaDTO) {
    return prisma.categoria.create({
      data,
    });
  },

  // Actualizar categoría
  async update(id: number, data: UpdateCategoriaDTO) {
    return prisma.categoria.update({
      where: { id },
      data,
    });
  },

  // Eliminar categoría
  async delete(id: number) {
    // Verificar si hay productos asociados
    const categoria = await prisma.categoria.findUnique({
      where: { id },
      include: {
        _count: {
          select: { productos: true },
        },
      },
    });

    if (categoria && categoria._count.productos > 0) {
      throw new Error('No se puede eliminar una categoría con productos asociados');
    }

    return prisma.categoria.delete({
      where: { id },
    });
  },
};
