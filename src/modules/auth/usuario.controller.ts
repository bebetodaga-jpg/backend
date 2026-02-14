import { Request, Response } from 'express';
import { usuarioService } from './usuario.service';

export const UsuarioController = {
  async getAll(req: Request, res: Response) {
    try {
      const usuarios = await usuarioService.getAll();
      res.json(usuarios);
    } catch (error) {
      const err = error as Error;
      res.status(500).json({ error: err.message });
    }
  },

  async getById(req: Request, res: Response) {
    try {
      const id = parseInt(req.params.id as string);
      const usuario = await usuarioService.getById(id);
      
      if (!usuario) {
        return res.status(404).json({ error: 'Usuario no encontrado' });
      }
      
      res.json(usuario);
    } catch (error) {
      const err = error as Error;
      res.status(500).json({ error: err.message });
    }
  },

  async create(req: Request, res: Response) {
    try {
      const { email, password, nombre, rol } = req.body;

      if (!email || !password || !nombre) {
        return res.status(400).json({ error: 'Email, contraseña y nombre son requeridos' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      }

      const usuario = await usuarioService.create({ email, password, nombre, rol });
      res.status(201).json(usuario);
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  async update(req: Request, res: Response) {
    try {
      const id = parseInt(req.params.id as string);
      const { email, nombre, rol, activo } = req.body;

      const usuario = await usuarioService.update(id, { email, nombre, rol, activo });
      res.json(usuario);
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  async resetPassword(req: Request, res: Response) {
    try {
      const id = parseInt(req.params.id as string);
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
      }

      const usuario = await usuarioService.resetPassword(id, newPassword);
      res.json({ message: 'Contraseña actualizada', usuario });
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  async delete(req: Request, res: Response) {
    try {
      const id = parseInt(req.params.id as string);
      await usuarioService.delete(id);
      res.json({ message: 'Usuario eliminado' });
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  },

  async toggleActivo(req: Request, res: Response) {
    try {
      const id = parseInt(req.params.id as string);
      const usuario = await usuarioService.toggleActivo(id);
      res.json(usuario);
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  }
};
