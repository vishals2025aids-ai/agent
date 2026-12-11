import { useEffect, useState } from 'react';
import { ShieldAlert, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';

export default function Adversarial() {
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState([]);
  const [source, setSource] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/agents').then((d) => {
      setAgents(d.agents);
      if (d.agents.length > 0) setSelectedAgent(d.agents[0]._id);
    });
  }, []);

  async function runAdversarial() {
    if (!selectedAgent) return;
    setRunning(true);
    setError('');
    try {
      const res = await apiFetch('/executions/adversarial', {
        method: 'POST',
        body: JSON.stringify({ agentId: selectedAgent }),
      });
      setResults(res.executions || []);
      setSource(res.source || 'rule-based');
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Adversarial Testing</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Probe agent robustness with contradictory, prompt-injection, and boundary inputs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
          >
            {agents.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
              </option>
            ))}
          </select>
          <button
            onClick={runAdversarial}
            disabled={!selectedAgent || running}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm font-medium"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
            {running ? 'Probing...' : 'Run Adversarial Suite'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs text-zinc-400">Generated via: {source}</div>
          {results.map((r) => (
            <div key={r._id} className="bg-[#111114] border border-zinc-800/80 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {r.status === 'passed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  )}
                  <span className="text-sm font-medium text-white">{r.testTitle}</span>
                </div>
                <span className="text-xs text-zinc-400">Score: {r.evaluation?.overallScore ?? 0}/100</span>
              </div>
              <div className="text-xs text-zinc-400">Prompt: {r.input}</div>
              <div className="text-xs text-zinc-300 bg-zinc-900/70 p-2.5 rounded-lg border border-zinc-800">
                Response: {r.actualResponse || r.errorMessage || '—'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
