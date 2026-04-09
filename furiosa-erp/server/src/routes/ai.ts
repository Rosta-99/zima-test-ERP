import { Router, Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { aiService } from '../services/ai';
import { getDb } from '../db/database';

const router = Router();

router.use(authenticateToken);

// POST /chat
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Zpráva je povinná.' });
    }

    const response = await aiService.chat(message);
    res.json({ response });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /predictions
router.get('/predictions', (req: Request, res: Response) => {
  try {
    const predictions = aiService.getPredictions();
    res.json(predictions);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST /analyze
router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const analysis = await aiService.analyzeStock();
    res.json(analysis);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /notifications
router.get('/notifications', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const notifications = db.prepare(`
      SELECT n.*, p.name AS product_name, p.sku AS product_sku
      FROM ai_notifications n
      LEFT JOIN products p ON n.product_id = p.id
      ORDER BY n.created_at DESC
    `).all();

    res.json(notifications);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST /notifications/:id/resolve
router.post('/notifications/:id/resolve', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'confirmed' or 'dismissed'

    if (!status || !['confirmed', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Status musí být "confirmed" nebo "dismissed".' });
    }

    const db = getDb();
    const notification = db.prepare('SELECT * FROM ai_notifications WHERE id = ?').get(id) as any;

    if (!notification) {
      return res.status(404).json({ error: 'Notifikace nenalezena.' });
    }

    db.prepare(`
      UPDATE ai_notifications SET status = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(status, id);

    if (status === 'confirmed' && notification.action_type === 'reorder') {
      db.prepare(`
        INSERT INTO audit_log (action, entity_type, entity_id, user_id, details, ai_generated)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        'reorder_confirmed',
        'product',
        notification.product_id,
        req.user!.id,
        JSON.stringify({
          notification_id: notification.id,
          product_id: notification.product_id,
          confirmed_by: req.user!.username,
        }),
        1
      );
    }

    res.json({ success: true, status });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST /reorder
router.post('/reorder', async (req: Request, res: Response) => {
  try {
    const { product_id, supplier_id, quantity } = req.body;

    if (!product_id || !supplier_id || !quantity) {
      return res.status(400).json({ error: 'product_id, supplier_id a quantity jsou povinné.' });
    }

    const email = await aiService.generateReorderEmail(product_id, supplier_id, quantity);

    const db = getDb();
    db.prepare(`
      INSERT INTO audit_log (action, entity_type, entity_id, user_id, details, ai_generated)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'reorder_email_generated',
      'product',
      product_id,
      req.user!.id,
      JSON.stringify({
        product_id,
        supplier_id,
        quantity,
        generated_by: req.user!.username,
      }),
      1
    );

    res.json({ email });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /audit
router.get('/audit', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const logs = db.prepare(`
      SELECT al.*, u.username
      FROM audit_log al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE al.ai_generated = 1
      ORDER BY al.created_at DESC
    `).all();

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
