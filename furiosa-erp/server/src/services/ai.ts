import Anthropic from '@anthropic-ai/sdk';
import { getDb } from '../db/database';

class AiService {
  private getClient(): Anthropic | null {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return null;
    return new Anthropic({ apiKey });
  }

  getStockContext(): string {
    const db = getDb();

    const products = db.prepare(`
      SELECT p.id, p.name, p.sku, p.category, p.current_stock, p.min_stock,
             p.reorder_point, p.reorder_quantity, p.price, p.cost_price,
             c.company_name AS supplier_name, c.delivery_days
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE p.active = 1
    `).all() as any[];

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateStr = thirtyDaysAgo.toISOString().split('T')[0];

    const sales = db.prepare(`
      SELECT product_id, SUM(quantity) AS total_sold, SUM(revenue) AS total_revenue,
             COUNT(*) AS sale_count
      FROM sales_history
      WHERE sale_date >= ?
      GROUP BY product_id
    `).all(dateStr) as any[];

    const salesMap = new Map<number, any>();
    for (const s of sales) {
      salesMap.set(s.product_id, s);
    }

    const lines: string[] = ['=== Přehled skladu Furiosa Fashion ===\n'];

    for (const p of products) {
      const s = salesMap.get(p.id);
      const totalSold = s ? s.total_sold : 0;
      const avgDaily = totalSold / 30;
      const daysLeft = avgDaily > 0 ? Math.round(p.current_stock / avgDaily) : Infinity;

      lines.push(
        `Produkt: ${p.name} (${p.sku})`,
        `  Kategorie: ${p.category}`,
        `  Sklad: ${p.current_stock} ks (min: ${p.min_stock}, reorder bod: ${p.reorder_point})`,
        `  Dodavatel: ${p.supplier_name || 'N/A'} (dodací lhůta: ${p.delivery_days ?? '?'} dní)`,
        `  Prodej za 30 dní: ${totalSold} ks (průměr ${avgDaily.toFixed(1)}/den)`,
        `  Odhadovaný počet dní do vyprodání: ${daysLeft === Infinity ? 'N/A (žádný prodej)' : daysLeft + ' dní'}`,
        ''
      );
    }

    return lines.join('\n');
  }

  getPredictions(): any[] {
    const db = getDb();

    const products = db.prepare(`
      SELECT p.id, p.name, p.sku, p.category, p.current_stock, p.min_stock,
             p.reorder_point, p.reorder_quantity, p.price, p.cost_price,
             p.supplier_id,
             c.company_name AS supplier_name, c.delivery_days
      FROM products p
      LEFT JOIN contacts c ON p.supplier_id = c.id
      WHERE p.active = 1
    `).all() as any[];

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateStr = thirtyDaysAgo.toISOString().split('T')[0];

    const sales = db.prepare(`
      SELECT product_id, SUM(quantity) AS total_sold, COUNT(DISTINCT sale_date) AS days_with_sales
      FROM sales_history
      WHERE sale_date >= ?
      GROUP BY product_id
    `).all(dateStr) as any[];

    const salesMap = new Map<number, any>();
    for (const s of sales) {
      salesMap.set(s.product_id, s);
    }

    const predictions: any[] = [];

    for (const p of products) {
      const s = salesMap.get(p.id);
      const totalSold = s ? s.total_sold : 0;
      const daysWithSales = s ? s.days_with_sales : 0;
      const avgDailySales = totalSold / 30;

      const daysUntilStockout = avgDailySales > 0
        ? p.current_stock / avgDailySales
        : Infinity;

      const now = new Date();
      const predictedStockoutDate = avgDailySales > 0
        ? new Date(now.getTime() + daysUntilStockout * 86400000).toISOString().split('T')[0]
        : null;

      const deliveryDays = p.delivery_days ?? 7;
      const reorderDeadline = predictedStockoutDate && avgDailySales > 0
        ? new Date(new Date(predictedStockoutDate).getTime() - deliveryDays * 86400000).toISOString().split('T')[0]
        : null;

      const calculatedQty = Math.ceil(avgDailySales * (deliveryDays + 14)) - p.current_stock;
      const recommendedOrderQuantity = Math.max(calculatedQty, p.reorder_quantity || 0);

      // Confidence based on data quality
      let confidence = 0.5;
      if (daysWithSales >= 20) confidence = 0.95;
      else if (daysWithSales >= 10) confidence = 0.8;
      else if (daysWithSales >= 5) confidence = 0.65;

      const status = daysUntilStockout <= deliveryDays
        ? 'critical'
        : daysUntilStockout <= deliveryDays * 2
          ? 'warning'
          : 'ok';

      predictions.push({
        product_id: p.id,
        product_name: p.name,
        sku: p.sku,
        category: p.category,
        current_stock: p.current_stock,
        min_stock: p.min_stock,
        reorder_point: p.reorder_point,
        supplier_id: p.supplier_id,
        supplier_name: p.supplier_name,
        delivery_days: deliveryDays,
        avg_daily_sales: Math.round(avgDailySales * 100) / 100,
        days_until_stockout: daysUntilStockout === Infinity ? null : Math.round(daysUntilStockout),
        predicted_stockout_date: predictedStockoutDate,
        reorder_deadline: reorderDeadline,
        recommended_order_quantity: recommendedOrderQuantity,
        confidence,
        status,
      });
    }

    predictions.sort((a, b) => {
      const aDays = a.days_until_stockout ?? Infinity;
      const bDays = b.days_until_stockout ?? Infinity;
      return aDays - bDays;
    });

    return predictions;
  }

  async chat(message: string): Promise<string> {
    const client = this.getClient();
    if (!client) {
      return 'AI asistent není k dispozici. Nastavte prosím proměnnou prostředí ANTHROPIC_API_KEY pro aktivaci AI funkcí. Klíč získáte na https://console.anthropic.com/';
    }

    const context = this.getStockContext();

    const db = getDb();
    const recentOrders = db.prepare(`
      SELECT o.order_number, o.status, o.total_amount, o.created_at,
             c.company_name AS customer_name
      FROM orders o
      LEFT JOIN contacts c ON o.customer_id = c.id
      ORDER BY o.created_at DESC LIMIT 10
    `).all() as any[];

    const ordersContext = recentOrders.map(o =>
      `${o.order_number} - ${o.customer_name || 'N/A'} - ${o.status} - ${o.total_amount} Kč - ${o.created_at}`
    ).join('\n');

    const systemPrompt = `Jsi AI asistent pro skladový a ERP systém Furiosa Fashion. Pomáháš s řízením skladu, objednávkami, analýzou prodejů a doporučeními pro zásobování.

Aktuální stav skladu:
${context}

Posledních 10 objednávek:
${ordersContext}

Odpovídej vždy v češtině. Buď stručný, konkrétní a praktický. Pokud se tě ptají na něco mimo ERP/sklad, zdvořile přesměruj na relevantní téma.`;

    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: message }],
      });

      const textBlock = response.content.find((b: any) => b.type === 'text');
      return textBlock ? (textBlock as any).text : 'Nepodařilo se získat odpověď.';
    } catch (err: any) {
      console.error('AI chat error:', err.message);
      return `Chyba při komunikaci s AI: ${err.message}`;
    }
  }

  async analyzeStock(): Promise<any> {
    const predictions = this.getPredictions();
    const context = this.getStockContext();

    const client = this.getClient();
    if (!client) {
      // Local analysis fallback
      const critical = predictions.filter(p => p.status === 'critical');
      const warning = predictions.filter(p => p.status === 'warning');
      const ok = predictions.filter(p => p.status === 'ok');

      return {
        ai_powered: false,
        summary: `Lokální analýza: ${critical.length} kritických, ${warning.length} varování, ${ok.length} v pořádku.`,
        critical_items: critical.map(p => ({
          product: p.product_name,
          sku: p.sku,
          current_stock: p.current_stock,
          days_until_stockout: p.days_until_stockout,
          recommendation: `Okamžitě objednat ${p.recommended_order_quantity} ks od ${p.supplier_name || 'dodavatele'}.`,
        })),
        warning_items: warning.map(p => ({
          product: p.product_name,
          sku: p.sku,
          current_stock: p.current_stock,
          days_until_stockout: p.days_until_stockout,
          recommendation: `Naplánovat objednávku ${p.recommended_order_quantity} ks do ${p.reorder_deadline || 'brzy'}.`,
        })),
        ok_count: ok.length,
        generated_at: new Date().toISOString(),
      };
    }

    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2048,
        system: 'Jsi expertní analytik zásob pro Furiosa Fashion. Odpovídej v češtině. Vrať analýzu jako JSON objekt s klíči: summary (string), critical_items (array), warning_items (array), recommendations (array of strings).',
        messages: [{
          role: 'user',
          content: `Analyzuj následující stav skladu a identifikuj produkty, které potřebují pozornost. Doporuč konkrétní kroky pro objednávky.\n\n${context}\n\nPredikce:\n${JSON.stringify(predictions, null, 2)}`,
        }],
      });

      const textBlock = response.content.find((b: any) => b.type === 'text');
      const text = textBlock ? (textBlock as any).text : '{}';

      let analysis: any;
      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : { summary: text };
      } catch {
        analysis = { summary: text };
      }

      return {
        ai_powered: true,
        ...analysis,
        generated_at: new Date().toISOString(),
      };
    } catch (err: any) {
      console.error('AI analyze error:', err.message);
      // Fallback to local
      return this.analyzeStock_local(predictions);
    }
  }

  private analyzeStock_local(predictions: any[]): any {
    const critical = predictions.filter(p => p.status === 'critical');
    const warning = predictions.filter(p => p.status === 'warning');

    return {
      ai_powered: false,
      summary: `Lokální analýza: ${critical.length} kritických, ${warning.length} varování.`,
      critical_items: critical,
      warning_items: warning,
      generated_at: new Date().toISOString(),
    };
  }

  async generateReorderEmail(productId: number, supplierId: number, quantity: number): Promise<string> {
    const db = getDb();

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as any;
    const supplier = db.prepare('SELECT * FROM contacts WHERE id = ?').get(supplierId) as any;

    if (!product || !supplier) {
      throw new Error('Produkt nebo dodavatel nenalezen.');
    }

    const client = this.getClient();
    if (!client) {
      // Template fallback
      return `Předmět: Objednávka - ${product.name} (${product.sku})

Vážený obchodní partnere,

dovoluji si Vás požádat o dodání následujícího zboží:

Produkt: ${product.name}
SKU: ${product.sku}
Množství: ${quantity} ks
Požadovaný termín dodání: do ${supplier.delivery_days || 7} pracovních dnů

Dodací adresa:
Furiosa Fashion s.r.o.
[Adresa skladu]

V případě jakýchkoli dotazů mě neváhejte kontaktovat.

S pozdravem
Furiosa Fashion s.r.o.
Skladový systém`;
    }

    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: 'Jsi asistent pro psaní obchodních emailů v češtině. Piš profesionálně a stručně.',
        messages: [{
          role: 'user',
          content: `Napiš profesionální objednávkový email v češtině pro dodavatele:

Dodavatel: ${supplier.company_name}
Kontaktní osoba: ${supplier.contact_person || 'N/A'}
Email dodavatele: ${supplier.email || 'N/A'}

Objednávaný produkt: ${product.name} (SKU: ${product.sku})
Množství: ${quantity} ks
Kategorie: ${product.category}
Požadovaný termín dodání: do ${supplier.delivery_days || 7} pracovních dnů

Odesílatel: Furiosa Fashion s.r.o.

Formát: Předmět emailu na prvním řádku, pak prázdný řádek, pak tělo emailu.`,
        }],
      });

      const textBlock = response.content.find((b: any) => b.type === 'text');
      return textBlock ? (textBlock as any).text : 'Nepodařilo se vygenerovat email.';
    } catch (err: any) {
      console.error('AI email error:', err.message);
      return `Chyba při generování emailu: ${err.message}`;
    }
  }

  checkAndNotify(): { notifications: any[]; auto_orders: any[] } {
    const db = getDb();
    const predictions = this.getPredictions();
    const notifications: any[] = [];
    const autoOrders: any[] = [];

    // Read ordering mode from settings
    const modeSetting = db.prepare("SELECT value FROM settings WHERE key = 'ordering_mode'").get() as any;
    const orderingMode = modeSetting ? modeSetting.value : 'manual';

    for (const pred of predictions) {
      if (pred.status === 'critical') {
        const existing = db.prepare(
          "SELECT id FROM ai_notifications WHERE product_id = ? AND status = 'pending' AND action_type = 'reorder'"
        ).get(pred.product_id) as any;

        if (!existing) {
          const result = db.prepare(`
            INSERT INTO ai_notifications (type, title, message, product_id, action_type, status, auto_mode)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(
            'warning',
            `Kritický stav skladu: ${pred.product_name}`,
            `Produkt ${pred.product_name} (${pred.sku}) má pouze ${pred.current_stock} ks na skladě. ` +
            `Odhadované vyprodání za ${pred.days_until_stockout ?? '?'} dní. ` +
            `Doporučené objednací množství: ${pred.recommended_order_quantity} ks.`,
            pred.product_id,
            'reorder',
            'pending',
            orderingMode === 'full-auto' ? 1 : 0
          );

          notifications.push({ id: result.lastInsertRowid, ...pred });

          if (orderingMode === 'full-auto' && pred.supplier_id) {
            db.prepare(`
              INSERT INTO audit_log (action, entity_type, entity_id, details, ai_generated)
              VALUES (?, ?, ?, ?, ?)
            `).run(
              'auto_reorder',
              'product',
              pred.product_id,
              JSON.stringify({
                product: pred.product_name,
                quantity: pred.recommended_order_quantity,
                supplier: pred.supplier_name,
                mode: 'full-auto (simulace)',
              }),
              1
            );

            autoOrders.push({
              product_id: pred.product_id,
              product_name: pred.product_name,
              supplier_id: pred.supplier_id,
              quantity: pred.recommended_order_quantity,
              simulated: true,
            });
          }
        }
      } else if (pred.status === 'warning') {
        const existing = db.prepare(
          "SELECT id FROM ai_notifications WHERE product_id = ? AND status = 'pending' AND type = 'info'"
        ).get(pred.product_id) as any;

        if (!existing) {
          db.prepare(`
            INSERT INTO ai_notifications (type, title, message, product_id, action_type, status)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(
            'info',
            `Nízký stav skladu: ${pred.product_name}`,
            `Produkt ${pred.product_name} (${pred.sku}) se blíží k bodu objednávky. ` +
            `Aktuální stav: ${pred.current_stock} ks, odhadované vyprodání za ${pred.days_until_stockout ?? '?'} dní.`,
            pred.product_id,
            'review',
            'pending'
          );
        }
      }
    }

    // Always log to audit
    db.prepare(`
      INSERT INTO audit_log (action, entity_type, entity_id, details, ai_generated)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'stock_check',
      'system',
      null,
      JSON.stringify({
        total_products: predictions.length,
        critical: predictions.filter(p => p.status === 'critical').length,
        warning: predictions.filter(p => p.status === 'warning').length,
        ok: predictions.filter(p => p.status === 'ok').length,
        notifications_created: notifications.length,
        auto_orders: autoOrders.length,
      }),
      1
    );

    return { notifications, auto_orders: autoOrders };
  }
}

export const aiService = new AiService();
