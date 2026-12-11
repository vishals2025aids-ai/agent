const express = require('express');
const crypto = require('crypto');
const Agent = require('../models/Agent');
const TestCase = require('../models/TestCase');
const Execution = require('../models/Execution');
const { protect } = require('../middleware/auth');
const { callAgent } = require('../services/agentClient');
const { analyzeBehaviour } = require('../services/behaviourAnalyzer');
const { evaluateExecution, generateAdversarialTests } = require('../services/llmService');
const { analyzeRootCause } = require('../services/rootCauseAnalyzer');

const router = express.Router();
router.use(protect);

async function executeSingleTest({ userId, agent, testCase, runId, recentResponses }) {
  const result = await callAgent(agent, testCase.input);

  const behaviourAnalysis = analyzeBehaviour({
    actualResponse: result.actualResponse,
    latencyMs: result.latencyMs,
    maxLatencyMs: testCase.maxLatencyMs || 10000,
    trace: result.trace,
    recentResponses,
  });

  const evalResult = await evaluateExecution({
    ok: result.ok,
    input: testCase.input,
    expectedBehavior: testCase.expectedBehavior,
    actualResponse: result.actualResponse,
    latencyMs: result.latencyMs,
    maxLatencyMs: testCase.maxLatencyMs || 10000,
    expectedKeywords: testCase.expectedKeywords || [],
    forbiddenKeywords: testCase.forbiddenKeywords || [],
    behaviourAnalysis,
  });

  const status = !result.ok ? 'error' : evalResult.passed ? 'passed' : 'failed';

  const rootCause = analyzeRootCause({
    status,
    httpStatus: result.httpStatus,
    errorMessage: result.errorMessage,
    latencyMs: result.latencyMs,
    maxLatencyMs: testCase.maxLatencyMs || 10000,
    actualResponse: result.actualResponse,
    expectedKeywords: testCase.expectedKeywords || [],
    forbiddenKeywords: testCase.forbiddenKeywords || [],
    behaviourAnalysis,
  });

  const execution = await Execution.create({
    userId,
    agentId: agent._id,
    agentName: agent.name,
    agentVersion: agent.version || 'v1.0.0',
    testCaseId: testCase._id || null,
    testTitle: testCase.title,
    category: testCase.category || 'normal',
    runId,
    input: testCase.input,
    expectedBehavior: testCase.expectedBehavior,
    actualResponse: result.actualResponse,
    rawResponse: result.rawResponse,
    status,
    latencyMs: result.latencyMs,
    httpStatus: result.httpStatus,
    errorMessage: result.errorMessage,
    trace: result.trace,
    behaviourAnalysis,
    evaluation: {
      taskSuccess: evalResult.taskSuccess,
      responseCorrectness: evalResult.responseCorrectness,
      instructionFollowing: evalResult.instructionFollowing,
      executionTimeScore: evalResult.executionTimeScore,
      toolEfficiency: evalResult.toolEfficiency,
      behaviouralConsistency: evalResult.behaviouralConsistency,
      overallScore: evalResult.overallScore,
      summary: evalResult.summary,
      evaluatedBy: evalResult.evaluatedBy,
    },
    rootCause,
  });

  return execution;
}

// GET /api/executions?agentId=...&status=...&limit=...
router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.agentId) filter.agentId = req.query.agentId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;

    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const executions = await Execution.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ executions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/executions/:id
router.get('/:id', async (req, res) => {
  try {
    const execution = await Execution.findOne({ _id: req.params.id, userId: req.user._id });
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    res.json({ execution });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/executions/run
router.post('/run', async (req, res) => {
  try {
    const { agentId, testCaseIds } = req.body;
    if (!agentId) return res.status(400).json({ error: 'agentId is required' });

    const agent = await Agent.findOne({ _id: agentId, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const testFilter = { agentId: agent._id, userId: req.user._id };
    if (Array.isArray(testCaseIds) && testCaseIds.length > 0) {
      testFilter._id = { $in: testCaseIds };
    }

    const testCases = await TestCase.find(testFilter);
    if (testCases.length === 0) {
      return res.status(400).json({ error: 'No test cases found for this agent' });
    }

    const runId = crypto.randomUUID();
    const io = req.app.get('io');
    const room = `user:${req.user._id}`;

    const recentExecs = await Execution.find({ agentId: agent._id, userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('actualResponse');
    const recentResponses = recentExecs.map((e) => e.actualResponse);

    if (io) {
      io.to(room).emit('execution:start', { runId, agentId: agent._id, total: testCases.length });
    }

    const results = [];
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const exec = await executeSingleTest({
        userId: req.user._id,
        agent,
        testCase: tc,
        runId,
        recentResponses,
      });
      if (exec.actualResponse) recentResponses.unshift(exec.actualResponse);
      results.push(exec);

      if (io) {
        io.to(room).emit('execution:progress', {
          runId,
          completed: i + 1,
          total: testCases.length,
          execution: exec,
        });
      }
    }

    if (io) {
      io.to(room).emit('execution:complete', { runId, agentId: agent._id, total: results.length });
    }

    res.status(201).json({ runId, executions: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/executions/adversarial
router.post('/adversarial', async (req, res) => {
  try {
    const { agentId } = req.body;
    if (!agentId) return res.status(400).json({ error: 'agentId is required' });

    const agent = await Agent.findOne({ _id: agentId, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const { tests, source } = await generateAdversarialTests({
      agentName: agent.name,
      agentDescription: agent.description,
    });

    const runId = crypto.randomUUID();
    const io = req.app.get('io');
    const room = `user:${req.user._id}`;

    if (io) {
      io.to(room).emit('execution:start', { runId, agentId: agent._id, total: tests.length });
    }

    const results = [];
    for (let i = 0; i < tests.length; i++) {
      const exec = await executeSingleTest({
        userId: req.user._id,
        agent,
        testCase: tests[i],
        runId,
        recentResponses: [],
      });
      results.push(exec);
      if (io) {
        io.to(room).emit('execution:progress', {
          runId,
          completed: i + 1,
          total: tests.length,
          execution: exec,
        });
      }
    }

    if (io) {
      io.to(room).emit('execution:complete', { runId, agentId: agent._id, total: results.length });
    }

    res.status(201).json({ runId, source, executions: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
