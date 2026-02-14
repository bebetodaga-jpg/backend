import { Request, Response } from 'express';
import { ClienteService } from './cliente.service';

export const ClienteController = {
  // GET /api/clientes
  async getAll(req: Request, res: Response) {
    try {
      const { search } = req.query;
      const clientes = await ClienteService.findAll(search as string);
      res.json(clientes);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener clientes' });
    }
  },

  // GET /api/clientes/:id
  async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const cliente = await ClienteService.findById(Number(id));
      if (!cliente) {
        return res.status(404).json({ error: 'Cliente no encontrado' });
      }
      res.json(cliente);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener cliente' });
    }
  },

  // GET /api/clientes/documento/:documento
  async getByDocumento(req: Request, res: Response) {
    try {
      const documento = req.params.documento as string;
      const cliente = await ClienteService.findByDocumento(documento);
      if (!cliente) {
        return res.status(404).json({ error: 'Cliente no encontrado' });
      }
      res.json(cliente);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener cliente' });
    }
  },

  // POST /api/clientes
  async create(req: Request, res: Response) {
    try {
      const cliente = await ClienteService.create(req.body);
      res.status(201).json(cliente);
    } catch (error: any) {
      if (error.code === 'P2002') {
        return res.status(400).json({ error: 'El documento del cliente ya existe' });
      }
      res.status(500).json({ error: 'Error al crear cliente' });
    }
  },

  // PUT /api/clientes/:id
  async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const cliente = await ClienteService.update(Number(id), req.body);
      res.json(cliente);
    } catch (error: any) {
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Cliente no encontrado' });
      }
      res.status(500).json({ error: 'Error al actualizar cliente' });
    }
  },

  // DELETE /api/clientes/:id
  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await ClienteService.delete(Number(id));
      res.json({ message: 'Cliente eliminado correctamente' });
    } catch (error: any) {
      if (error.message.includes('facturas asociadas')) {
        return res.status(400).json({ error: error.message });
      }
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Cliente no encontrado' });
      }
      res.status(500).json({ error: 'Error al eliminar cliente' });
    }
  },

  // GET /api/clientes/:id/estadisticas
  async getEstadisticas(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const estadisticas = await ClienteService.getEstadisticas(Number(id));
      res.json(estadisticas);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
  },
};
