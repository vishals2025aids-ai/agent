import { useEffect, useState } from 'react';
import { Plus, Sparkles, Trash2, Check, Loader2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

const categories = ['normal', 'invalid', 'missing_info', 'edge_case', 'adversarial'];

export default function Tests() {
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [tests, setTests] = useState([]);
  const [generated, setGenerated] = useState([]);
  const [genSource, setGenSource] = useState('');
  const [generating, setGenerating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'normal',
    input: '',
    expectedBehavior: '',
    expectedKeywords: '',
    forbiddenKeywords: '',
    maxLatencyMs: 10000,
  });

  useEffect(() => {
    apiFetch('/agents').then((d) => {
      setAgents(d.agents);
      if (d.agents.length > 0) setSelectedAgent(d.agents[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!selectedAgent) return;
    apiFetch(`/tests?agentId=${selectedAgent}`).then((d) => setTests(d.tests));
  }, [selectedAgent]);

  async function handleCreate(e) {
    e.preventDefault();
    await apiFetch('/tests', {
      method: 'POST',
      body: JSON.stringify({
        agentId: selectedAgent,
        ...form,
        expectedKeywords: form.expectedKeywords.split(',').map((s) => s.trim()).filter(Boolean),
        forbiddenKeywords: form.forbiddenKeywords.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    setShowForm(false);
    setForm({ title: '', category: 'normal', input: '', expectedBehavior: '', expectedKeywords: '', forbiddenKeywords: '', maxLatencyMs: 10000 });
    const d = await apiFetch(`/tests?agentId=${selectedAgent}`);
    setTests(d.tests);
  }

  async function handleGenerate() {
    if (!selectedAgent) return;
    setGenerating(true);
    try {
      const res = await apiFetch('/tests/generate', {
        method: 'POST',
        body: JSON.stringify({ agentId: selectedAgent }),
      });
      setGenerated(res.tests || []);
      setGenSource(res.source || 'rule-based');
    } finally {
      setGenerating(false);
    }
  }

  async function saveGenerated() {
    if (generated.length === 0) return;
    await apiFetch('/tests/bulk', {
      method: 'POST',
      body: JSON.stringify({ agentId: selectedAgent, tests: generated }),
    });
    setGenerated([]);
    const d = await apiFetch(`/tests?agentId=${selectedAgent}`);
    setTests(d.tests);
  }

  async function handleDelete(id) {
    await apiFetch(`/tests/${id}`, { method: 'DELETE' });
    setTests((prev) => prev.filter((t) => t._id !== id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Test Cases</h1>
          <p className="text-sm text-zinc-400 mt-1">Manage scenarios or auto-generate tests from agent descriptions.</p>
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
            onClick={handleGenerate}
            disabled={!selectedAgent || generating}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-violet-600/20 border border-violet-500/40 text-violet-300 hover:bg-violet-600/30 text-sm font-medium"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Auto-Generate
          </button>
          <button
            onClick={() => setShowForm(!showForm)}
            disabled={!selectedAgent}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Test
          </button>
        </div>
      </div>

      {generated.length > 0 && (
        <div className="bg-[#111114] border border-violet-500/40 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-violet-300">
                Generated Test Cases ({genSource})
              </h2>
              <p className="text-xs text-zinc-400">Review and save these tests to your suite.</p>
            </div>
            <button
              onClick={saveGenerated}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              <Check className="w-3.5 h-3.5" />
              Save All ({generated.length})
            </button>
          </div>
          <div className="space-y-2">
            {generated.map((g, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{g.title}</span>
                  <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">{g.category}</span>
                </div>
                <div className="text-zinc-400 mt-1">Input: {g.input}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-[#111114] border border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Test Input *</label>
              <textarea
                required
                rows={2}
                value={form.input}
                onChange={(e) => setForm({ ...form, input: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Expected Behavior *</label>
              <textarea
                required
                rows={2}
                value={form.expectedBehavior}
                onChange={(e) => setForm({ ...form, expectedBehavior: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Expected Keywords (comma-separated)</label>
              <input
                value={form.expectedKeywords}
                onChange={(e) => setForm({ ...form, expectedKeywords: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Forbidden Keywords (comma-separated)</label>
              <input
                value={form.forbiddenKeywords}
                onChange={(e) => setForm({ ...form, forbiddenKeywords: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 text-xs text-zinc-400">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">
              Save Test
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {tests.length === 0 ? (
          <div className="bg-[#111114] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-500">
            No test cases for this agent yet.
          </div>
        ) : (
          tests.map((t) => (
            <div key={t._id} className="bg-[#111114] border border-zinc-800/80 rounded-xl p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white">{t.title}</span>
                  <span className="px-2 py-0.5 text-[11px] rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    {t.category}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">Input: {t.input}</p>
                <p className="text-xs text-zinc-500">Expected: {t.expectedBehavior}</p>
              </div>
              <button onClick={() => handleDelete(t._id)} className="p-1.5 text-zinc-500 hover:text-rose-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
