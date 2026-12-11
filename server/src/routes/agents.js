const express = require('express');
const Agent = require('../models/Agent');
const TestCase = require('../models/TestCase');
const Execution = require('../models/Execution');
const { protect } = require('../middleware/auth');
const { validateAgentUrl } = require('../utils/ssrfGuard');
const { callAgent } = require('../services/agentClient');

const router = express.Router();
router.use(protect);

function sanitizeAgent(agent) {
  const obj = agent.toObject ? agent.toObject() : { ...agent };
  if (obj.authConfig?.token) {
    obj.authConfig = {
      ...obj.authConfig,
      token: '••••••••',
      hasToken: true,
    };
  }
  return obj;
}

// GET /api/agents
router.get('/', async (req, res) => {
  try {
    const agents = await Agent.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json({ agents: agents.map(sanitizeAgent) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/agents
router.post('/', async (req, res) => {
  try {
    const { name, description, endpointUrl, method, authType, authConfig, headers, inputField, responsePath, version, timeoutMs } = req.body;
    if (!name || !endpointUrl) {
      return res.status(400).json({ error: 'Agent name and endpointUrl are required' });
    }

    await validateAgentUrl(endpointUrl);

    const agent = await Agent.create({
      userId: req.user._id,
      name,
      description,
      endpointUrl,
      method,
      authType,
      authConfig,
      headers,
      inputField,
      responsePath,
      version: version || 'v1.0.0',
      timeoutMs,
    });

    res.status(201).json({ agent: sanitizeAgent(agent) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/agents/:id
router.put('/:id', async (req, res) => {
  try {
    const agent = await Agent.findOne({ _id: req.params.id, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    if (req.body.endpointUrl) {
      await validateAgentUrl(req.body.endpointUrl);
    }

    const updatable = ['name', 'description', 'endpointUrl', 'method', 'authType', 'headers', 'inputField', 'responsePath', 'version', 'timeoutMs'];
    for (const key of updatable) {
      if (req.body[key] !== undefined) agent[key] = req.body[key];
    }

    if (req.body.authConfig) {
      agent.authConfig = {
        headerName: req.body.authConfig.headerName ?? agent.authConfig?.headerName ?? 'X-API-Key',
        token:
          req.body.authConfig.token && req.body.authConfig.token !== '••••••••'
            ? req.body.authConfig.token
            : agent.authConfig?.token || '',
      };
    }

    await agent.save();
    res.json({ agent: sanitizeAgent(agent) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/agents/:id
router.delete('/:id', async (req, res) => {
  try {
    const agent = await Agent.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    await TestCase.deleteMany({ agentId: agent._id, userId: req.user._id });
    await Execution.deleteMany({ agentId: agent._id, userId: req.user._id });

    res.json({ message: 'Agent and associated tests/executions deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/agents/:id/test-connection
router.post('/:id/test-connection', async (req, res) => {
  try {
    const agent = await Agent.findOne({ _id: req.params.id, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const probeInput = req.body?.input || 'ping';
    const result = await callAgent(agent, probeInput);

    agent.lastTestedAt = new Date();
    agent.lastStatus = result.ok ? 'healthy' : 'error';
    await agent.save();

    res.json({
      ok: result.ok,
      httpStatus: result.httpStatus,
      latencyMs: result.latencyMs,
      actualResponse: result.actualResponse,
      errorMessage: result.errorMessage,
      agent: sanitizeAgent(agent),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
