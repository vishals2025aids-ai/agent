const express = require('express');
const PDFDocument = require('pdfkit');
const Agent = require('../models/Agent');
const TestCase = require('../models/TestCase');
const Execution = require('../models/Execution');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/analytics/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const userId = req.user._id;
    const [totalAgents, totalTests, executions] = await Promise.all([
      Agent.countDocuments({ userId }),
      TestCase.countDocuments({ userId }),
      Execution.find({ userId }).sort({ createdAt: -1 }).limit(200),
    ]);

    const passedTests = executions.filter((e) => e.status === 'passed').length;
    const failedTests = executions.filter((e) => e.status === 'failed' || e.status === 'error').length;
    const totalExecutions = executions.length;

    const avgReliability =
      totalExecutions > 0
        ? Math.round(executions.reduce((sum, e) => sum + (e.evaluation?.overallScore || 0), 0) / totalExecutions)
        : 0;

    // Group execution history by date (YYYY-MM-DD)
    const historyMap = new Map();
    for (const exec of [...executions].reverse()) {
      const date = exec.createdAt.toISOString().slice(0, 10);
      if (!historyMap.has(date)) {
        historyMap.set(date, { date, passed: 0, failed: 0, total: 0 });
      }
      const entry = historyMap.get(date);
      entry.total += 1;
      if (exec.status === 'passed') entry.passed += 1;
      else entry.failed += 1;
    }

    // Per-agent reliability scores
    const agentMap = new Map();
    for (const exec of executions) {
      const key = String(exec.agentId);
      if (!agentMap.has(key)) {
        agentMap.set(key, {
          agentId: key,
          agentName: exec.agentName || 'Agent',
          total: 0,
          passed: 0,
          scoreSum: 0,
        });
      }
      const a = agentMap.get(key);
      a.total += 1;
      if (exec.status === 'passed') a.passed += 1;
      a.scoreSum += exec.evaluation?.overallScore || 0;
    }

    const agentReliability = Array.from(agentMap.values()).map((a) => ({
      agentId: a.agentId,
      agentName: a.agentName,
      passRate: a.total > 0 ? Math.round((a.passed / a.total) * 100) : 0,
      avgScore: a.total > 0 ? Math.round(a.scoreSum / a.total) : 0,
      totalRuns: a.total,
    }));

    const recentFailures = executions
      .filter((e) => e.status === 'failed' || e.status === 'error')
      .slice(0, 8);

    res.json({
      stats: {
        totalAgents,
        totalTests,
        totalExecutions,
        passedTests,
        failedTests,
        avgReliability,
      },
      executionHistory: Array.from(historyMap.values()),
      agentReliability,
      recentFailures,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/versions?agentId=...
router.get('/versions', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.agentId) filter.agentId = req.query.agentId;

    const executions = await Execution.find(filter).sort({ createdAt: -1 });
    const versionMap = new Map();

    for (const exec of executions) {
      const ver = exec.agentVersion || 'v1.0.0';
      const key = `${exec.agentName || 'Agent'}::${ver}`;
      if (!versionMap.has(key)) {
        versionMap.set(key, {
          agentName: exec.agentName || 'Agent',
          version: ver,
          total: 0,
          passed: 0,
          failed: 0,
          latencySum: 0,
          scoreSum: 0,
        });
      }
      const v = versionMap.get(key);
      v.total += 1;
      if (exec.status === 'passed') v.passed += 1;
      else v.failed += 1;
      v.latencySum += exec.latencyMs || 0;
      v.scoreSum += exec.evaluation?.overallScore || 0;
    }

    const versions = Array.from(versionMap.values()).map((v) => ({
      agentName: v.agentName,
      version: v.version,
      totalRuns: v.total,
      passed: v.passed,
      failed: v.failed,
      successRate: v.total > 0 ? Math.round((v.passed / v.total) * 100) : 0,
      avgLatencyMs: v.total > 0 ? Math.round(v.latencySum / v.total) : 0,
      avgScore: v.total > 0 ? Math.round(v.scoreSum / v.total) : 0,
    }));

    res.json({ versions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/report/pdf?agentId=...
router.get('/report/pdf', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.agentId) filter.agentId = req.query.agentId;

    const executions = await Execution.find(filter).sort({ createdAt: -1 }).limit(100);
    const total = executions.length;
    const passed = executions.filter((e) => e.status === 'passed').length;
    const failed = total - passed;
    const avgScore = total > 0 ? Math.round(executions.reduce((s, e) => s + (e.evaluation?.overallScore || 0), 0) / total) : 0;
    const avgLatency = total > 0 ? Math.round(executions.reduce((s, e) => s + (e.latencyMs || 0), 0) / total) : 0;

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="agent-zero-evaluation-report.pdf"');
    doc.pipe(res);

    doc.fontSize(22).text('AGENT ZERO - Evaluation Report', { align: 'left' });
    doc.fontSize(10).fillColor('#666666').text(`Generated: ${new Date().toISOString()} | User: ${req.user.email}`);
    doc.moveDown(1.5);

    doc.fillColor('#000000').fontSize(14).text('Executive Summary');
    doc.moveDown(0.5);
    doc.fontSize(11).text(`Total Executions: ${total}`);
    doc.text(`Passed: ${passed} | Failed/Error: ${failed}`);
    doc.text(`Pass Rate: ${total > 0 ? Math.round((passed / total) * 100) : 0}%`);
    doc.text(`Average Reliability Score: ${avgScore}/100`);
    doc.text(`Average Latency: ${avgLatency} ms`);
    doc.moveDown(1.5);

    doc.fontSize(14).text('Recent Execution Details');
    doc.moveDown(0.5);

    for (const exec of executions.slice(0, 25)) {
      doc
        .fontSize(10)
        .fillColor('#111111')
        .text(`[${exec.status.toUpperCase()}] ${exec.agentName} (${exec.agentVersion}) - ${exec.testTitle}`);
      doc
        .fontSize(9)
        .fillColor('#555555')
        .text(`Category: ${exec.category} | Score: ${exec.evaluation?.overallScore ?? 0}/100 | Latency: ${exec.latencyMs}ms`);
      if (exec.rootCause?.confirmedFailure) {
        doc.fillColor('#b91c1c').text(`Failure: ${exec.rootCause.confirmedFailure}`);
      }
      doc.moveDown(0.6);
    }

    doc.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
