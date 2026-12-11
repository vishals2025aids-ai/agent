import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

export default function Versions() {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/analytics/versions')
      .then((d) => setVersions(d.versions || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Version Comparison</h1>
        <p className="text-sm text-zinc-400 mt-1">Compare success rates, latency, and failure counts across agent versions.</p>
      </div>

      {loading ? (
        <div className="text-sm text-zinc-400">Loading version metrics...</div>
      ) : versions.length === 0 ? (
        <div className="bg-[#111114] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-500">
          No version data yet. Run tests against your agents to compare versions.
        </div>
      ) : (
        <div className="bg-[#111114] border border-zinc-800/80 rounded-xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-900/60 text-xs text-zinc-400 border-b border-zinc-800">
              <tr>
                <th className="px-4 py-3 font-medium">Agent</th>
                <th className="px-4 py-3 font-medium">Version</th>
                <th className="px-4 py-3 font-medium">Runs</th>
                <th className="px-4 py-3 font-medium">Success Rate</th>
                <th className="px-4 py-3 font-medium">Avg Latency</th>
                <th className="px-4 py-3 font-medium">Avg Score</th>
                <th className="px-4 py-3 font-medium">Failures</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {versions.map((v, i) => (
                <tr key={i} className="hover:bg-zinc-900/30">
                  <td className="px-4 py-3 text-white font-medium">{v.agentName}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 text-xs rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                      {v.version}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{v.totalRuns}</td>
                  <td className="px-4 py-3 text-emerald-400 font-medium">{v.successRate}%</td>
                  <td className="px-4 py-3 text-zinc-300">{v.avgLatencyMs} ms</td>
                  <td className="px-4 py-3 text-zinc-200">{v.avgScore}/100</td>
                  <td className="px-4 py-3 text-rose-400">{v.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
