import { Router, Request, Response } from 'express';
import { getDb } from '../db/database';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET /kpis — all dashboard KPIs
router.get('/kpis', (req: Request, res: Response) => {
  try {
    const db = getDb();

    // Revenue last 30 days
    const revenueNow = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) AS total
      FROM orders
      WHERE status != 'zrušená' AND created_at >= date('now', '-30 days')
    `).get() as any;

    // Revenue previous 30 days
    const revenuePrev = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) AS total
      FROM orders
      WHERE status != 'zrušená' AND created_at >= date('now', '-60 days') AND created_at < date('now', '-30 days')
    `).get() as any;

    const revenueChange = revenuePrev.total > 0
      ? Math.round(((revenueNow.total - revenuePrev.total) / revenuePrev.total) * 100 * 10) / 10
      : 0;

    // Orders last 30 days
    const ordersNow = db.prepare(`
      SELECT COUNT(*) AS total
      FROM orders
      WHERE status != 'zrušená' AND created_at >= date('now', '-30 days')
    `).get() as any;

    const ordersPrev = db.prepare(`
      SELECT COUNT(*) AS total
      FROM orders
      WHERE status != 'zrušená' AND created_at >= date('now', '-60 days') AND created_at < date('now', '-30 days')
    `).get() as any;

    const ordersChange = ordersPrev.total > 0
      ? Math.round(((ordersNow.total - ordersPrev.total) / ordersPrev.total) * 100 * 10) / 10
      : 0;

    // Stock counts
    const lowStock = db.prepare(`
      SELECT COUNT(*) AS count FROM products
      WHERE active = 1 AND current_stock <= reorder_point
    `).get() as any;

    const criticalStock = db.prepare(`
      SELECT COUNT(*) AS count FROM products
      WHERE active = 1 AND current_stock <= min_stock
    `).get() as any;

    // Average margin
    const marginNow = db.prepare(`
      SELECT COALESCE(AVG(CASE WHEN price > 0 THEN (price - cost_price) / price * 100 ELSE 0 END), 0) AS avg_margin
      FROM products WHERE active = 1
    `).get() as any;

    // Margin change — compare with products that had sales in previous period vs current
    // Simplified: use same product set, margin doesn't change per period unless prices change
    const marginChange = 0;

    // Top 5 products by revenue
    const topProducts = db.prepare(`
      SELECT p.id, p.name, p.sku, SUM(sh.revenue) AS total_revenue, SUM(sh.quantity) AS total_quantity
      FROM sales_history sh
      JOIN products p ON sh.product_id = p.id
      WHERE sh.sale_date >= date('now', '-30 days')
      GROUP BY sh.product_id
      ORDER BY total_revenue DESC
      LIMIT 5
    `).all();

    // Recent 10 orders
    const recentOrders = db.prepare(`
      SELECT o.*, c.company_name AS customer_name
      FROM orders o
      LEFT JOIN contacts c ON o.customer_id = c.id
      ORDER BY o.created_at DESC
      LIMIT 10
    `).all();

    // Stock alerts
    const stockAlerts = db.prepare(`
      SELECT p.id, p.name, p.sku, p.current_stock, p.min_stock, p.reorder_point, p.reorder_quantity,
             c.company_name AS supplier_name, c.delivery_days AS supplier_delivery_days
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE p.active = 1 AND p.current_stock <= p.reorder_point
      ORDER BY (p.current_stock - p.min_stock) ASC
    `).all();

    // Revenue chart — daily for last 30 days
    const revenueChart = db.prepare(`
      SELECT sh.sale_date AS date, SUM(sh.revenue) AS revenue
      FROM sales_history sh
      WHERE sh.sale_date >= date('now', '-30 days')
      GROUP BY sh.sale_date
      ORDER BY sh.sale_date ASC
    `).all();

    res.json({
      total_revenue: revenueNow.total,
      revenue_change: revenueChange,
      total_orders: ordersNow.total,
      orders_change: ordersChange,
      low_stock_count: lowStock.count,
      critical_stock_count: criticalStock.count,
      avg_margin: Math.round(marginNow.avg_margin * 10) / 10,
      margin_change: marginChange,
      top_products: topProducts,
      recent_orders: recentOrders,
      stock_alerts: stockAlerts,
      revenue_chart: revenueChart,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Chyba serveru.', details: err.message });
  }
});

export default router;
