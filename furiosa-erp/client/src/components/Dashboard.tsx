import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  ShoppingCart,
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../api/client';

interface KpiData {
  total_revenue: number;
  revenue_change: number;
  total_orders: number;
  orders_change: number;
  low_stock_count: number;
  critical_stock_count: number;
  avg_margin: number;
  margin_change: number;
  revenue_chart: { date: string; revenue: number }[];
  top_products: { name: string; revenue: number; quantity: number }[];
  recent_orders: {
    order_number: string;
    customer: string;
    status: string;
    amount: number;
    date: string;
  }[];
  stock_alerts: {
    product: string;
    current_stock: number;
    status: 'ok' | 'low' | 'critical';
  }[];
}

const formatCZK = (value: number): string =>
  value.toLocaleString('cs-CZ', { style: 'currency', currency: 'CZK', minimumFractionDigits: 0 });

const formatNumber = (value: number): string =>
  value.toLocaleString('cs-CZ');

const formatPercent = (value: number): string =>
  `${value > 0 ? '+' : ''}${value.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

const statusBadge = (status: 'ok' | 'low' | 'critical') => {
  const map = {
    ok: { label: 'V pořádku', bg: 'bg-green-100', text: 'text-green-800' },
    low: { label: 'Nízká zásoba', bg: 'bg-yellow-100', text: 'text-yellow-800' },
    critical: { label: 'Kritická zásoba', bg: 'bg-red-100', text: 'text-red-800' },
  };
  const s = map[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>
      {s.label}
    </span>
  );
};

interface KpiCardProps {
  title: string;
  value: string;
  change?: number;
  secondary?: string;
  icon: React.ReactNode;
}

function KpiCard({ title, value, change, secondary, icon }: KpiCardProps) {
  const isPositive = change !== undefined && change >= 0;
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-500">{title}</span>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          {icon}
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-gray-900">{value}</p>
      <div className="mt-1 flex items-center gap-2">
        {change !== undefined && (
          <span className={`flex items-center text-sm font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {isPositive ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
            {formatPercent(change)}
          </span>
        )}
        {secondary && <span className="text-sm text-gray-400">{secondary}</span>}
      </div>
    </div>
  );
}

function Dashboard() {
  const [data, setData] = useState<KpiData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.get('/dashboard/kpis').then((res) => {
      if (!cancelled) {
        setData(res.data);
        setLoading(false);
      }
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <span className="ml-3 text-gray-500">Načítání dat...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-96 items-center justify-center text-red-500">
        Nepodařilo se načíst data dashboardu.
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-bold text-gray-900">Přehled</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Tržby"
          value={formatCZK(data.total_revenue)}
          change={data.revenue_change}
          icon={<DollarSign className="h-5 w-5" />}
        />
        <KpiCard
          title="Objednávky"
          value={formatNumber(data.total_orders)}
          change={data.orders_change}
          icon={<ShoppingCart className="h-5 w-5" />}
        />
        <KpiCard
          title="Nízké zásoby"
          value={formatNumber(data.low_stock_count)}
          secondary={`${data.critical_stock_count} kritických`}
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <KpiCard
          title="Marže"
          value={`${data.avg_margin.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`}
          change={data.margin_change}
          icon={<TrendingUp className="h-5 w-5" />}
        />
      </div>

      {/* Revenue Chart */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Tržby za posledních 30 dní</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.revenue_chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 12, fill: '#6b7280' }}
                tickFormatter={(v: string) => {
                  const d = new Date(v);
                  return `${d.getDate()}.${d.getMonth() + 1}.`;
                }}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#6b7280' }}
                tickFormatter={(v: number) => `${(v / 1000).toLocaleString('cs-CZ')}k`}
              />
              <Tooltip
                formatter={(value: number) => [formatCZK(value), 'Tržby']}
                labelFormatter={(label: string) => {
                  const d = new Date(label);
                  return d.toLocaleDateString('cs-CZ');
                }}
                contentStyle={{ borderRadius: '0.5rem', border: '1px solid #e5e7eb' }}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#2563eb"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom grid: Top Products + Recent Orders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top 5 Products */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Top 5 produktů</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="pb-3 font-medium">Produkt</th>
                  <th className="pb-3 text-right font-medium">Tržby</th>
                  <th className="pb-3 text-right font-medium">Prodáno ks</th>
                </tr>
              </thead>
              <tbody>
                {data.top_products.map((p, i) => (
                  <tr key={i} className="border-b border-gray-50 last:border-0">
                    <td className="py-3 font-medium text-gray-900">{p.name}</td>
                    <td className="py-3 text-right text-gray-700">{formatCZK(p.revenue)}</td>
                    <td className="py-3 text-right text-gray-700">{formatNumber(p.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Orders */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Poslední objednávky</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-500">
                  <th className="pb-3 font-medium">Číslo</th>
                  <th className="pb-3 font-medium">Zákazník</th>
                  <th className="pb-3 font-medium">Stav</th>
                  <th className="pb-3 text-right font-medium">Částka</th>
                  <th className="pb-3 text-right font-medium">Datum</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_orders.map((o, i) => (
                  <tr key={i} className="border-b border-gray-50 last:border-0">
                    <td className="py-3 font-medium text-blue-600">{o.order_number}</td>
                    <td className="py-3 text-gray-700">{o.customer}</td>
                    <td className="py-3">{o.status}</td>
                    <td className="py-3 text-right text-gray-700">{formatCZK(o.amount)}</td>
                    <td className="py-3 text-right text-gray-500">
                      {new Date(o.date).toLocaleDateString('cs-CZ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Stock Alerts */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-900">Upozornění na zásoby</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-gray-500">
                <th className="pb-3 font-medium">Produkt</th>
                <th className="pb-3 text-right font-medium">Aktuální stav</th>
                <th className="pb-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.stock_alerts.map((a, i) => (
                <tr key={i} className="border-b border-gray-50 last:border-0">
                  <td className="py-3 font-medium text-gray-900">{a.product}</td>
                  <td className="py-3 text-right text-gray-700">{formatNumber(a.current_stock)} ks</td>
                  <td className="py-3 text-right">{statusBadge(a.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
