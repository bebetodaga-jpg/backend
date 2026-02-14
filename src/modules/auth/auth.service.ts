import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/database';
import { defineAbilitiesFor, serializeAbilities, UserContext, Role } from '../../config/abilities';

// JWT_SECRET debe estar configurado en .env - no usar fallback en producción
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET no está configurado en las variables de entorno. Configúralo en .env');
  }
  return secret;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface RegisterDTO {
  email: string;
  password: string;
  nombre: string;
  rol?: Role;
}

export interface AuthResponse {
  user: {
    id: number;
    email: string;
    nombre: string;
    rol: Role;
  };
  token: string;
  abilities: Array<{ action: string; subject: string; inverted?: boolean }>;
}

class AuthService {
  /**
   * Registrar un nuevo usuario
   */
  async register(data: RegisterDTO): Promise<AuthResponse> {
    // Verificar si el email ya existe
    const existingUser = await prisma.usuario.findUnique({
      where: { email: data.email }
    });

    if (existingUser) {
      throw new Error('El email ya está registrado');
    }

    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Crear usuario
    const user = await prisma.usuario.create({
      data: {
        email: data.email,
        password: hashedPassword,
        nombre: data.nombre,
        rol: data.rol || 'VENDEDOR'
      }
    });

    // Generar token y abilities
    return this.generateAuthResponse(user);
  }

  /**
   * Iniciar sesión
   */
  async login(data: LoginDTO): Promise<AuthResponse> {
    // Buscar usuario por email
    const user = await prisma.usuario.findUnique({
      where: { email: data.email }
    });

    if (!user) {
      throw new Error('Credenciales inválidas');
    }

    if (!user.activo) {
      throw new Error('Usuario desactivado. Contacte al administrador.');
    }

    // Verificar contraseña
    const validPassword = await bcrypt.compare(data.password, user.password);
    if (!validPassword) {
      throw new Error('Credenciales inválidas');
    }

    return this.generateAuthResponse(user);
  }

  /**
   * Verificar token y obtener usuario
   */
  async verifyToken(token: string): Promise<UserContext> {
    try {
      const decoded = jwt.verify(token, getJwtSecret()) as { userId: number };
      
      const user = await prisma.usuario.findUnique({
        where: { id: decoded.userId }
      });

      if (!user || !user.activo) {
        throw new Error('Usuario no válido');
      }

      return {
        id: user.id,
        email: user.email,
        nombre: user.nombre,
        rol: user.rol as Role
      };
    } catch (error) {
      throw new Error('Token inválido o expirado');
    }
  }

  /**
   * Obtener perfil del usuario actual
   */
  async getProfile(userId: number): Promise<AuthResponse> {
    const user = await prisma.usuario.findUnique({
      where: { id: userId }
    });

    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    return this.generateAuthResponse(user, false);
  }

  /**
   * Cambiar contraseña
   */
  async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    const user = await prisma.usuario.findUnique({
      where: { id: userId }
    });

    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      throw new Error('Contraseña actual incorrecta');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.usuario.update({
      where: { id: userId },
      data: { password: hashedPassword }
    });
  }

  /**
   * Generar respuesta de autenticación con token y abilities
   */
  private generateAuthResponse(user: any, includeToken = true): AuthResponse {
    const userContext: UserContext = {
      id: user.id,
      email: user.email,
      nombre: user.nombre,
      rol: user.rol as Role
    };

    const ability = defineAbilitiesFor(userContext);
    const abilities = serializeAbilities(ability);

    const response: AuthResponse = {
      user: {
        id: user.id,
        email: user.email,
        nombre: user.nombre,
        rol: user.rol as Role
      },
      token: '',
      abilities
    };

    if (includeToken) {
      response.token = jwt.sign(
        { userId: user.id },
        getJwtSecret(),
        { expiresIn: '8h' }
      );
    }

    return response;
  }

  /**
   * Crear usuario administrador inicial si no existe
   */
  async createInitialAdmin(): Promise<void> {
    const adminExists = await prisma.usuario.findFirst({
      where: { rol: 'ADMIN' }
    });

    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await prisma.usuario.create({
        data: {
          email: 'admin@ferreteria.com',
          password: hashedPassword,
          nombre: 'Administrador',
          rol: 'ADMIN'
        }
      });
      console.log('✅ Usuario administrador creado: admin@ferreteria.com / admin123');
    }
  }
}

export const authService = new AuthService();
