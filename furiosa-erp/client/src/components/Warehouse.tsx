import { useState, useEffect, useCallback } from 'react';
import {
  Warehouse as WarehouseIcon,
  Package,
  ArrowUpCircle,
  ArrowDownCircle,
  AlertTriangle,
  RefreshCw,
  Plus,
  BarChart3,
  TrendingDown,
  Clock,
  Truck,
  X,
} from 'lucide-react';
import { api } from '../api/client';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface StockItem {
  id: number;
  product_id: number;
  product_name: string;
  sku: string;
  current_stock: number;
  min_stock: number;
  reorder_point: number;
  unit: string;
}

interface StockMovement {
  id: number;
  product_id: number;
  product_name: string;
  type: 'příjem' | 'výdej' | 'inventura' | 'korekce';
  quantity: number;
  previous_stock: number;
  new_stock: number;
  reference: string;
  user: string;
  created_at: string;
}

interface Alert {
  id: number;
  product_id: number;
  product_name: string;
  current_stock: number;
  reorder_point: number;
  min_stock: number;
}

interface Prediction {
  product_id: number;
  product_name: string;
  current_stock: number;
  avg_daily_sales: number;
  days_until_stockout: number;
  recommended_order_qty: number;
}

type StockLevel = 'all' | 'ok' | 'low' | 'critical';
type MovementType = 'příjem' | 'výdej' | 'inventura' | 'korekce';

const MOVEMENT_TYPES: { value: MovementType; label: string }[] = [
  { value: 'příjem', label: 'Příjem' },
  { value: 'výdej', label: 'Výdej' },
  { value: 'inventura', label: 'Inventura' },
  { value: 'korekce', label: 'Korekce' },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getStockLevel(item: StockItem): 'ok' | 'low' | 'critical' {
  if (item.current_stock <= item.min_stock) return 'critical';
  if (item.current_stock <= item.reorder_point) return 'low';
  return 'ok';
}

function stockLevelColor(level: 'ok' | 'low' | 'critical') {
  switch (level) {
    case 'ok':
      return { bg: 'bg-green-500', text: 'text-green-400', light: 'bg-green-500/15', border: 'border-green-500/25' };
    case 'low':
      return { bg: 'bg-yellow-500', text: 'text-yellow-400', light: 'bg-yellow-500/15', border: 'border-yellow-500/25' };
    case 'critical':
      return { bg: 'bg-red-500', text: 'text-red-400', light: 'bg-red-500/15', border: 'border-red-500/25' };
  }
}

function stockLevelLabel(level: 'ok' | 'low' | 'critical') {
  switch (level) {
    case 'ok':
      return 'OK';
    case 'low':
      return 'Nízká';
    case 'critical':
      return 'Kritická';
  }
}

function movementBadge(type: MovementType) {
  const map: Record<MovementType, { cls: string; label: string }> = {
    příjem: { cls: 'bg-green-500/15 text-green-400 border-green-500/25', label: 'Příjem' },
    výdej: { cls: 'bg-red-500/15 text-red-400 border-red-500/25', label: 'Výdej' },
    inventura: { cls: 'bg-blue-500/15 text-blue-400 border-blue-500/25', label: 'Inventura' },
    korekce: { cls: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/25', label: 'Korekce' },
  };
  const m = map[type];
  return (
    <span className={`inline-flex text-xs font-medium px-2 py-0.5 rounded-full border ${m.cls}`}>
      {m.label}
    </span>
  );
}

function urgencyColor(days: number) {
  if (days <= 3) return 'text-red-400';
  if (days <= 7) return 'text-yellow-400';
  if (days <= 14) return 'text-orange-400';
  return 'text-green-400';
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function Warehouse() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);

  const [levelFilter, setLevelFilter] = useState<StockLevel>('all');
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movementForm, setMovementForm] = useState({
    product_id: '',
    type: 'příjem' as MovementType,
    quantity: '',
    notes: '',
  });

  /* ---- Fetch all data ---- */
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stockData, movData, alertData, predData] = await Promise.all([
        api.get<StockItem[]>('/warehouse/stock'),
        api.get<StockMovement[]>('/warehouse/movements'),
        api.get<Alert[]>('/warehouse/alerts'),
        api.get<Prediction[]>('/ai/predictions').catch(() => [] as Prediction[]),
      ]);
      setStock(stockData);
      setMovements(movData);
      setAlerts(alertData);
      setPredictions(predData);
    } catch (e) {
      console.error('Chyba při načítání skladu:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  /* ---- Filtered stock ---- */
  const filteredStock = stock.filter((item) => {
    if (levelFilter === 'all') return true;
    return getStockLevel(item) === levelFilter;
  });

  /* ---- Movement submit ---- */
  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/warehouse/movements', {
        product_id: Number(movementForm.product_id),
        type: movementForm.type,
        quantity: Number(movementForm.quantity),
        notes: movementForm.notes,
      });
      setShowMovementModal(false);
      setMovementForm({ product_id: '', type: 'příjem', quantity: '', notes: '' });
      fetchAll();
    } catch (err) {
      console.error('Chyba při vytváření pohybu:', err);
    }
  };

  /* ---- Reorder ---- */
  const handleReorder = async (alert: Alert) => {
    try {
      await api.post('/warehouse/movements', {
        product_id: alert.product_id,
        type: 'příjem',
        quantity: alert.reorder_point - alert.current_stock,
        notes: `Automatická objednávka – doplnění na reorder point`,
      });
      fetchAll();
    } catch (err) {
      console.error('Chyba při objednávání:', err);
    }
  };

  /* ---- Level tabs ---- */
  const levelTabs: { key: StockLevel; label: string; color?: string }[] = [
    { key: 'all', label: 'Všechny' },
    { key: 'ok', label: 'OK (zelená)', color: 'text-green-400' },
    { key: 'low', label: 'Nízká (žlutá)', color: 'text-yellow-400' },
    { key: 'critical', label: 'Kritická (červená)', color: 'text-red-400' },
  ];

  const countByLevel = (level: 'ok' | 'low' | 'critical') =>
    stock.filter((s) => getStockLevel(s) === level).length;

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" />
        Načítání skladu…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-600/15 flex items-center justify-center">
            <WarehouseIcon className="w-5 h-5 text-orange-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Sklad</h1>
            <p className="text-sm text-gray-400">Správa zásob a pohybů</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAll}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 text-sm font-medium transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Obnovit
          </button>
          <button
            onClick={() => setShowMovementModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nový pohyb
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-sm text-gray-400">Celkem produktů</div>
          <div className="text-2xl font-bold text-white mt-1">{stock.length}</div>
        </div>
        <div className="bg-gray-900 border border-green-500/20 rounded-xl p-4">
          <div className="text-sm text-green-400">OK</div>
          <div className="text-2xl font-bold text-green-400 mt-1">{countByLevel('ok')}</div>
        </div>
        <div className="bg-gray-900 border border-yellow-500/20 rounded-xl p-4">
          <div className="text-sm text-yellow-400">Nízká zásoba</div>
          <div className="text-2xl font-bold text-yellow-400 mt-1">{countByLevel('low')}</div>
        </div>
        <div className="bg-gray-900 border border-red-500/20 rounded-xl p-4">
          <div className="text-sm text-red-400">Kritická</div>
          <div className="text-2xl font-bold text-red-400 mt-1">{countByLevel('critical')}</div>
        </div>
      </div>

      {/* ============================================================ */}
      {/*  Stock Overview                                               */}
      {/* ============================================================ */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-4 py-3 border-b border-gray-800">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-gray-400" />
            Přehled zásob
          </h2>
          <div className="flex gap-1 bg-gray-800/50 rounded-lg p-1 mt-2 sm:mt-0">
            {levelTabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setLevelFilter(t.key)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  levelFilter === t.key
                    ? 'bg-gray-700 text-white'
                    : `${t.color || 'text-gray-400'} hover:text-gray-200`
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
          {filteredStock.length === 0 ? (
            <div className="col-span-full text-center text-gray-500 py-8">
              Žádné produkty v této kategorii
            </div>
          ) : (
            filteredStock.map((item) => {
              const level = getStockLevel(item);
              const colors = stockLevelColor(level);
              const pct = item.reorder_point > 0
                ? Math.min(100, Math.round((item.current_stock / item.reorder_point) * 100))
                : 100;

              return (
                <div
                  key={item.id}
                  className={`bg-gray-800/50 border rounded-xl p-4 space-y-3 ${colors.border}`}
                >
                  {/* Top row */}
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {item.product_name}
                      </h3>
                      <p className="text-xs text-gray-500">{item.sku}</p>
                    </div>
                    <span
                      className={`inline-flex text-xs font-medium px-2 py-0.5 rounded-full border ${colors.light} ${colors.text} ${colors.border}`}
                    >
                      {stockLevelLabel(level)}
                    </span>
                  </div>

                  {/* Stock numbers */}
                  <div className="flex items-end justify-between">
                    <div>
                      <span className={`text-2xl font-bold ${colors.text}`}>
                        {item.current_stock}
                      </span>
                      <span className="text-sm text-gray-500 ml-1">
                        / {item.reorder_point} {item.unit}
                      </span>
                    </div>
                    <div className="text-right text-xs text-gray-500">
                      Min: {item.min_stock}
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="relative w-full h-2 rounded-full bg-gray-700 overflow-hidden">
                    <div
                      className={`absolute left-0 top-0 h-full rounded-full transition-all duration-500 ${colors.bg}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Level indicator dots */}
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span className={`w-2 h-2 rounded-full ${colors.bg}`} />
                    <span>
                      {pct}% oproti reorder pointu
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/*  Alerts                                                       */}
      {/* ============================================================ */}
      {alerts.length > 0 && (
        <div className="bg-gray-900 border border-red-500/20 rounded-xl">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <h2 className="text-base font-semibold text-white">
              Upozornění – nutno objednat
            </h2>
            <span className="ml-auto text-xs font-medium bg-red-500/15 text-red-400 px-2 py-0.5 rounded-full">
              {alerts.length}
            </span>
          </div>
          <div className="divide-y divide-gray-800">
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4 text-red-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{a.product_name}</div>
                    <div className="text-xs text-gray-500">
                      Stav: {a.current_stock} / Reorder: {a.reorder_point} / Min: {a.min_stock}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleReorder(a)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium transition-colors shrink-0 ml-4"
                >
                  <Truck className="w-3.5 h-3.5" />
                  Objednat
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  AI Predictions                                               */}
      {/* ============================================================ */}
      {predictions.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
            <BarChart3 className="w-4 h-4 text-purple-500" />
            <h2 className="text-base font-semibold text-white">AI predikce zásob</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase tracking-wider">
                  <th className="px-4 py-3 font-medium">Produkt</th>
                  <th className="px-4 py-3 font-medium">Aktuální stav</th>
                  <th className="px-4 py-3 font-medium">Prům. denní prodej</th>
                  <th className="px-4 py-3 font-medium">Dní do vyprodání</th>
                  <th className="px-4 py-3 font-medium">Doporučené množství</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {predictions.map((p) => (
                  <tr key={p.product_id} className="hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{p.product_name}</td>
                    <td className="px-4 py-3 text-gray-300">{p.current_stock}</td>
                    <td className="px-4 py-3 text-gray-300">{p.avg_daily_sales.toFixed(1)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${urgencyColor(p.days_until_stockout)}`}>
                        <Clock className="w-3.5 h-3.5" />
                        {p.days_until_stockout} dní
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-gray-300">
                        <TrendingDown className="w-3.5 h-3.5 text-gray-500" />
                        {p.recommended_order_qty}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  Movement History                                             */}
      {/* ============================================================ */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
          <ArrowUpCircle className="w-4 h-4 text-gray-400" />
          <h2 className="text-base font-semibold text-white">Historie pohybů</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 text-xs uppercase tracking-wider">
                <th className="px-4 py-3 font-medium">Datum</th>
                <th className="px-4 py-3 font-medium">Produkt</th>
                <th className="px-4 py-3 font-medium">Typ</th>
                <th className="px-4 py-3 font-medium">Množství</th>
                <th className="px-4 py-3 font-medium">Předchozí stav</th>
                <th className="px-4 py-3 font-medium">Nový stav</th>
                <th className="px-4 py-3 font-medium">Reference</th>
                <th className="px-4 py-3 font-medium">Uživatel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                    Žádné pohyby
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id} className="hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-3 text-gray-300 whitespace-nowrap">
                      {new Date(m.created_at).toLocaleString('cs-CZ')}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">{m.product_name}</td>
                    <td className="px-4 py-3">{movementBadge(m.type)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          m.type === 'příjem'
                            ? 'text-green-400'
                            : m.type === 'výdej'
                            ? 'text-red-400'
                            : 'text-gray-300'
                        }`}
                      >
                        {m.type === 'příjem' ? '+' : m.type === 'výdej' ? '-' : ''}
                        {m.quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400">{m.previous_stock}</td>
                    <td className="px-4 py-3 text-gray-300">{m.new_stock}</td>
                    <td className="px-4 py-3 text-gray-400">{m.reference || '—'}</td>
                    <td className="px-4 py-3 text-gray-400">{m.user}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================ */}
      {/*  Add Movement Modal                                           */}
      {/* ============================================================ */}
      {showMovementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
              <h2 className="text-lg font-semibold text-white">Nový pohyb</h2>
              <button
                onClick={() => setShowMovementModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleMovementSubmit} className="p-6 space-y-4">
              {/* Product select */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Produkt</label>
                <select
                  value={movementForm.product_id}
                  onChange={(e) => setMovementForm((p) => ({ ...p, product_id: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                >
                  <option value="">Vyberte produkt…</option>
                  {stock.map((s) => (
                    <option key={s.product_id} value={s.product_id}>
                      {s.product_name} ({s.current_stock} {s.unit})
                    </option>
                  ))}
                </select>
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Typ pohybu</label>
                <div className="grid grid-cols-2 gap-2">
                  {MOVEMENT_TYPES.map((mt) => {
                    const selected = movementForm.type === mt.value;
                    const colorMap: Record<MovementType, string> = {
                      příjem: 'border-green-500 bg-green-500/15 text-green-400',
                      výdej: 'border-red-500 bg-red-500/15 text-red-400',
                      inventura: 'border-blue-500 bg-blue-500/15 text-blue-400',
                      korekce: 'border-yellow-500 bg-yellow-500/15 text-yellow-400',
                    };
                    const IconComp = mt.value === 'příjem' ? ArrowUpCircle : mt.value === 'výdej' ? ArrowDownCircle : RefreshCw;
                    return (
                      <button
                        key={mt.value}
                        type="button"
                        onClick={() => setMovementForm((p) => ({ ...p, type: mt.value }))}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                          selected
                            ? colorMap[mt.value]
                            : 'border-gray-700 text-gray-400 hover:border-gray-600'
                        }`}
                      >
                        <IconComp className="w-4 h-4" />
                        {mt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Množství</label>
                <input
                  type="number"
                  min={1}
                  value={movementForm.quantity}
                  onChange={(e) => setMovementForm((p) => ({ ...p, quantity: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50"
                  placeholder="0"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Poznámky</label>
                <textarea
                  rows={2}
                  value={movementForm.notes}
                  onChange={(e) => setMovementForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-600/50 resize-none"
                  placeholder="Volitelná poznámka…"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMovementModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  Zrušit
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
                >
                  Vytvořit pohyb
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
