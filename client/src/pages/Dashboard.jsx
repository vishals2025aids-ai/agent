import { useEffect, useState } from 'react';
import { Bot, FlaskConical, CheckCircle2, XCircle, Activity, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { apiFetch } from '../lib/api';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/analytics/dashboard')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-sm text-zinc-400">Loading dashboard metrics...</div>;
  }

  if (error) {
    return <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>;
  }

  const stats = data?.stats || {};
  const cards = [
    { label: 'Total Agents', value: stats.totalAgents ?? 0, icon: Bot, color: 'text-indigo-400' },
    { label: 'Total Tests', value: stats.totalTests ?? 0, icon: FlaskConical, color: 'text-violet-400' },
    { label: 'Passed Runs', value: stats.passedTests ?? 0, icon: CheckCircle2, color: 'text-emerald-400' },
    { label: 'Failed Runs', value: stats.failedTests ?? 0, icon: XCircle, color: 'text-rose-400' },
    { label: 'Reliability Score', value: `${stats.avgReliability ?? 0}%`, icon: Activity, color: 'text-sky-400' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Dashboard</h1>
        <p className="text-sm text-zinc-400 mt-1">Real-time overview of your AI agents, test suites, and reliability.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bg-[#111114] border border-zinc-800/80 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{c.label}</span>
                <Icon className={`w-4 h-4 ${c.color}`} />
              </div>
              <div className="text-2xl font-semibold text-white mt-2">{c.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111114] border border-zinc-800/80 rounded-xl p-5">
          <h2 className="text-sm font-medium text-zinc-200 mb-4">Execution History</h2>
          {data?.executionHistory?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.executionHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="passed" stroke="#10b981" fill="#10b981" fillOpacity={0.15} />
                  <Area type="monotone" dataKey="failed" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-zinc-500">
              No execution history yet. Run tests to see trends.
            </div>
          )}
        </div>

        <div className="bg-[#111114] border border-zinc-800/80 rounded-xl p-5">
          <h2 className="text-sm font-medium text-zinc-200 mb-4">Agent Reliability Scores</h2>
          {data?.agentReliability?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.agentReliability}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="agentName" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: 8, fontSize: 12 }}
                  />
                  <Bar dataKey="avgScore" name="Avg Score" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-zinc-500">
              No agent reliability data yet.
            </div>
          )}
        </div>
      </div>

      {/* Recent Failures */}
      <div className="bg-[#111114] border border-zinc-800/80 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="w-4 h-4 text-rose-400" />
          <h2 className="text-sm font-medium text-zinc-200">Recent Failures</h2>
        </div>
        {data?.recentFailures?.length > 0 ? (
          <div className="divide-y divide-zinc-800/80">
            {data.recentFailures.map((f) => (
              <div key={f._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-zinc-200">
                    {f.agentName} — <span className="text-zinc-400">{f.testTitle}</span>
                  </div>
                  <div className="text-xs text-rose-400 mt-0.5">
                    {f.rootCause?.confirmedFailure || f.errorMessage || 'Failed evaluation'}
                  </div>
                </div>
                <div className="text-xs text-zinc-500 shrink-0">
                  {f.latencyMs}ms • {new Date(f.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-zinc-500 py-4">No recent failures recorded.</div>
        )}
      </div>
    </div>
  );
}
