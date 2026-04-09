import cron, { ScheduledTask } from 'node-cron';
import { aiService } from './ai';
import { getDb } from '../db/database';

class WorkflowEngine {
  private jobs: Map<number, ScheduledTask> = new Map();

  start(): void {
    const db = getDb();
    const configs = db.prepare('SELECT * FROM workflow_configs WHERE enabled = 1').all() as any[];

    for (const config of configs) {
      this.scheduleJob(config);
    }

    console.log(`WorkflowEngine: ${configs.length} workflow(s) naplánováno.`);
  }

  private scheduleJob(config: any): void {
    // Stop existing job for this config if any
    const existing = this.jobs.get(config.id);
    if (existing) {
      existing.stop();
    }

    if (!cron.validate(config.cron_expression)) {
      console.warn(`WorkflowEngine: Neplatný cron výraz pro config ${config.id}: ${config.cron_expression}`);
      return;
    }

    const parsedConfig = this.parseConfig(config.config);
    const workflowType = parsedConfig.type || config.name;

    const task = cron.schedule(config.cron_expression, async () => {
      try {
        const db = getDb();
        db.prepare("UPDATE workflow_configs SET last_run = CURRENT_TIMESTAMP WHERE id = ?").run(config.id);

        switch (workflowType) {
          case 'stock_analysis':
            await this.runStockAnalysis();
            break;
          case 'auto_reorder':
            await this.runAutoReorder();
            break;
          case 'daily_report':
            await this.runDailyReport();
            break;
          default:
            console.warn(`WorkflowEngine: Neznámý typ workflow: ${workflowType}`);
        }
      } catch (err: any) {
        console.error(`WorkflowEngine error (${workflowType}):`, err.message);
      }
    });

    this.jobs.set(config.id, task);
  }

  private parseConfig(configStr: string): any {
    try {
      return JSON.parse(configStr || '{}');
    } catch {
      return {};
    }
  }

  async runStockAnalysis(): Promise<any> {
    const db = getDb();

    const run = db.prepare(`
      INSERT INTO workflow_runs (workflow_type, status, started_at)
      VALUES ('stock_analysis', 'running', CURRENT_TIMESTAMP)
    `).run();
    const runId = run.lastInsertRowid;

    try {
      const result = aiService.checkAndNotify();

      db.prepare(`
        UPDATE workflow_runs
        SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
            result = ?, details = ?
        WHERE id = ?
      `).run(
        'success',
        JSON.stringify(result),
        runId
      );

      db.prepare(`
        INSERT INTO audit_log (action, entity_type, entity_id, details, ai_generated)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        'workflow_stock_analysis',
        'workflow_run',
        runId,
        JSON.stringify({
          notifications: result.notifications.length,
          auto_orders: result.auto_orders.length,
        }),
        1
      );

      return { runId, ...result };
    } catch (err: any) {
      db.prepare(`
        UPDATE workflow_runs
        SET status = 'failed', completed_at = CURRENT_TIMESTAMP,
            result = 'error', details = ?
        WHERE id = ?
      `).run(err.message, runId);

      throw err;
    }
  }

  async runAutoReorder(): Promise<any> {
    const db = getDb();

    const run = db.prepare(`
      INSERT INTO workflow_runs (workflow_type, status, started_at)
      VALUES ('auto_reorder', 'running', CURRENT_TIMESTAMP)
    `).run();
    const runId = run.lastInsertRowid;

    try {
      const predictions = aiService.getPredictions();
      const criticalItems = predictions.filter(p => p.status === 'critical' && p.supplier_id);

      const modeSetting = db.prepare("SELECT value FROM settings WHERE key = 'ordering_mode'").get() as any;
      const orderingMode = modeSetting ? modeSetting.value : 'manual';

      const reorders: any[] = [];

      if (orderingMode === 'full-auto') {
        for (const item of criticalItems) {
          db.prepare(`
            INSERT INTO audit_log (action, entity_type, entity_id, details, ai_generated)
            VALUES (?, ?, ?, ?, ?)
          `).run(
            'simulated_auto_reorder',
            'product',
            item.product_id,
            JSON.stringify({
              product: item.product_name,
              sku: item.sku,
              quantity: item.recommended_order_quantity,
              supplier: item.supplier_name,
              supplier_id: item.supplier_id,
              days_until_stockout: item.days_until_stockout,
              workflow_run_id: runId,
            }),
            1
          );

          reorders.push({
            product_id: item.product_id,
            product_name: item.product_name,
            quantity: item.recommended_order_quantity,
            supplier: item.supplier_name,
          });
        }
      }

      const details = {
        ordering_mode: orderingMode,
        critical_count: criticalItems.length,
        reorders_created: reorders.length,
        reorders,
      };

      db.prepare(`
        UPDATE workflow_runs
        SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
            result = 'success', details = ?
        WHERE id = ?
      `).run(JSON.stringify(details), runId);

      return { runId, ...details };
    } catch (err: any) {
      db.prepare(`
        UPDATE workflow_runs
        SET status = 'failed', completed_at = CURRENT_TIMESTAMP,
            result = 'error', details = ?
        WHERE id = ?
      `).run(err.message, runId);

      throw err;
    }
  }

  async runDailyReport(): Promise<any> {
    const db = getDb();

    const run = db.prepare(`
      INSERT INTO workflow_runs (workflow_type, status, started_at)
      VALUES ('daily_report', 'running', CURRENT_TIMESTAMP)
    `).run();
    const runId = run.lastInsertRowid;

    try {
      const today = new Date().toISOString().split('T')[0];

      // Stock summary
      const stockSummary = db.prepare(`
        SELECT COUNT(*) AS total_products,
               SUM(CASE WHEN current_stock <= min_stock THEN 1 ELSE 0 END) AS low_stock_count,
               SUM(CASE WHEN current_stock = 0 THEN 1 ELSE 0 END) AS out_of_stock_count,
               SUM(current_stock * cost_price) AS total_inventory_value
        FROM products WHERE active = 1
      `).get() as any;

      // Today's orders
      const ordersSummary = db.prepare(`
        SELECT COUNT(*) AS order_count,
               COALESCE(SUM(total_amount), 0) AS total_revenue
        FROM orders
        WHERE date(created_at) = ?
      `).get(today) as any;

      // Recent sales
      const salesSummary = db.prepare(`
        SELECT COALESCE(SUM(quantity), 0) AS total_units,
               COALESCE(SUM(revenue), 0) AS total_revenue
        FROM sales_history
        WHERE sale_date = ?
      `).get(today) as any;

      // Predictions summary
      const predictions = aiService.getPredictions();
      const critical = predictions.filter(p => p.status === 'critical').length;
      const warning = predictions.filter(p => p.status === 'warning').length;

      const report = {
        date: today,
        stock: {
          total_products: stockSummary.total_products,
          low_stock: stockSummary.low_stock_count,
          out_of_stock: stockSummary.out_of_stock_count,
          inventory_value: Math.round(stockSummary.total_inventory_value || 0),
        },
        orders: {
          count: ordersSummary.order_count,
          revenue: ordersSummary.total_revenue,
        },
        sales: {
          units_sold: salesSummary.total_units,
          revenue: salesSummary.total_revenue,
        },
        predictions: {
          critical,
          warning,
          ok: predictions.length - critical - warning,
        },
      };

      db.prepare(`
        UPDATE workflow_runs
        SET status = 'completed', completed_at = CURRENT_TIMESTAMP,
            result = 'success', details = ?
        WHERE id = ?
      `).run(JSON.stringify(report), runId);

      db.prepare(`
        INSERT INTO audit_log (action, entity_type, entity_id, details, ai_generated)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        'workflow_daily_report',
        'workflow_run',
        runId,
        JSON.stringify({ date: today }),
        1
      );

      return { runId, ...report };
    } catch (err: any) {
      db.prepare(`
        UPDATE workflow_runs
        SET status = 'failed', completed_at = CURRENT_TIMESTAMP,
            result = 'error', details = ?
        WHERE id = ?
      `).run(err.message, runId);

      throw err;
    }
  }

  getHistory(limit: number = 50): any[] {
    const db = getDb();
    return db.prepare(`
      SELECT * FROM workflow_runs
      ORDER BY started_at DESC
      LIMIT ?
    `).all(limit) as any[];
  }

  getConfigs(): any[] {
    const db = getDb();
    return db.prepare('SELECT * FROM workflow_configs ORDER BY id').all() as any[];
  }

  updateConfig(id: number, updates: { enabled?: number; cron_expression?: string; config?: string }): any {
    const db = getDb();
    const current = db.prepare('SELECT * FROM workflow_configs WHERE id = ?').get(id) as any;

    if (!current) {
      throw new Error('Konfigurace nenalezena.');
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (updates.enabled !== undefined) {
      fields.push('enabled = ?');
      values.push(updates.enabled);
    }
    if (updates.cron_expression !== undefined) {
      if (!cron.validate(updates.cron_expression)) {
        throw new Error('Neplatný cron výraz.');
      }
      fields.push('cron_expression = ?');
      values.push(updates.cron_expression);
    }
    if (updates.config !== undefined) {
      fields.push('config = ?');
      values.push(updates.config);
    }

    if (fields.length === 0) {
      return current;
    }

    values.push(id);
    db.prepare(`UPDATE workflow_configs SET ${fields.join(', ')} WHERE id = ?`).run(...values);

    const updated = db.prepare('SELECT * FROM workflow_configs WHERE id = ?').get(id) as any;

    // Reschedule
    const existingJob = this.jobs.get(id);
    if (existingJob) {
      existingJob.stop();
      this.jobs.delete(id);
    }

    if (updated.enabled) {
      this.scheduleJob(updated);
    }

    return updated;
  }

  stop(): void {
    for (const [id, task] of this.jobs) {
      task.stop();
    }
    this.jobs.clear();
    console.log('WorkflowEngine: Všechny workflow zastaveny.');
  }
}

export const workflowEngine = new WorkflowEngine();
