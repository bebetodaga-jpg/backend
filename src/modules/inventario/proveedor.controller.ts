import { Request, Response } from 'express';
import { ProveedorService } from './proveedor.service';

export const ProveedorController = {
  // GET /api/proveedores
  async getAll(req: Request, res: Response) {
    try {
      const { search } = req.query;
      const proveedores = await ProveedorService.findAll(search as string);
      res.json(proveedores);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener proveedores' });
    }
  },

  // GET /api/proveedores/:id
  async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const proveedor = await ProveedorService.findById(Number(id));
      if (!proveedor) {
        return res.status(404).json({ error: 'Proveedor no encontrado' });
      }
      res.json(proveedor);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener proveedor' });
    }
  },

  // POST /api/proveedores
  async create(req: Request, res: Response) {
    try {
      const proveedor = await ProveedorService.create(req.body);
      res.status(201).json(proveedor);
    } catch (error) {
      res.status(500).json({ error: 'Error al crear proveedor' });
    }
  },

  // PUT /api/proveedores/:id
  async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const proveedor = await ProveedorService.update(Number(id), req.body);
      res.json(proveedor);
    } catch (error: any) {
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Proveedor no encontrado' });
      }
      res.status(500).json({ error: 'Error al actualizar proveedor' });
    }
  },

  // DELETE /api/proveedores/:id
  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await ProveedorService.delete(Number(id));
      res.json({ message: 'Proveedor eliminado correctamente' });
    } catch (error: any) {
      if (error.message.includes('productos asociados')) {
        return res.status(400).json({ error: error.message });
      }
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Proveedor no encontrado' });
      }
      res.status(500).json({ error: 'Error al eliminar proveedor' });
    }
  },
};
