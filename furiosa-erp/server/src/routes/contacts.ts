import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET / — list contacts, filter by type
router.get('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { type, search } = req.query;

    let sql = 'SELECT * FROM contacts WHERE 1=1';
    const params: any[] = [];

    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }
    if (search) {
      sql += ' AND (company_name LIKE ? OR contact_person LIKE ? OR email LIKE ? OR ico LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    sql += ' ORDER BY company_name ASC';

    const contacts = db.prepare(sql).all(...params);
    res.json(contacts);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /:id — single contact
router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id) as any;

    if (!contact) {
      return res.status(404).json({ error: 'Kontakt nenalezen.' });
    }

    res.json(contact);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST / — create contact
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const {
      type, company_name, contact_person, email, phone,
      address, city, zip, ico, dic, delivery_days, notes
    } = req.body;

    if (!company_name) {
      return res.status(400).json({ error: 'Název firmy je povinný.' });
    }

    const result = db.prepare(`
      INSERT INTO contacts (type, company_name, contact_person, email, phone, address, city, zip, ico, dic, delivery_days, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      type || 'zákazník', company_name, contact_person || null, email || null, phone || null,
      address || null, city || null, zip || null, ico || null, dic || null,
      delivery_days ?? 7, notes || null
    );

    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(contact);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// PUT /:id — update contact
router.put('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id) as any;

    if (!existing) {
      return res.status(404).json({ error: 'Kontakt nenalezen.' });
    }

    const {
      type, company_name, contact_person, email, phone,
      address, city, zip, ico, dic, delivery_days, notes
    } = req.body;

    db.prepare(`
      UPDATE contacts SET
        type = ?, company_name = ?, contact_person = ?, email = ?, phone = ?,
        address = ?, city = ?, zip = ?, ico = ?, dic = ?, delivery_days = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      type ?? existing.type, company_name ?? existing.company_name,
      contact_person ?? existing.contact_person, email ?? existing.email, phone ?? existing.phone,
      address ?? existing.address, city ?? existing.city, zip ?? existing.zip,
      ico ?? existing.ico, dic ?? existing.dic, delivery_days ?? existing.delivery_days,
      notes ?? existing.notes, req.params.id
    );

    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id);
    res.json(contact);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// DELETE /:id — delete contact
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM contacts WHERE id = ?').get(req.params.id) as any;

    if (!existing) {
      return res.status(404).json({ error: 'Kontakt nenalezen.' });
    }

    db.prepare('DELETE FROM contacts WHERE id = ?').run(req.params.id);
    res.json({ message: 'Kontakt smazán.' });
  } catch (err: any) {
    if (err.message?.includes('FOREIGN KEY')) {
      return res.status(409).json({ error: 'Kontakt nelze smazat, je použit v jiných záznamech.' });
    }
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
