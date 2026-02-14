import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../../config/database';
import { defineAbilitiesFor, UserContext, Role, Actions, Subjects, AppAbility } from '../../config/abilities';

const JWT_SECRET = process.env.JWT_SECRET || 'ferreteria-gabi-secret-key-2026';

// Extender Request para incluir user y ability
declare global {
  namespace Express {
    interface Request {
      user?: UserContext;
      ability?: AppAbility;
    }
  }
}

/**
 * Middleware de autenticación - Verifica el token JWT
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token no proporcionado' });
    }

    const token = authHeader.split(' ')[1];

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };

    const user = await prisma.usuario.findUnique({
      where: { id: decoded.userId }
    });

    if (!user || !user.activo) {
      return res.status(401).json({ error: 'Usuario no válido o desactivado' });
    }

    // Agregar usuario al request
    req.user = {
      id: user.id,
      email: user.email,
      nombre: user.nombre,
      rol: user.rol as Role
    };

    // Agregar abilities al request
    req.ability = defineAbilitiesFor(req.user);

    next();
  } catch (error) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

/**
 * Middleware de autorización - Verifica si el usuario tiene permiso para realizar una acción
 * @param action - Acción a realizar (create, read, update, delete, manage)
 * @param subject - Recurso sobre el que se realiza la acción
 */
export function authorize(action: Actions, subject: Subjects) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !req.ability) {
      return res.status(401).json({ error: 'No autenticado' });
    }

    if (!req.ability.can(action, subject)) {
      return res.status(403).json({ 
        error: 'No tienes permiso para realizar esta acción',
        action,
        subject
      });
    }

    next();
  };
}

/**
 * Middleware opcional de autenticación - Intenta autenticar pero no falla si no hay token
 */
export async function optionalAuthMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };

      const user = await prisma.usuario.findUnique({
        where: { id: decoded.userId }
      });

      if (user && user.activo) {
        req.user = {
          id: user.id,
          email: user.email,
          nombre: user.nombre,
          rol: user.rol as Role
        };
        req.ability = defineAbilitiesFor(req.user);
      }
    }
  } catch (error) {
    // Ignorar errores de autenticación en modo opcional
  }

  next();
}

/**
 * Middleware para verificar si el usuario es administrador
 */
export function adminOnly(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  if (req.user.rol !== 'ADMIN') {
    return res.status(403).json({ error: 'Solo administradores pueden realizar esta acción' });
  }

  next();
}
