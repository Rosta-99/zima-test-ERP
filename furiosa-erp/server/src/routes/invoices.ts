import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET / — list invoices with customer info
router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { status } = req.query;

    let sql = `
      SELECT i.*, c.company_name AS customer_name, c.email AS customer_email, c.ico AS customer_ico
      FROM invoices i
      LEFT JOIN contacts c ON i.customer_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status) {
      sql += ' AND i.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY i.created_at DESC';

    const invoices = db.prepare(sql).all(...params);
    res.json(invoices);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /:id — invoice detail with order and items
router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const invoice = db.prepare(`
      SELECT i.*, c.company_name AS customer_name, c.contact_person AS customer_contact,
             c.email AS customer_email, c.phone AS customer_phone,
             c.address AS customer_address, c.city AS customer_city, c.zip AS customer_zip,
             c.ico AS customer_ico, c.dic AS customer_dic
      FROM invoices i
      LEFT JOIN contacts c ON i.customer_id = c.id
      WHERE i.id = ?
    `).get(req.params.id) as any;

    if (!invoice) {
      return res.status(404).json({ error: 'Faktura nenalezena.' });
    }

    let order = null;
    let items: any[] = [];

    if (invoice.order_id) {
      order = db.prepare('SELECT * FROM orders WHERE id = ?').get(invoice.order_id);
      items = db.prepare(`
        SELECT oi.*, p.name AS product_name, p.sku AS product_sku
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
      `).all(invoice.order_id) as any[];
    }

    res.json({ ...invoice, order, items });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST / — generate invoice from order
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { order_id, due_days, notes, tax_rate } = req.body;

    if (!order_id) {
      return res.status(400).json({ error: 'ID objednávky je povinné.' });
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(order_id) as any;
    if (!order) {
      return res.status(404).json({ error: 'Objednávka nenalezena.' });
    }

    // Check if invoice already exists for this order
    const existingInvoice = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(order_id) as any;
    if (existingInvoice) {
      return res.status(409).json({ error: 'Faktura pro tuto objednávku již existuje.', invoice: existingInvoice });
    }

    // Auto-generate invoice number FAK-2026-XXXX
    const year = new Date().getFullYear();
    const lastInvoice = db.prepare(
      "SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1"
    ).get(`FAK-${year}-%`) as any;

    let seq = 1;
    if (lastInvoice) {
      const lastSeq = parseInt(lastInvoice.invoice_number.split('-')[2], 10);
      seq = lastSeq + 1;
    }
    const invoiceNumber = `FAK-${year}-${String(seq).padStart(4, '0')}`;

    // Calculate tax
    const rate = tax_rate ?? 21;
    const subtotal = order.total_amount;
    const taxAmount = Math.round(subtotal * (rate / 100) * 100) / 100;
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

    const issueDate = new Date().toISOString().split('T')[0];
    const dueDateObj = new Date();
    dueDateObj.setDate(dueDateObj.getDate() + (due_days ?? 14));
    const dueDate = dueDateObj.toISOString().split('T')[0];

    const result = db.prepare(`
      INSERT INTO invoices (invoice_number, order_id, customer_id, issue_date, due_date, status, subtotal, tax_rate, tax_amount, total_amount, notes)
      VALUES (?, ?, ?, ?, ?, 'vystavená', ?, ?, ?, ?, ?)
    `).run(invoiceNumber, order_id, order.customer_id, issueDate, dueDate, subtotal, rate, taxAmount, totalAmount, notes || null);

    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(invoice);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// PUT /:id/status — update invoice status
router.put('/:id/status', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status je povinný.' });
    }

    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id) as any;
    if (!invoice) {
      return res.status(404).json({ error: 'Faktura nenalezena.' });
    }

    db.prepare('UPDATE invoices SET status = ? WHERE id = ?').run(status, req.params.id);

    const updated = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
