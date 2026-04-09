import React, { useState, useEffect, useCallback } from 'react';
import {
  Cog,
  Play,
  Pause,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';

interface WorkflowConfig {
  id: number;
  type: string;
  enabled: boolean;
  cron_expression: string;
  last_run: string | null;
  next_run: string | null;
  config: Record<string, any>;
}

interface WorkflowRun {
  id: number;
  type: string;
  status: 'running' | 'completed' | 'failed';
  started_at: string;
  completed_at: string | null;
  result: string | null;
  details: string | null;
}

interface AuditEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  ai_generated: boolean;
  created_at: string;
  details: string | null;
}

const typeLabels: Record<string, string> = {
  stock_analysis: 'Analýza skladu',
  auto_reorder: 'Automatické objednávky',
  daily_report: 'Denní report',
};

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleString('cs-CZ') : '—';

export default function Workflow() {
  const [configs, setConfigs] = useState<WorkflowConfig[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRun, setExpandedRun] = useState<number | null>(null);
  const [runningType, setRunningType] = useState<string | null>(null);
  const [editConfig, setEditConfig] = useState<WorkflowConfig | null>(null);
  const [editCron, setEditCron] = useState('');

  const fetchAll = useCallback(async () => {
    try {
      const [cfgs, rns, aud] = await Promise.all([
        api.get<WorkflowConfig[]>('/workflow/configs'),
        api.get<WorkflowRun[]>('/workflow/runs'),
        api.get<AuditEntry[]>('/ai/audit'),
      ]);
      setConfigs(cfgs);
      setRuns(rns);
      setAudit(aud);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30_000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const toggleEnabled = async (cfg: WorkflowConfig) => {
    try {
      await api.put(`/workflow/configs/${cfg.id}`, { enabled: !cfg.enabled });
      setConfigs((prev) =>
        prev.map((c) => (c.id === cfg.id ? { ...c, enabled: !c.enabled } : c))
      );
    } catch {
      // silent
    }
  };

  const runNow = async (type: string) => {
    setRunningType(type);
    try {
      await api.post(`/workflow/run/${type}`);
      await fetchAll();
    } catch {
      // silent
    } finally {
      setRunningType(null);
    }
  };

  const saveEditConfig = async () => {
    if (!editConfig) return;
    try {
      await api.put(`/workflow/configs/${editConfig.id}`, { cron_expression: editCron });
      setConfigs((prev) =>
        prev.map((c) => (c.id === editConfig.id ? { ...c, cron_expression: editCron } : c))
      );
      setEditConfig(null);
    } catch {
      // silent
    }
  };

  const statusBadge = (status: WorkflowRun['status']) => {
    const map = {
      running: {
        bg: 'bg-blue-100 dark:bg-blue-500/20',
        text: 'text-blue-700 dark:text-blue-400',
        label: 'Běží',
        icon: <Loader2 className="w-3 h-3 animate-spin" />,
      },
      completed: {
        bg: 'bg-green-100 dark:bg-green-500/20',
        text: 'text-green-700 dark:text-green-400',
        label: 'Dokončeno',
        icon: <CheckCircle className="w-3 h-3" />,
      },
      failed: {
        bg: 'bg-red-100 dark:bg-red-500/20',
        text: 'text-red-700 dark:text-red-400',
        label: 'Selhalo',
        icon: <XCircle className="w-3 h-3" />,
      },
    };
    const s = map[status];
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}
      >
        {s.icon}
        {s.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-furiosa-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-furiosa-500/10">
            <Cog className="w-6 h-6 text-furiosa-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Workflow</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Automatizace a historie běhů
            </p>
          </div>
        </div>
        <button
          onClick={fetchAll}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Obnovit
        </button>
      </div>

      {/* Workflow Configs */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Konfigurace procesů
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {configs.map((cfg) => (
            <div
              key={cfg.id}
              className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    {typeLabels[cfg.type] || cfg.type}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-mono">
                    {cfg.cron_expression}
                  </p>
                </div>
                <button
                  onClick={() => toggleEnabled(cfg)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    cfg.enabled ? 'bg-furiosa-500' : 'bg-gray-300 dark:bg-gray-600'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      cfg.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-1.5 text-xs text-gray-500 dark:text-gray-400 mb-4">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Poslední běh: {formatDate(cfg.last_run)}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Další běh: {formatDate(cfg.next_run)}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => runNow(cfg.type)}
                  disabled={runningType === cfg.type}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-furiosa-500 text-white text-xs font-medium hover:bg-furiosa-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {runningType === cfg.type ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  Spustit nyní
                </button>
                <button
                  onClick={() => {
                    setEditConfig(cfg);
                    setEditCron(cfg.cron_expression);
                  }}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  Upravit
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Modal */}
      {editConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Upravit konfiguraci: {typeLabels[editConfig.type] || editConfig.type}
            </h3>
            <div className="mb-4">
              <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1.5">
                CRON výraz
              </label>
              <input
                type="text"
                value={editCron}
                onChange={(e) => setEditCron(e.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3.5 py-2.5 text-sm font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-furiosa-500/50 focus:border-furiosa-500"
              />
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setEditConfig(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Zrušit
              </button>
              <button
                onClick={saveEditConfig}
                className="px-4 py-2 rounded-xl bg-furiosa-500 text-white text-sm font-medium hover:bg-furiosa-600 transition-colors"
              >
                Uložit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Run History */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Historie běhů
        </h2>
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                  <th className="text-left py-3 px-4 text-gray-500 dark:text-gray-400 font-medium">
                    Typ
                  </th>
                  <th className="text-left py-3 px-4 text-gray-500 dark:text-gray-400 font-medium">
                    Stav
                  </th>
                  <th className="text-left py-3 px-4 text-gray-500 dark:text-gray-400 font-medium">
                    Zahájeno
                  </th>
                  <th className="text-left py-3 px-4 text-gray-500 dark:text-gray-400 font-medium">
                    Dokončeno
                  </th>
                  <th className="text-left py-3 px-4 text-gray-500 dark:text-gray-400 font-medium">
                    Výsledek
                  </th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {runs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm"
                    >
                      Žádné záznamy
                    </td>
                  </tr>
                ) : (
                  runs.map((run) => (
                    <React.Fragment key={run.id}>
                      <tr
                        className="border-b border-gray-100 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer"
                        onClick={() =>
                          setExpandedRun(expandedRun === run.id ? null : run.id)
                        }
                      >
                        <td className="py-3 px-4 font-medium text-gray-900 dark:text-white">
                          {typeLabels[run.type] || run.type}
                        </td>
                        <td className="py-3 px-4">{statusBadge(run.status)}</td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {formatDate(run.started_at)}
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {formatDate(run.completed_at)}
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400 max-w-xs truncate">
                          {run.result || '—'}
                        </td>
                        <td className="py-3 px-2 text-gray-400">
                          {expandedRun === run.id ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </td>
                      </tr>
                      {expandedRun === run.id && (
                        <tr className="bg-gray-50 dark:bg-gray-800/30">
                          <td colSpan={6} className="px-4 py-4">
                            <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-mono text-xs bg-gray-100 dark:bg-gray-900 rounded-xl p-4">
                              {run.details || run.result || 'Žádné detaily'}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Audit Trail */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-5 h-5 text-furiosa-500" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Audit trail
          </h2>
        </div>
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
          {audit.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-6">
              Žádné záznamy
            </p>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-3 top-2 bottom-2 w-0.5 bg-gray-200 dark:bg-gray-700" />

              <div className="space-y-4">
                {audit.map((entry) => (
                  <div key={entry.id} className="relative flex gap-4 pl-8">
                    {/* Dot */}
                    <div
                      className={`absolute left-1.5 top-1.5 w-3 h-3 rounded-full border-2 border-white dark:border-gray-800 ${
                        entry.ai_generated
                          ? 'bg-furiosa-500'
                          : 'bg-gray-400 dark:bg-gray-500'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {entry.action}
                        </span>
                        {entry.ai_generated && (
                          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-furiosa-100 text-furiosa-700 dark:bg-furiosa-500/20 dark:text-furiosa-400">
                            <Bot className="w-3 h-3" />
                            AI
                          </span>
                        )}
                        {entry.entity_type && (
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {entry.entity_type}
                            {entry.entity_id ? ` #${entry.entity_id}` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 dark:text-gray-500">
                        {formatDate(entry.created_at)}
                      </p>
                      {entry.details && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {entry.details}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
