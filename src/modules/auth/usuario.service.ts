import bcrypt from 'bcryptjs';
import prisma from '../../config/database';
import { Role } from '../../config/abilities';

export interface CreateUsuarioDTO {
  email: string;
  password: string;
  nombre: string;
  rol?: Role;
}

export interface UpdateUsuarioDTO {
  email?: string;
  nombre?: string;
  rol?: Role;
  activo?: boolean;
}

class UsuarioService {
  async getAll() {
    return prisma.usuario.findMany({
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getById(id: number) {
    return prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
        updatedAt: true
      }
    });
  }

  async create(data: CreateUsuarioDTO) {
    const existingUser = await prisma.usuario.findUnique({
      where: { email: data.email }
    });

    if (existingUser) {
      throw new Error('El email ya está registrado');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    return prisma.usuario.create({
      data: {
        email: data.email,
        password: hashedPassword,
        nombre: data.nombre,
        rol: data.rol || 'VENDEDOR'
      },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true
      }
    });
  }

  async update(id: number, data: UpdateUsuarioDTO) {
    if (data.email) {
      const existingUser = await prisma.usuario.findFirst({
        where: {
          email: data.email,
          NOT: { id }
        }
      });

      if (existingUser) {
        throw new Error('El email ya está en uso');
      }
    }

    return prisma.usuario.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
        updatedAt: true
      }
    });
  }

  async resetPassword(id: number, newPassword: string) {
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    return prisma.usuario.update({
      where: { id },
      data: { password: hashedPassword },
      select: {
        id: true,
        email: true,
        nombre: true
      }
    });
  }

  async delete(id: number) {
    // Verificar que no sea el último admin
    const user = await prisma.usuario.findUnique({ where: { id } });
    
    if (user?.rol === 'ADMIN') {
      const adminCount = await prisma.usuario.count({
        where: { rol: 'ADMIN', activo: true }
      });
      
      if (adminCount <= 1) {
        throw new Error('No se puede eliminar el último administrador');
      }
    }

    return prisma.usuario.delete({ where: { id } });
  }

  async toggleActivo(id: number) {
    const user = await prisma.usuario.findUnique({ where: { id } });
    
    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    // No permitir desactivar el último admin
    if (user.rol === 'ADMIN' && user.activo) {
      const activeAdminCount = await prisma.usuario.count({
        where: { rol: 'ADMIN', activo: true }
      });
      
      if (activeAdminCount <= 1) {
        throw new Error('No se puede desactivar el último administrador activo');
      }
    }

    return prisma.usuario.update({
      where: { id },
      data: { activo: !user.activo },
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true
      }
    });
  }
}

export const usuarioService = new UsuarioService();
