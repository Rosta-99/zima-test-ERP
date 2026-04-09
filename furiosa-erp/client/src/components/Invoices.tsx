import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api/client';
import { FileText, Plus, Eye, Printer, Download, X } from 'lucide-react';

interface InvoiceItem {
  id?: number;
  product_name?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total?: number;
}

interface Invoice {
  id: number;
  invoice_number: string;
  order_id?: number;
  customer_id: number;
  customer_name: string;
  customer_address?: string;
  customer_ico?: string;
  customer_dic?: string;
  status: string;
  subtotal?: number;
  tax?: number;
  total: number;
  issue_date: string;
  due_date: string;
  created_at?: string;
  items?: InvoiceItem[];
}

const STATUS_TABS = ['Všechny', 'Vystavená', 'Zaplacená', 'Po splatnosti', 'Stornovaná'] as const;

const STATUS_COLORS: Record<string, string> = {
  'vystavená': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  'zaplacená': 'bg-green-500/20 text-green-400 border-green-500/30',
  'po splatnosti': 'bg-red-500/20 text-red-400 border-red-500/30',
  'stornovaná': 'bg-gray-500/20 text-gray-400 border-gray-500/30',
};

const STATUS_OPTIONS = ['vystavená', 'zaplacená', 'po splatnosti', 'stornovaná'];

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

export default function Invoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('Všechny');
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusDropdownId, setStatusDropdownId] = useState<number | null>(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const statusParam = activeTab === 'Všechny' ? '' : `?status=${activeTab.toLowerCase()}`;
      const data = await api.get<Invoice[] | { data: Invoice[] }>(`/invoices${statusParam}`);
      setInvoices(Array.isArray(data) ? data : (data as any).data || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Chyba při načítání faktur');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const openDetail = async (invoiceId: number) => {
    setDetailLoading(true);
    try {
      const data = await api.get<Invoice>(`/invoices/${invoiceId}`);
      setDetailInvoice(data);
    } catch {
      setError('Chyba při načítání detailu faktury');
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (invoiceId: number, newStatus: string) => {
    try {
      await api.put(`/invoices/${invoiceId}/status`, { status: newStatus });
      setStatusDropdownId(null);
      fetchInvoices();
      if (detailInvoice?.id === invoiceId) {
        setDetailInvoice({ ...detailInvoice, status: newStatus });
      }
    } catch {
      setError('Chyba při aktualizaci stavu');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-600/20 rounded-lg">
            <FileText className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Faktury</h1>
            <p className="text-sm text-gray-400">Správa faktur</p>
          </div>
        </div>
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
        ) : invoices.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Žádné faktury</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Číslo faktury</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Zákazník</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Datum vystavení</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Splatnost</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Stav</th>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Částka</th>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Akce</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-mono text-white">{inv.invoice_number}</td>
                    <td className="px-6 py-4 text-sm text-gray-300">{inv.customer_name}</td>
                    <td className="px-6 py-4 text-sm text-gray-400">{formatDate(inv.issue_date)}</td>
                    <td className="px-6 py-4 text-sm text-gray-400">{formatDate(inv.due_date)}</td>
                    <td className="px-6 py-4"><StatusBadge status={inv.status} /></td>
                    <td className="px-6 py-4 text-sm text-white text-right font-medium">{formatCurrency(inv.total)}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openDetail(inv.id)}
                          className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                          title="Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <div className="relative">
                          <button
                            onClick={() => setStatusDropdownId(statusDropdownId === inv.id ? null : inv.id)}
                            className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-md transition-colors"
                            title="Změnit stav"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {statusDropdownId === inv.id && (
                            <div className="absolute right-0 top-full mt-1 w-44 bg-gray-800 border border-gray-700 rounded-lg shadow-xl z-50 py-1">
                              {STATUS_OPTIONS.filter((s) => s !== inv.status.toLowerCase()).map((s) => (
                                <button
                                  key={s}
                                  onClick={() => updateStatus(inv.id, s)}
                                  className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
                                >
                                  {s.charAt(0).toUpperCase() + s.slice(1)}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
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
      {(detailInvoice || detailLoading) && (
        <InvoiceDetailModal
          invoice={detailInvoice}
          loading={detailLoading}
          onClose={() => setDetailInvoice(null)}
          onUpdateStatus={updateStatus}
        />
      )}
    </div>
  );
}

/* ─── Invoice Detail / Print Modal ─── */

function InvoiceDetailModal({
  invoice,
  loading,
  onClose,
  onUpdateStatus,
}: {
  invoice: Invoice | null;
  loading: boolean;
  onClose: () => void;
  onUpdateStatus: (id: number, status: string) => void;
}) {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  const subtotal = invoice?.subtotal ?? (invoice?.total ? invoice.total / 1.21 : 0);
  const tax = invoice?.tax ?? (invoice?.total ? invoice.total - subtotal : 0);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
          </div>
        ) : invoice && (
          <>
            {/* Modal Header (hidden in print) */}
            <div className="flex items-center justify-between p-6 border-b border-gray-800 print:hidden">
              <h2 className="text-lg font-bold text-white">Faktura {invoice.invoice_number}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                  title="Exportovat PDF"
                >
                  <Printer className="w-4 h-4" />
                  Tisk
                </button>
                {invoice.status.toLowerCase() === 'vystavená' && (
                  <button
                    onClick={() => onUpdateStatus(invoice.id, 'zaplacená')}
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                  >
                    Zaplaceno
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Print-friendly Invoice */}
            <div ref={printRef} className="p-8 print:p-0 print:text-black">
              {/* Company Header */}
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h1 className="text-2xl font-bold text-white print:text-black">Furiosa Fashion s.r.o.</h1>
                  <p className="text-sm text-gray-400 print:text-gray-600 mt-1">Dodavatel</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-white print:text-black">FAKTURA</p>
                  <p className="text-sm font-mono text-gray-400 print:text-gray-600">{invoice.invoice_number}</p>
                </div>
              </div>

              {/* Customer + Dates */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-gray-800/50 print:bg-gray-100 rounded-lg p-4">
                  <p className="text-xs text-gray-500 uppercase mb-2">Odběratel</p>
                  <p className="text-white print:text-black font-semibold">{invoice.customer_name}</p>
                  {invoice.customer_address && (
                    <p className="text-sm text-gray-400 print:text-gray-600 mt-1">{invoice.customer_address}</p>
                  )}
                  {invoice.customer_ico && (
                    <p className="text-sm text-gray-400 print:text-gray-600">IČO: {invoice.customer_ico}</p>
                  )}
                  {invoice.customer_dic && (
                    <p className="text-sm text-gray-400 print:text-gray-600">DIČ: {invoice.customer_dic}</p>
                  )}
                </div>
                <div className="bg-gray-800/50 print:bg-gray-100 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-500">Datum vystavení:</span>
                    <span className="text-sm text-white print:text-black">{formatDate(invoice.issue_date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-500">Datum splatnosti:</span>
                    <span className="text-sm text-white print:text-black">{formatDate(invoice.due_date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-500">Stav:</span>
                    <StatusBadge status={invoice.status} />
                  </div>
                </div>
              </div>

              {/* Items Table */}
              {invoice.items && invoice.items.length > 0 && (
                <div className="mb-6">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b-2 border-gray-700 print:border-gray-300">
                        <th className="text-left py-3 text-gray-400 print:text-gray-600 font-semibold">Položka</th>
                        <th className="text-right py-3 text-gray-400 print:text-gray-600 font-semibold">Množství</th>
                        <th className="text-right py-3 text-gray-400 print:text-gray-600 font-semibold">Cena/ks</th>
                        <th className="text-right py-3 text-gray-400 print:text-gray-600 font-semibold">Celkem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800/50 print:divide-gray-200">
                      {invoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-3 text-gray-300 print:text-black">{item.product_name || item.description}</td>
                          <td className="py-3 text-gray-300 print:text-black text-right">{item.quantity}</td>
                          <td className="py-3 text-gray-300 print:text-black text-right">{formatCurrency(item.unit_price)}</td>
                          <td className="py-3 text-white print:text-black text-right font-medium">
                            {formatCurrency(item.total || item.quantity * item.unit_price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Totals */}
              <div className="border-t-2 border-gray-700 print:border-gray-300 pt-4">
                <div className="flex justify-end">
                  <div className="w-64 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400 print:text-gray-600">Základ:</span>
                      <span className="text-gray-300 print:text-black">{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400 print:text-gray-600">DPH 21%:</span>
                      <span className="text-gray-300 print:text-black">{formatCurrency(tax)}</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-700 print:border-gray-300">
                      <span className="text-white print:text-black">Celkem:</span>
                      <span className="text-white print:text-black">{formatCurrency(invoice.total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
