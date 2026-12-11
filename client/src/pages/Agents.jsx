import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, Wifi, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

const emptyForm = {
  name: '',
  description: '',
  endpointUrl: '',
  method: 'POST',
  authType: 'none',
  authConfig: { headerName: 'X-API-Key', token: '' },
  inputField: 'input',
  responsePath: '',
  version: 'v1.0.0',
  timeoutMs: 15000,
};

export default function Agents() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [testingId, setTestingId] = useState(null);
  const [probeResult, setProbeResult] = useState(null);

  async function loadAgents() {
    try {
      const data = await apiFetch('/agents');
      setAgents(data.agents);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAgents();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await apiFetch(`/agents/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await apiFetch('/agents', { method: 'POST', body: JSON.stringify(form) });
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadAgents();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(agent) {
    setEditingId(agent._id);
    setForm({
      name: agent.name,
      description: agent.description || '',
      endpointUrl: agent.endpointUrl,
      method: agent.method || 'POST',
      authType: agent.authType || 'none',
      authConfig: {
        headerName: agent.authConfig?.headerName || 'X-API-Key',
        token: agent.authConfig?.token || '',
      },
      inputField: agent.inputField || 'input',
      responsePath: agent.responsePath || '',
      version: agent.version || 'v1.0.0',
      timeoutMs: agent.timeoutMs || 15000,
    });
    setShowForm(true);
  }

  async function handleDelete(id) {
    if (!confirm('Delete this agent and all its tests/executions?')) return;
    await apiFetch(`/agents/${id}`, { method: 'DELETE' });
    await loadAgents();
  }

  async function handleTestConnection(id) {
    setTestingId(id);
    setProbeResult(null);
    try {
      const res = await apiFetch(`/agents/${id}/test-connection`, {
        method: 'POST',
        body: JSON.stringify({ input: 'Hello, are you online?' }),
      });
      setProbeResult({ id, ...res });
      await loadAgents();
    } catch (err) {
      setProbeResult({ id, ok: false, errorMessage: err.message });
    } finally {
      setTestingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Agents</h1>
          <p className="text-sm text-zinc-400 mt-1">Register external AI agent endpoints and configure authentication.</p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
            setShowForm(!showForm);
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Register Agent
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-[#111114] border border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-medium text-white">{editingId ? 'Edit Agent' : 'Register New Agent'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Agent Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Customer Support Bot"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Version</label>
              <input
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="v1.0.0"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Endpoint URL *</label>
              <input
                required
                type="url"
                value={form.endpointUrl}
                onChange={(e) => setForm({ ...form, endpointUrl: e.target.value })}
                placeholder="https://api.example.com/v1/agent"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what this agent does (used for automated test generation)..."
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">HTTP Method</label>
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PUT">PUT</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Authentication</label>
              <select
                value={form.authType}
                onChange={(e) => setForm({ ...form, authType: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              >
                <option value="none">None</option>
                <option value="bearer">Bearer Token</option>
                <option value="api_key">API Key Header</option>
                <option value="basic">Basic Auth</option>
              </select>
            </div>
            {form.authType !== 'none' && (
              <>
                {form.authType === 'api_key' && (
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Header Name</label>
                    <input
                      value={form.authConfig.headerName}
                      onChange={(e) =>
                        setForm({ ...form, authConfig: { ...form.authConfig, headerName: e.target.value } })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Token / Key</label>
                  <input
                    type="password"
                    value={form.authConfig.token}
                    onChange={(e) =>
                      setForm({ ...form, authConfig: { ...form.authConfig, token: e.target.value } })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Request Input Field</label>
              <input
                value={form.inputField}
                onChange={(e) => setForm({ ...form, inputField: e.target.value })}
                placeholder="input"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Response JSON Path (optional)</label>
              <input
                value={form.responsePath}
                onChange={(e) => setForm({ ...form, responsePath: e.target.value })}
                placeholder="e.g. choices.0.message.content"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-zinc-700 text-zinc-300 text-sm hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium">
              {editingId ? 'Save Changes' : 'Create Agent'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-sm text-zinc-400">Loading agents...</div>
      ) : agents.length === 0 ? (
        <div className="bg-[#111114] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-500">
          No agents registered yet. Click "Register Agent" to connect your first AI agent.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agents.map((agent) => (
            <div key={agent._id} className="bg-[#111114] border border-zinc-800/80 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-medium text-white">{agent.name}</h3>
                      <span className="px-2 py-0.5 text-[11px] rounded-full bg-zinc-800 text-zinc-300">{agent.version}</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 break-all">{agent.method} {agent.endpointUrl}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] rounded-full border ${
                      agent.lastStatus === 'healthy'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : agent.lastStatus === 'error'
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    }`}
                  >
                    {agent.lastStatus}
                  </span>
                </div>
                {agent.description && <p className="text-xs text-zinc-400 mt-3 line-clamp-2">{agent.description}</p>}
              </div>

              {probeResult?.id === agent._id && (
                <div
                  className={`p-2.5 rounded-lg text-xs border ${
                    probeResult.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-medium">
                    {probeResult.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {probeResult.ok ? `Connected (${probeResult.latencyMs}ms)` : probeResult.errorMessage}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-zinc-800/80">
                <button
                  onClick={() => handleTestConnection(agent._id)}
                  disabled={testingId === agent._id}
                  className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  {testingId === agent._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wifi className="w-3.5 h-3.5" />}
                  Test Connection
                </button>
                <div className="flex items-center gap-2">
                  <button onClick={() => startEdit(agent)} className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(agent._id)} className="p-1.5 text-zinc-400 hover:text-rose-400 rounded-lg hover:bg-zinc-800">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
