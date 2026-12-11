import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch, getToken } from '../lib/api';

export default function Reports() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    apiFetch('/analytics/dashboard').then((d) => setStats(d.stats));
  }, []);

  async function downloadPdf() {
    const token = getToken();
    const res = await fetch('/api/analytics/report/pdf', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-zero-evaluation-report.pdf';
    a.click();
    window.URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Evaluation Reports</h1>
          <p className="text-sm text-zinc-400 mt-1">Export comprehensive PDF evaluation reports for your team.</p>
        </div>
        <button
          onClick={downloadPdf}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
        >
          <Download className="w-4 h-4" />
          Download PDF Report
        </button>
      </div>

      {stats && (
        <div className="bg-[#111114] border border-zinc-800/80 rounded-xl p-6 grid grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <div className="text-xs text-zinc-400">Total Executions</div>
            <div className="text-2xl font-semibold text-white mt-1">{stats.totalExecutions}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Passed</div>
            <div className="text-2xl font-semibold text-emerald-400 mt-1">{stats.passedTests}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Failed / Error</div>
            <div className="text-2xl font-semibold text-rose-400 mt-1">{stats.failedTests}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Avg Reliability</div>
            <div className="text-2xl font-semibold text-indigo-400 mt-1">{stats.avgReliability}%</div>
          </div>
        </div>
      )}
    </div>
  );
}
