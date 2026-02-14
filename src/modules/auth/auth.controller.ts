import { Request, Response } from 'express';
import { authService } from './auth.service';

export const AuthController = {
  /**
   * POST /api/auth/login
   */
  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email y contraseña son requeridos' });
      }

      const result = await authService.login({ email, password });
      res.json(result);
    } catch (error) {
      const err = error as Error;
      res.status(401).json({ error: err.message });
    }
  },

  /**
   * POST /api/auth/register
   */
  async register(req: Request, res: Response) {
    try {
      const { email, password, nombre, rol } = req.body;

      if (!email || !password || !nombre) {
        return res.status(400).json({ error: 'Email, contraseña y nombre son requeridos' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      }

      const result = await authService.register({ email, password, nombre, rol });
      res.status(201).json(result);
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  /**
   * GET /api/auth/me
   */
  async getProfile(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'No autenticado' });
      }

      const result = await authService.getProfile(userId);
      res.json(result);
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  /**
   * POST /api/auth/change-password
   */
  async changePassword(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      const { currentPassword, newPassword } = req.body;

      if (!userId) {
        return res.status(401).json({ error: 'No autenticado' });
      }

      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Contraseña actual y nueva son requeridas' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
      }

      await authService.changePassword(userId, currentPassword, newPassword);
      res.json({ message: 'Contraseña actualizada correctamente' });
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  /**
   * POST /api/auth/verify
   */
  async verifyToken(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;

      if (!userId) {
        return res.status(401).json({ valid: false });
      }

      const result = await authService.getProfile(userId);
      res.json({ valid: true, ...result });
    } catch (error) {
      res.status(401).json({ valid: false });
    }
  }
};
