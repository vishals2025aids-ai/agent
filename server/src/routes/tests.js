const express = require('express');
const TestCase = require('../models/TestCase');
const Agent = require('../models/Agent');
const { protect } = require('../middleware/auth');
const { generateTests } = require('../services/llmService');

const router = express.Router();
router.use(protect);

// GET /api/tests?agentId=...&category=...
router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.agentId) filter.agentId = req.query.agentId;
    if (req.query.category) filter.category = req.query.category;

    const tests = await TestCase.find(filter).sort({ createdAt: -1 });
    res.json({ tests });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tests
router.post('/', async (req, res) => {
  try {
    const { agentId, title, description, category, input, expectedBehavior, expectedKeywords, forbiddenKeywords, maxLatencyMs } = req.body;
    if (!agentId || !title || !input || !expectedBehavior) {
      return res.status(400).json({ error: 'agentId, title, input, and expectedBehavior are required' });
    }

    const agent = await Agent.findOne({ _id: agentId, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const test = await TestCase.create({
      userId: req.user._id,
      agentId,
      title,
      description,
      category: category || 'normal',
      input,
      expectedBehavior,
      expectedKeywords: expectedKeywords || [],
      forbiddenKeywords: forbiddenKeywords || [],
      maxLatencyMs: maxLatencyMs || 10000,
    });

    res.status(201).json({ test });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/tests/:id
router.put('/:id', async (req, res) => {
  try {
    const test = await TestCase.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!test) return res.status(404).json({ error: 'Test case not found' });
    res.json({ test });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/tests/:id
router.delete('/:id', async (req, res) => {
  try {
    const test = await TestCase.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!test) return res.status(404).json({ error: 'Test case not found' });
    res.json({ message: 'Test case deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tests/generate
router.post('/generate', async (req, res) => {
  try {
    const { agentId } = req.body;
    if (!agentId) return res.status(400).json({ error: 'agentId is required' });

    const agent = await Agent.findOne({ _id: agentId, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const generated = await generateTests({
      agentName: agent.name,
      agentDescription: agent.description,
    });

    res.json(generated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tests/bulk
router.post('/bulk', async (req, res) => {
  try {
    const { agentId, tests } = req.body;
    if (!agentId || !Array.isArray(tests) || tests.length === 0) {
      return res.status(400).json({ error: 'agentId and non-empty tests array are required' });
    }

    const agent = await Agent.findOne({ _id: agentId, userId: req.user._id });
    if (!agent) return res.status(404).json({ error: 'Agent not found' });

    const docs = tests.map((t) => ({
      userId: req.user._id,
      agentId,
      title: t.title,
      description: t.description || '',
      category: t.category || 'normal',
      input: t.input,
      expectedBehavior: t.expectedBehavior,
      expectedKeywords: t.expectedKeywords || [],
      forbiddenKeywords: t.forbiddenKeywords || [],
      maxLatencyMs: t.maxLatencyMs || 10000,
      isGenerated: true,
    }));

    const created = await TestCase.insertMany(docs);
    res.status(201).json({ tests: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
