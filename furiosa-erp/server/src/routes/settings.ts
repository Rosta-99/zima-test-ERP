import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET / — return all settings as object
router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT key, value FROM settings').all() as any[];

    const settings: Record<string, string> = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }

    res.json(settings);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// PUT / — update settings (admin only)
router.put('/', requireRole('admin'), (req: Request, res: Response) => {
  try {
    const db = getDb();
    const pairs = req.body;

    if (!pairs || typeof pairs !== 'object' || Array.isArray(pairs)) {
      return res.status(400).json({ error: 'Tělo požadavku musí být objekt s klíč-hodnota páry.' });
    }

    const upsert = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);

    const updateAll = db.transaction(() => {
      for (const [key, value] of Object.entries(pairs)) {
        upsert.run(key, String(value));
      }
    });

    updateAll();

    // Return updated settings
    const rows = db.prepare('SELECT key, value FROM settings').all() as any[];
    const settings: Record<string, string> = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }

    res.json(settings);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
