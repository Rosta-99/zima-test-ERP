import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET /stock — all products with stock status
router.get('/stock', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const products = db.prepare(`
      SELECT p.*, c.company_name AS supplier_name, c.delivery_days AS supplier_delivery_days
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE p.active = 1
      ORDER BY p.name ASC
    `).all() as any[];

    const result = products.map(p => ({
      ...p,
      stock_status: p.current_stock <= p.min_stock
        ? 'critical'
        : p.current_stock <= p.reorder_point
          ? 'low'
          : 'ok'
    }));

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /movements — stock movement history
router.get('/movements', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { product_id, limit: queryLimit } = req.query;

    let sql = `
      SELECT sm.*, p.name AS product_name, p.sku AS product_sku, u.full_name AS user_name
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      LEFT JOIN users u ON sm.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (product_id) {
      sql += ' AND sm.product_id = ?';
      params.push(Number(product_id));
    }

    sql += ' ORDER BY sm.created_at DESC';

    const rowLimit = queryLimit ? Number(queryLimit) : 100;
    sql += ' LIMIT ?';
    params.push(rowLimit);

    const movements = db.prepare(sql).all(...params);
    res.json(movements);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST /movements — create stock movement
router.post('/movements', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { product_id, type, quantity, reference, notes } = req.body;

    const validTypes = ['příjem', 'výdej', 'inventura', 'korekce'];
    if (!product_id || !type || quantity == null) {
      return res.status(400).json({ error: 'Produkt, typ a množství jsou povinné.' });
    }
    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: `Neplatný typ pohybu. Povolené: ${validTypes.join(', ')}` });
    }

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id) as any;
    if (!product) {
      return res.status(404).json({ error: 'Produkt nenalezen.' });
    }

    const previousStock = product.current_stock;
    let newStock: number;

    if (type === 'inventura') {
      // For inventory count, quantity is the absolute new stock value
      newStock = quantity;
    } else if (type === 'výdej') {
      newStock = previousStock - Math.abs(quantity);
    } else {
      // příjem, korekce
      newStock = previousStock + quantity;
    }

    if (newStock < 0) {
      return res.status(400).json({ error: 'Výsledný stav skladu by byl záporný.' });
    }

    const actualQuantity = type === 'výdej' ? -Math.abs(quantity) : (type === 'inventura' ? newStock - previousStock : quantity);

    const createMovement = db.transaction(() => {
      db.prepare('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(newStock, product_id);

      const result = db.prepare(`
        INSERT INTO stock_movements (product_id, type, quantity, previous_stock, new_stock, reference, notes, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(product_id, type, actualQuantity, previousStock, newStock, reference || null, notes || null, req.user!.id);

      return result.lastInsertRowid;
    });

    const movementId = createMovement();
    const movement = db.prepare('SELECT * FROM stock_movements WHERE id = ?').get(movementId);
    res.status(201).json(movement);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /alerts — products needing reorder
router.get('/alerts', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const alerts = db.prepare(`
      SELECT p.*, c.company_name AS supplier_name, c.delivery_days AS supplier_delivery_days
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE p.active = 1 AND p.current_stock <= p.reorder_point
      ORDER BY (p.current_stock - p.min_stock) ASC
    `).all() as any[];

    const result = alerts.map(p => ({
      ...p,
      stock_status: p.current_stock <= p.min_stock ? 'critical' : 'low'
    }));

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
