import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { ShoppingCart, Plus, Eye, FileText, ChevronDown, X, Trash2 } from 'lucide-react';

interface OrderItem {
  id?: number;
  product_id: number;
  product_name?: string;
  quantity: number;
  unit_price: number;
  total?: number;
}

interface Order {
  id: number;
  order_number: string;
  customer_id: number;
  customer_name: string;
  status: string;
  total: number;
  created_at: string;
  items?: OrderItem[];
}

interface Contact {
  id: number;
  name: string;
  type: string;
}

interface Product {
  id: number;
  name: string;
  price: number;
  sku?: string;
}

const STATUS_TABS = ['Všechny', 'Nová', 'Potvrzená', 'Expedovaná', 'Doručená', 'Zrušená'] as const;

const STATUS_COLORS: Record<string, string> = {
  'nová': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  'potvrzená': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  'expedovaná': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  'doručená': 'bg-green-500/20 text-green-400 border-green-500/30',
  'zrušená': 'bg-red-500/20 text-red-400 border-red-500/30',
};

const STATUS_OPTIONS = ['nová', 'potvrzená', 'expedovaná', 'doručená', 'zrušená'];

function StatusBadge({ status }: { status: string }) {
  const colors = STATUS_COLORS[status.toLowerCase()] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colors}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('cs-CZ');
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK' }).format(amount);
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('Všechny');
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [statusDropdownId, setStatusDropdownId] = useState<number | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const statusParam = activeTab === 'Všechny' ? '' : `?status=${activeTab.toLowerCase()}`;
      const data = await api.get<Order[] | { data: Order[] }>(`/orders${statusParam}`);
      setOrders(Array.isArray(data) ? data : (data as any).data || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Chyba při načítání objednávek');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const openDetail = async (orderId: number) => {
    setDetailLoading(true);
    try {
      const data = await api.get<Order>(`/orders/${orderId}`);
      setDetailOrder(data);
    } catch {
      setError('Chyba při načítání detailu objednávky');
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (orderId: number, newStatus: string) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status: newStatus });
      setStatusDropdownId(null);
      fetchOrders();
    } catch {
      setError('Chyba při aktualizaci stavu');
    }
  };

  const generateInvoice = async (order: Order) => {
    try {
      await api.post('/invoices', { order_id: order.id });
      alert('Faktura byla vytvořena');
    } catch {
      setError('Chyba při vytváření faktury');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-600/20 rounded-lg">
            <ShoppingCart className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Objednávky</h1>
            <p className="text-sm text-gray-400">Správa objednávek</p>
          </div>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-all shadow-lg shadow-red-600/20"
        >
          <Plus className="w-4 h-4" />
          Nová objednávka
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-1 bg-gray-900/50 p-1 rounded-lg border border-gray-800">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === tab
                ? 'bg-red-600 text-white shadow-md'
                : 'text-gray-400 hover:text-white hover:bg-gray-800'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Žádné objednávky</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Číslo objednávky</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Zákazník</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Stav</th>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Celkem</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Datum</th>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Akce</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-mono text-white">{order.order_number}</td>
                    <td className="px-6 py-4 text-sm text-gray-300">{order.customer_name}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-6 py-4 text-sm text-white text-right font-medium">{formatCurrency(order.total)}</td>
                    <td className="px-6 py-4 text-sm text-gray-400">{formatDate(order.created_at)}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openDetail(order.id)}
                          className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                          title="Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <div className="relative">
                          <button
                            onClick={() => setStatusDropdownId(statusDropdownId === order.id ? null : order.id)}
                            className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                            title="Změnit stav"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                          {statusDropdownId === order.id && (
                            <div className="absolute right-0 top-full mt-1 w-40 bg-gray-800 border border-gray-700 rounded-lg shadow-xl z-50 py-1">
                              {STATUS_OPTIONS.filter((s) => s !== order.status.toLowerCase()).map((s) => (
                                <button
                                  key={s}
                                  onClick={() => updateStatus(order.id, s)}
                                  className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
                                >
                                  {s.charAt(0).toUpperCase() + s.slice(1)}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => generateInvoice(order)}
                          className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                          title="Vytvořit fakturu"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {(detailOrder || detailLoading) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {detailLoading ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
              </div>
            ) : detailOrder && (
              <>
                <div className="flex items-center justify-between p-6 border-b border-gray-800">
                  <div>
                    <h2 className="text-lg font-bold text-white">Objednávka {detailOrder.order_number}</h2>
                    <p className="text-sm text-gray-400">{formatDate(detailOrder.created_at)}</p>
                  </div>
                  <button
                    onClick={() => setDetailOrder(null)}
                    className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-xs text-gray-500 uppercase">Zákazník</span>
                      <p className="text-white">{detailOrder.customer_name}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500 uppercase">Stav</span>
                      <div className="mt-1"><StatusBadge status={detailOrder.status} /></div>
                    </div>
                  </div>

                  {detailOrder.items && detailOrder.items.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-gray-400 uppercase mb-3">Položky</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-800">
                              <th className="text-left py-2 text-gray-500">Produkt</th>
                              <th className="text-right py-2 text-gray-500">Množství</th>
                              <th className="text-right py-2 text-gray-500">Cena/ks</th>
                              <th className="text-right py-2 text-gray-500">Celkem</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-800/50">
                            {detailOrder.items.map((item, idx) => (
                              <tr key={idx}>
                                <td className="py-2 text-gray-300">{item.product_name}</td>
                                <td className="py-2 text-gray-300 text-right">{item.quantity}</td>
                                <td className="py-2 text-gray-300 text-right">{formatCurrency(item.unit_price)}</td>
                                <td className="py-2 text-white text-right font-medium">{formatCurrency(item.total || item.quantity * item.unit_price)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-4 border-t border-gray-800">
                    <div className="text-right">
                      <span className="text-sm text-gray-400">Celkem: </span>
                      <span className="text-xl font-bold text-white">{formatCurrency(detailOrder.total)}</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create Order Modal */}
      {showCreateModal && (
        <CreateOrderModal
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false);
            fetchOrders();
          }}
        />
      )}
    </div>
  );
}

/* ─── Create Order Modal ─── */

function CreateOrderModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [customers, setCustomers] = useState<Contact[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [items, setItems] = useState<{ product_id: number | ''; quantity: number; unit_price: number }[]>([
    { product_id: '', quantity: 1, unit_price: 0 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [cData, pData] = await Promise.all([
          api.get<Contact[] | { data: Contact[] }>('/contacts?type=zákazník'),
          api.get<Product[] | { data: Product[] }>('/products'),
        ]);
        setCustomers(Array.isArray(cData) ? cData : (cData as any).data || []);
        setProducts(Array.isArray(pData) ? pData : (pData as any).data || []);
      } catch {
        setError('Chyba při načítání dat');
      } finally {
        setLoadingData(false);
      }
    };
    load();
  }, []);

  const addRow = () => {
    setItems([...items, { product_id: '', quantity: 1, unit_price: 0 }]);
  };

  const removeRow = (idx: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== idx));
    }
  };

  const updateItem = (idx: number, field: string, value: any) => {
    const updated = [...items];
    if (field === 'product_id') {
      const productId = Number(value);
      const product = products.find((p) => p.id === productId);
      updated[idx] = { ...updated[idx], product_id: productId, unit_price: product?.price || 0 };
    } else if (field === 'quantity') {
      updated[idx] = { ...updated[idx], quantity: Math.max(1, Number(value)) };
    }
    setItems(updated);
  };

  const total = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  const handleSubmit = async () => {
    if (!customerId) return setError('Vyberte zákazníka');
    const validItems = items.filter((i) => i.product_id !== '');
    if (validItems.length === 0) return setError('Přidejte alespoň jednu položku');

    setSubmitting(true);
    setError('');
    try {
      await api.post('/orders', {
        customer_id: customerId,
        items: validItems.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          unit_price: i.unit_price,
        })),
      });
      onCreated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Chyba při vytváření objednávky');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-800">
          <h2 className="text-lg font-bold text-white">Nová objednávka</h2>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loadingData ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">{error}</div>
            )}

            {/* Customer Select */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Zákazník</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-gray-800/50 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
              >
                <option value="">Vyberte zákazníka...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Items */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium text-gray-300">Položky</label>
                <button
                  onClick={addRow}
                  className="inline-flex items-center gap-1 text-sm text-red-400 hover:text-red-300 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Přidat položku
                </button>
              </div>
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <select
                      value={item.product_id}
                      onChange={(e) => updateItem(idx, 'product_id', e.target.value)}
                      className="flex-1 px-3 py-2 bg-gray-800/50 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 transition-all"
                    >
                      <option value="">Vyberte produkt...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {formatCurrency(p.price)}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      className="w-20 px-3 py-2 bg-gray-800/50 border border-gray-700 rounded-lg text-white text-sm text-center focus:outline-none focus:ring-2 focus:ring-red-500 transition-all"
                    />
                    <span className="w-28 text-sm text-gray-300 text-right">{formatCurrency(item.quantity * item.unit_price)}</span>
                    <button
                      onClick={() => removeRow(idx)}
                      className="p-1.5 text-gray-500 hover:text-red-400 transition-colors"
                      disabled={items.length === 1}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Total */}
            <div className="flex justify-end pt-4 border-t border-gray-800">
              <div className="text-right">
                <span className="text-sm text-gray-400">Celkem: </span>
                <span className="text-xl font-bold text-white">{formatCurrency(total)}</span>
              </div>
            </div>

            {/* Submit */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              >
                Zrušit
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:bg-red-600/50 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-5 rounded-lg transition-all shadow-lg shadow-red-600/20"
              >
                {submitting ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                Vytvořit objednávku
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
