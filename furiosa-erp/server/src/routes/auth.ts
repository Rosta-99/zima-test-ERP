import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'furiosa-erp-secret-key';

// POST /login
router.post('/login', (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Uživatelské jméno a heslo jsou povinné.' });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;

    if (!user) {
      return res.status(401).json({ error: 'Neplatné přihlašovací údaje.' });
    }

    const validPassword = bcrypt.compareSync(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Neplatné přihlašovací údaje.' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    const { password_hash, ...userData } = user;

    res.json({ token, user: userData });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /me
router.get('/me', authenticateToken, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id, username, email, role, full_name, created_at FROM users WHERE id = ?').get(req.user!.id) as any;

    if (!user) {
      return res.status(404).json({ error: 'Uživatel nenalezen.' });
    }

    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
