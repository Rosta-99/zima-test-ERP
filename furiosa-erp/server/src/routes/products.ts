import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET / — list products with optional filters
router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { category, search, active } = req.query;

    let sql = `
      SELECT p.*, c.company_name AS supplier_name
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (category) {
      sql += ' AND p.category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.description LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    if (active !== undefined) {
      sql += ' AND p.active = ?';
      params.push(Number(active));
    }

    sql += ' ORDER BY p.name ASC';

    const products = db.prepare(sql).all(...params);
    res.json(products);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /:id — single product
router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const product = db.prepare(`
      SELECT p.*, c.company_name AS supplier_name, c.contact_person AS supplier_contact,
             c.email AS supplier_email, c.phone AS supplier_phone, c.delivery_days AS supplier_delivery_days
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE p.id = ?
    `).get(req.params.id) as any;

    if (!product) {
      return res.status(404).json({ error: 'Produkt nenalezen.' });
    }

    res.json(product);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST / — create product (admin only)
router.post('/', requireRole('admin'), (req: Request, res: Response) => {
  try {
    const db = getDb();
    const {
      name, sku, description, category, price, cost_price,
      image_url, variant, min_stock, reorder_point, reorder_quantity,
      current_stock, supplier_id
    } = req.body;

    if (!name || !sku || !category || price == null || cost_price == null) {
      return res.status(400).json({ error: 'Název, SKU, kategorie, cena a nákupní cena jsou povinné.' });
    }

    const result = db.prepare(`
      INSERT INTO products (name, sku, description, category, price, cost_price, image_url, variant,
        min_stock, reorder_point, reorder_quantity, current_stock, supplier_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name, sku, description || null, category, price, cost_price,
      image_url || '', variant || null,
      min_stock ?? 5, reorder_point ?? 10, reorder_quantity ?? 50,
      current_stock ?? 0, supplier_id || null
    );

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(product);
  } catch (err: any) {
    if (err.message?.includes('UNIQUE constraint')) {
      return res.status(409).json({ error: 'Produkt s tímto SKU již existuje.' });
    }
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// PUT /:id — update product (admin only)
router.put('/:id', requireRole('admin'), (req: Request, res: Response) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;

    if (!existing) {
      return res.status(404).json({ error: 'Produkt nenalezen.' });
    }

    const {
      name, sku, description, category, price, cost_price,
      image_url, variant, min_stock, reorder_point, reorder_quantity,
      current_stock, supplier_id, active
    } = req.body;

    db.prepare(`
      UPDATE products SET
        name = ?, sku = ?, description = ?, category = ?, price = ?, cost_price = ?,
        image_url = ?, variant = ?, min_stock = ?, reorder_point = ?, reorder_quantity = ?,
        current_stock = ?, supplier_id = ?, active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      name ?? existing.name, sku ?? existing.sku, description ?? existing.description,
      category ?? existing.category, price ?? existing.price, cost_price ?? existing.cost_price,
      image_url ?? existing.image_url, variant ?? existing.variant,
      min_stock ?? existing.min_stock, reorder_point ?? existing.reorder_point,
      reorder_quantity ?? existing.reorder_quantity, current_stock ?? existing.current_stock,
      supplier_id ?? existing.supplier_id, active ?? existing.active,
      req.params.id
    );

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    res.json(product);
  } catch (err: any) {
    if (err.message?.includes('UNIQUE constraint')) {
      return res.status(409).json({ error: 'Produkt s tímto SKU již existuje.' });
    }
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// DELETE /:id — soft delete
router.delete('/:id', requireRole('admin'), (req: Request, res: Response) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;

    if (!existing) {
      return res.status(404).json({ error: 'Produkt nenalezen.' });
    }

    db.prepare('UPDATE products SET active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.id);
    res.json({ message: 'Produkt deaktivován.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
