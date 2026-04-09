import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET / — list orders with customer info
router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { status } = req.query;

    let sql = `
      SELECT o.*, c.company_name AS customer_name, c.email AS customer_email
      FROM orders o
      LEFT JOIN contacts c ON o.customer_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status) {
      sql += ' AND o.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY o.created_at DESC';

    const orders = db.prepare(sql).all(...params);
    res.json(orders);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /:id — order detail with items
router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const order = db.prepare(`
      SELECT o.*, c.company_name AS customer_name, c.email AS customer_email,
             c.phone AS customer_phone, c.address AS customer_address,
             c.city AS customer_city, c.zip AS customer_zip, c.ico AS customer_ico, c.dic AS customer_dic
      FROM orders o
      LEFT JOIN contacts c ON o.customer_id = c.id
      WHERE o.id = ?
    `).get(req.params.id) as any;

    if (!order) {
      return res.status(404).json({ error: 'Objednávka nenalezena.' });
    }

    const items = db.prepare(`
      SELECT oi.*, p.name AS product_name, p.sku AS product_sku
      FROM order_items oi
      LEFT JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `).all(req.params.id);

    res.json({ ...order, items });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST / — create order with items
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { customer_id, items, notes } = req.body;

    if (!customer_id || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Zákazník a položky jsou povinné.' });
    }

    // Auto-generate order_number
    const year = new Date().getFullYear();
    const lastOrder = db.prepare(
      "SELECT order_number FROM orders WHERE order_number LIKE ? ORDER BY id DESC LIMIT 1"
    ).get(`OBJ-${year}-%`) as any;

    let seq = 1;
    if (lastOrder) {
      const lastSeq = parseInt(lastOrder.order_number.split('-')[2], 10);
      seq = lastSeq + 1;
    }
    const orderNumber = `OBJ-${year}-${String(seq).padStart(4, '0')}`;

    const createOrder = db.transaction(() => {
      let totalAmount = 0;

      // Validate stock and calculate total
      for (const item of items) {
        const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(item.product_id) as any;
        if (!product) {
          throw new Error(`Produkt s ID ${item.product_id} neexistuje nebo není aktivní.`);
        }
        if (product.current_stock < item.quantity) {
          throw new Error(`Nedostatečné množství na skladě pro "${product.name}". Dostupné: ${product.current_stock}, požadované: ${item.quantity}.`);
        }
        totalAmount += product.price * item.quantity;
      }

      // Create order
      const orderResult = db.prepare(`
        INSERT INTO orders (order_number, customer_id, status, total_amount, notes)
        VALUES (?, ?, 'nová', ?, ?)
      `).run(orderNumber, customer_id, totalAmount, notes || null);

      const orderId = orderResult.lastInsertRowid;

      // Create items, reduce stock, create movements
      for (const item of items) {
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id) as any;
        const unitPrice = item.unit_price ?? product.price;
        const totalPrice = unitPrice * item.quantity;

        db.prepare(`
          INSERT INTO order_items (order_id, product_id, quantity, unit_price, total_price)
          VALUES (?, ?, ?, ?, ?)
        `).run(orderId, item.product_id, item.quantity, unitPrice, totalPrice);

        const newStock = product.current_stock - item.quantity;
        db.prepare('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run(newStock, item.product_id);

        db.prepare(`
          INSERT INTO stock_movements (product_id, type, quantity, previous_stock, new_stock, reference, user_id)
          VALUES (?, 'výdej', ?, ?, ?, ?, ?)
        `).run(item.product_id, -item.quantity, product.current_stock, newStock, orderNumber, req.user!.id);

        // Record in sales_history
        db.prepare(`
          INSERT INTO sales_history (product_id, quantity, sale_date, revenue)
          VALUES (?, ?, date('now'), ?)
        `).run(item.product_id, item.quantity, totalPrice);
      }

      return orderId;
    });

    const orderId = createOrder();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    res.status(201).json(order);
  } catch (err: any) {
    if (err.message?.startsWith('Produkt') || err.message?.startsWith('Nedostatečné')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// PUT /:id/status — update order status
router.put('/:id/status', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status je povinný.' });
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
    if (!order) {
      return res.status(404).json({ error: 'Objednávka nenalezena.' });
    }

    db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(status, req.params.id);

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// DELETE /:id — cancel order, restore stock
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;

    if (!order) {
      return res.status(404).json({ error: 'Objednávka nenalezena.' });
    }

    if (order.status === 'zrušená') {
      return res.status(400).json({ error: 'Objednávka je již zrušená.' });
    }

    const cancelOrder = db.transaction(() => {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id) as any[];

      for (const item of items) {
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id) as any;
        if (product) {
          const newStock = product.current_stock + item.quantity;
          db.prepare('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(newStock, item.product_id);

          db.prepare(`
            INSERT INTO stock_movements (product_id, type, quantity, previous_stock, new_stock, reference, notes, user_id)
            VALUES (?, 'příjem', ?, ?, ?, ?, 'Vráceno - zrušení objednávky', ?)
          `).run(item.product_id, item.quantity, product.current_stock, newStock, order.order_number, req.user!.id);
        }
      }

      db.prepare("UPDATE orders SET status = 'zrušená', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(req.params.id);
    });

    cancelOrder();
    res.json({ message: 'Objednávka zrušena a sklad obnoven.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
