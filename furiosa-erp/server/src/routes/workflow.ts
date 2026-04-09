import { Router, Request, Response } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import { workflowEngine } from '../services/workflow';

const router = Router();

router.use(authenticateToken);

// GET /runs - workflow run history
router.get('/runs', (req: Request, res: Response) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
    const history = workflowEngine.getHistory(limit);
    res.json(history);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// GET /configs - all workflow configs
router.get('/configs', (req: Request, res: Response) => {
  try {
    const configs = workflowEngine.getConfigs();
    res.json(configs);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// PUT /configs/:id - update workflow config (admin only)
router.put('/configs/:id', requireRole('admin'), (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { enabled, cron_expression, config } = req.body;

    const updated = workflowEngine.updateConfig(id, { enabled, cron_expression, config });
    res.json(updated);
  } catch (err: any) {
    if (err.message === 'Konfigurace nenalezena.') {
      return res.status(404).json({ error: err.message });
    }
    if (err.message === 'Neplatný cron výraz.') {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

// POST /run/:type - manually trigger a workflow
router.post('/run/:type', async (req: Request, res: Response) => {
  try {
    const { type } = req.params;

    let result: any;

    switch (type) {
      case 'stock_analysis':
        result = await workflowEngine.runStockAnalysis();
        break;
      case 'auto_reorder':
        result = await workflowEngine.runAutoReorder();
        break;
      case 'daily_report':
        result = await workflowEngine.runDailyReport();
        break;
      default:
        return res.status(400).json({ error: `Neznámý typ workflow: ${type}. Povolené: stock_analysis, auto_reorder, daily_report.` });
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
