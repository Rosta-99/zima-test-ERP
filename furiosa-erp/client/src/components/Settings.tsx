import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Shield,
  Building2,
  Percent,
  Clock,
  Bot,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';

interface SettingsData {
  ordering_mode: 'semi-auto' | 'full-auto';
  stock_check_interval: number;
  default_vat_rate: number;
  company_name: string;
  company_ico: string;
  company_dic: string;
  company_address: string;
}

interface UserRecord {
  id: number;
  username: string;
  email: string;
  role: string;
}

export default function Settings() {
  const [settings, setSettings] = useState<SettingsData>({
    ordering_mode: 'semi-auto',
    stock_check_interval: 60,
    default_vat_rate: 21,
    company_name: '',
    company_ico: '',
    company_dic: '',
    company_address: '',
  });
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [message]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await api.get<SettingsData>('/settings');
      setSettings(data);

      const stored = localStorage.getItem('user');
      const user = stored ? JSON.parse(stored) : null;
      if (user?.role === 'admin') {
        setIsAdmin(true);
        try {
          const userList = await api.get<UserRecord[]>('/users');
          setUsers(userList);
        } catch {
          // no permission
        }
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Nepodařilo se načíst nastavení.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/settings', settings);
      setMessage({ type: 'success', text: 'Nastavení bylo úspěšně uloženo.' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Nepodařilo se uložit nastavení.' });
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-furiosa-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-furiosa-500/10">
            <SettingsIcon className="w-6 h-6 text-furiosa-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Nastavení</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Konfigurace systému</p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-furiosa-500 text-white font-medium text-sm hover:bg-furiosa-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Uložit nastavení
        </button>
      </div>

      {/* Toast */}
      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium ${
            message.type === 'success'
              ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-500/20'
              : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-500/20'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Ordering Mode */}
      <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="w-5 h-5 text-furiosa-500" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Režim objednávání
          </h2>
        </div>
        <div className="space-y-3">
          <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-furiosa-300 dark:hover:border-furiosa-500/40 cursor-pointer transition-colors">
            <input
              type="radio"
              name="ordering_mode"
              value="semi-auto"
              checked={settings.ordering_mode === 'semi-auto'}
              onChange={() => updateField('ordering_mode', 'semi-auto')}
              className="mt-0.5 text-furiosa-500 focus:ring-furiosa-500"
            />
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                Poloautomatický - vyžaduje potvrzení
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                AI navrhne objednávky, ale vyžaduje manuální schválení.
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-furiosa-300 dark:hover:border-furiosa-500/40 cursor-pointer transition-colors">
            <input
              type="radio"
              name="ordering_mode"
              value="full-auto"
              checked={settings.ordering_mode === 'full-auto'}
              onChange={() => updateField('ordering_mode', 'full-auto')}
              className="mt-0.5 text-furiosa-500 focus:ring-furiosa-500"
            />
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                Plně automatický - AI objednává sám
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                AI automaticky vytvoří a odešle objednávky bez nutnosti potvrzení.
              </p>
            </div>
          </label>
        </div>
      </section>

      {/* Interval & VAT */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-furiosa-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Frekvence kontroly skladu
            </h2>
          </div>
          <div>
            <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">
              Interval (minuty)
            </label>
            <input
              type="number"
              min={1}
              value={settings.stock_check_interval}
              onChange={(e) => updateField('stock_check_interval', Number(e.target.value))}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Percent className="w-5 h-5 text-furiosa-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Výchozí sazba DPH
            </h2>
          </div>
          <div>
            <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">
              Sazba (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={settings.default_vat_rate}
              onChange={(e) => updateField('default_vat_rate', Number(e.target.value))}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
            />
          </div>
        </section>
      </div>

      {/* Company Info */}
      <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="w-5 h-5 text-furiosa-500" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Údaje společnosti
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">
              Název společnosti
            </label>
            <input
              type="text"
              value={settings.company_name}
              onChange={(e) => updateField('company_name', e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">IČO</label>
            <input
              type="text"
              value={settings.company_ico}
              onChange={(e) => updateField('company_ico', e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">DIČ</label>
            <input
              type="text"
              value={settings.company_dic}
              onChange={(e) => updateField('company_dic', e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">Adresa</label>
            <input
              type="text"
              value={settings.company_address}
              onChange={(e) => updateField('company_address', e.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
            />
          </div>
        </div>
      </section>

      {/* User Management */}
      {isAdmin && (
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-furiosa-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Správa uživatelů
            </h2>
          </div>
          {users.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Žádní uživatelé k zobrazení.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-2.5 px-3 text-gray-500 dark:text-gray-400 font-medium">
                      Uživatel
                    </th>
                    <th className="text-left py-2.5 px-3 text-gray-500 dark:text-gray-400 font-medium">
                      E-mail
                    </th>
                    <th className="text-left py-2.5 px-3 text-gray-500 dark:text-gray-400 font-medium">
                      Role
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr
                      key={u.id}
                      className="border-b border-gray-100 dark:border-gray-700/50 last:border-0"
                    >
                      <td className="py-2.5 px-3 text-gray-900 dark:text-white font-medium">
                        {u.username}
                      </td>
                      <td className="py-2.5 px-3 text-gray-600 dark:text-gray-400">{u.email}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.role === 'admin'
                              ? 'bg-furiosa-100 text-furiosa-700 dark:bg-furiosa-500/20 dark:text-furiosa-400'
                              : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
