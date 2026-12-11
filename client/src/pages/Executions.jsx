import { useEffect, useState } from 'react';
import { Play, Loader2, CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function Executions() {
  const { socket } = useAuth();
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [executions, setExecutions] = useState([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [error, setError] = useState('');

  async function loadExecutions() {
    const d = await apiFetch('/executions?limit=50');
    setExecutions(d.executions);
  }

  useEffect(() => {
    apiFetch('/agents').then((d) => {
      setAgents(d.agents);
      if (d.agents.length > 0) setSelectedAgent(d.agents[0]._id);
    });
    loadExecutions();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onStart = (data) => setProgress({ completed: 0, total: data.total });
    const onProg = (data) => {
      setProgress({ completed: data.completed, total: data.total });
      setExecutions((prev) => [data.execution, ...prev]);
    };
    const onDone = () => {
      setRunning(false);
      setProgress(null);
    };
    socket.on('execution:start', onStart);
    socket.on('execution:progress', onProg);
    socket.on('execution:complete', onDone);
    return () => {
      socket.off('execution:start', onStart);
      socket.off('execution:progress', onProg);
      socket.off('execution:complete', onDone);
    };
  }, [socket]);

  async function handleRun() {
    if (!selectedAgent) return;
    setError('');
    setRunning(true);
    try {
      await apiFetch('/executions/run', {
        method: 'POST',
        body: JSON.stringify({ agentId: selectedAgent }),
      });
    } catch (err) {
      setError(err.message);
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Test Executions</h1>
          <p className="text-sm text-zinc-400 mt-1">Run test suites, monitor real-time progress, and inspect root cause analysis.</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
          >
            {agents.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name} ({a.version})
              </option>
            ))}
          </select>
          <button
            onClick={handleRun}
            disabled={!selectedAgent || running}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? 'Running...' : 'Run All Tests'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>
      )}

      {progress && (
        <div className="bg-[#111114] border border-indigo-500/40 rounded-xl p-4">
          <div className="flex justify-between text-xs text-indigo-300 mb-2">
            <span>Executing test suite...</span>
            <span>
              {progress.completed} / {progress.total}
            </span>
          </div>
          <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 transition-all"
              style={{ width: `${Math.round((progress.completed / Math.max(1, progress.total)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="space-y-3">
        {executions.length === 0 ? (
          <div className="bg-[#111114] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-500">
            No executions yet. Select an agent and click "Run All Tests".
          </div>
        ) : (
          executions.map((ex) => {
            const isExpanded = expandedId === ex._id;
            return (
              <div key={ex._id} className="bg-[#111114] border border-zinc-800/80 rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : ex._id)}
                  className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-zinc-900/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {ex.status === 'passed' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : ex.status === 'failed' ? (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">
                        {ex.testTitle} <span className="text-zinc-500 font-normal">• {ex.agentName} ({ex.agentVersion})</span>
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        Score: {ex.evaluation?.overallScore ?? 0}/100 • {ex.latencyMs}ms • {ex.category}
                      </div>
                    </div>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
                </button>

                {isExpanded && (
                  <div className="p-4 pt-0 border-t border-zinc-800/80 space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                      <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
                        <div className="text-zinc-400 font-medium mb-1">Input</div>
                        <div className="text-zinc-200 whitespace-pre-wrap">{ex.input}</div>
                      </div>
                      <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
                        <div className="text-zinc-400 font-medium mb-1">Actual Response</div>
                        <div className="text-zinc-200 whitespace-pre-wrap">{ex.actualResponse || ex.errorMessage || '—'}</div>
                      </div>
                    </div>

                    {/* 6-Dimension AI Evaluation */}
                    <div>
                      <div className="text-zinc-300 font-medium mb-2">
                        AI Evaluation ({ex.evaluation?.evaluatedBy}) — {ex.evaluation?.summary}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                        {[
                          ['Task Success', ex.evaluation?.taskSuccess],
                          ['Correctness', ex.evaluation?.responseCorrectness],
                          ['Instructions', ex.evaluation?.instructionFollowing],
                          ['Speed', ex.evaluation?.executionTimeScore],
                          ['Tool Efficiency', ex.evaluation?.toolEfficiency],
                          ['Consistency', ex.evaluation?.behaviouralConsistency],
                        ].map(([label, val]) => (
                          <div key={label} className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                            <div className="text-[11px] text-zinc-400">{label}</div>
                            <div className="text-sm font-semibold text-white mt-0.5">{val ?? 0}%</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Behaviour Analysis */}
                    {ex.behaviourAnalysis?.anomalies?.length > 0 && (
                      <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">
                        <div className="font-medium mb-1">Behavioural Anomalies</div>
                        <ul className="list-disc list-inside space-y-0.5">
                          {ex.behaviourAnalysis.anomalies.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Root Cause Analysis */}
                    {ex.rootCause?.confirmedFailure && (
                      <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 space-y-2">
                        <div className="font-medium text-rose-300">
                          Confirmed Failure: {ex.rootCause.confirmedFailure}
                        </div>
                        {ex.rootCause.possibleCauses?.length > 0 && (
                          <div className="text-zinc-300">
                            <span className="text-zinc-400">Possible Causes:</span> {ex.rootCause.possibleCauses.join('; ')}
                          </div>
                        )}
                        {ex.rootCause.debuggingSteps?.length > 0 && (
                          <div className="text-zinc-300">
                            <span className="text-zinc-400">Debugging Steps:</span> {ex.rootCause.debuggingSteps.join('; ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
