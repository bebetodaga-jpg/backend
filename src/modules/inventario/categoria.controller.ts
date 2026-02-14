import { Request, Response } from 'express';
import { CategoriaService } from './categoria.service';

export const CategoriaController = {
  // GET /api/categorias
  async getAll(req: Request, res: Response) {
    try {
      const categorias = await CategoriaService.findAll();
      res.json(categorias);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener categorías' });
    }
  },

  // GET /api/categorias/:id
  async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const categoria = await CategoriaService.findById(Number(id));
      if (!categoria) {
        return res.status(404).json({ error: 'Categoría no encontrada' });
      }
      res.json(categoria);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener categoría' });
    }
  },

  // POST /api/categorias
  async create(req: Request, res: Response) {
    try {
      const { nombre, descripcion } = req.body;
      
      if (!nombre) {
        return res.status(400).json({ error: 'El nombre es requerido' });
      }

      const categoria = await CategoriaService.create({ nombre, descripcion });
      res.status(201).json(categoria);
    } catch (error: any) {
      if (error.code === 'P2002') {
        return res.status(400).json({ error: 'Ya existe una categoría con ese nombre' });
      }
      res.status(500).json({ error: 'Error al crear categoría' });
    }
  },

  // PUT /api/categorias/:id
  async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const categoria = await CategoriaService.update(Number(id), req.body);
      res.json(categoria);
    } catch (error: any) {
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Categoría no encontrada' });
      }
      res.status(500).json({ error: 'Error al actualizar categoría' });
    }
  },

  // DELETE /api/categorias/:id
  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await CategoriaService.delete(Number(id));
      res.json({ message: 'Categoría eliminada correctamente' });
    } catch (error: any) {
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Categoría no encontrada' });
      }
      res.status(400).json({ error: error.message || 'Error al eliminar categoría' });
    }
  },
};
