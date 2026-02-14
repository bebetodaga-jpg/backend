import { Request, Response } from 'express';
import { ProductoService } from './producto.service';

export const ProductoController = {
  // GET /api/productos
  async getAll(req: Request, res: Response) {
    try {
      const { search } = req.query;
      const productos = await ProductoService.findAll(search as string);
      res.json(productos);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener productos' });
    }
  },

  // GET /api/productos/:id
  async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const producto = await ProductoService.findById(Number(id));
      if (!producto) {
        return res.status(404).json({ error: 'Producto no encontrado' });
      }
      res.json(producto);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener producto' });
    }
  },

  // GET /api/productos/codigo/:codigo
  async getByCodigo(req: Request, res: Response) {
    try {
      const codigo = req.params.codigo as string;
      const producto = await ProductoService.findByCodigo(codigo);
      if (!producto) {
        return res.status(404).json({ error: 'Producto no encontrado' });
      }
      res.json(producto);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener producto' });
    }
  },

  // POST /api/productos
  async create(req: Request, res: Response) {
    try {
      const producto = await ProductoService.create(req.body);
      res.status(201).json(producto);
    } catch (error: any) {
      if (error.code === 'P2002') {
        return res.status(400).json({ error: 'El código del producto ya existe' });
      }
      res.status(500).json({ error: 'Error al crear producto' });
    }
  },

  // PUT /api/productos/:id
  async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const producto = await ProductoService.update(Number(id), req.body);
      res.json(producto);
    } catch (error: any) {
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Producto no encontrado' });
      }
      res.status(500).json({ error: 'Error al actualizar producto' });
    }
  },

  // DELETE /api/productos/:id
  async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await ProductoService.delete(Number(id));
      res.json({ message: 'Producto eliminado correctamente' });
    } catch (error: any) {
      if (error.code === 'P2025') {
        return res.status(404).json({ error: 'Producto no encontrado' });
      }
      res.status(500).json({ error: 'Error al eliminar producto' });
    }
  },

  // GET /api/productos/stock/bajo
  async getLowStock(req: Request, res: Response) {
    try {
      const productos = await ProductoService.findLowStock();
      res.json(productos);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener productos con stock bajo' });
    }
  },

  // POST /api/productos/:id/stock
  async updateStock(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { cantidad, tipo, motivo } = req.body;
      
      if (!cantidad || !tipo) {
        return res.status(400).json({ error: 'Cantidad y tipo son requeridos' });
      }
      
      if (!['entrada', 'salida'].includes(tipo)) {
        return res.status(400).json({ error: 'Tipo debe ser "entrada" o "salida"' });
      }

      const producto = await ProductoService.updateStock(Number(id), cantidad, tipo, motivo);
      res.json(producto);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Error al actualizar stock' });
    }
  },

  // GET /api/productos/categoria/:categoriaId
  async getByCategoria(req: Request, res: Response) {
    try {
      const { categoriaId } = req.params;
      const productos = await ProductoService.findByCategoria(Number(categoriaId));
      res.json(productos);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener productos por categoría' });
    }
  },

  // GET /api/productos/filtros - Búsqueda avanzada
  async getWithFilters(req: Request, res: Response) {
    try {
      const { search, categoriaId, proveedorId, precioMin, precioMax, stockBajo, orderBy, orderDir } = req.query;

      const filters = {
        search: search as string,
        categoriaId: categoriaId ? Number(categoriaId) : undefined,
        proveedorId: proveedorId ? Number(proveedorId) : undefined,
        precioMin: precioMin ? Number(precioMin) : undefined,
        precioMax: precioMax ? Number(precioMax) : undefined,
        stockBajo: stockBajo === 'true',
        orderBy: orderBy as 'nombre' | 'precio' | 'stock' | 'fecha',
        orderDir: orderDir as 'asc' | 'desc',
      };

      const productos = await ProductoService.findWithFilters(filters);
      res.json(productos);
    } catch (error) {
      res.status(500).json({ error: 'Error al filtrar productos' });
    }
  },

  // GET /api/productos/estadisticas
  async getEstadisticas(req: Request, res: Response) {
    try {
      const estadisticas = await ProductoService.getEstadisticas();
      res.json(estadisticas);
    } catch (error) {
      res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
  },

  // GET /api/productos/exportar
  async exportar(req: Request, res: Response) {
    try {
      const productos = await ProductoService.exportToJSON();
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename=productos.json');
      res.json(productos);
    } catch (error) {
      res.status(500).json({ error: 'Error al exportar productos' });
    }
  },

  // POST /api/productos/importar
  async importar(req: Request, res: Response) {
    try {
      const { productos } = req.body;
      
      if (!Array.isArray(productos)) {
        return res.status(400).json({ error: 'Se esperaba un array de productos' });
      }

      const resultado = await ProductoService.importFromJSON(productos);
      res.json(resultado);
    } catch (error) {
      res.status(500).json({ error: 'Error al importar productos' });
    }
  },
};
