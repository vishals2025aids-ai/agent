const mongoose = require('mongoose');

const executionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      required: true,
      index: true,
    },
    agentName: {
      type: String,
      default: '',
    },
    agentVersion: {
      type: String,
      default: 'v1.0.0',
    },
    testCaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestCase',
      default: null,
    },
    testTitle: {
      type: String,
      default: 'Ad-hoc Test',
    },
    category: {
      type: String,
      enum: ['normal', 'invalid', 'missing_info', 'edge_case', 'adversarial'],
      default: 'normal',
    },
    runId: {
      type: String,
      index: true,
    },
    input: {
      type: String,
      required: true,
    },
    expectedBehavior: {
      type: String,
      default: '',
    },
    actualResponse: {
      type: String,
      default: '',
    },
    rawResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: ['passed', 'failed', 'error'],
      required: true,
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    httpStatus: {
      type: Number,
      default: null,
    },
    errorMessage: {
      type: String,
      default: '',
    },
    trace: {
      type: [
        {
          step: String,
          tool: String,
          input: mongoose.Schema.Types.Mixed,
          output: mongoose.Schema.Types.Mixed,
          durationMs: Number,
        },
      ],
      default: [],
    },
    behaviourAnalysis: {
      repeatedResponses: { type: Boolean, default: false },
      repeatedToolCalls: { type: Boolean, default: false },
      slowExecution: { type: Boolean, default: false },
      anomalies: { type: [String], default: [] },
      timeline: {
        type: [
          {
            label: String,
            durationMs: Number,
            status: String,
          },
        ],
        default: [],
      },
    },
    evaluation: {
      taskSuccess: { type: Number, default: 0 },
      responseCorrectness: { type: Number, default: 0 },
      instructionFollowing: { type: Number, default: 0 },
      executionTimeScore: { type: Number, default: 0 },
      toolEfficiency: { type: Number, default: 0 },
      behaviouralConsistency: { type: Number, default: 0 },
      overallScore: { type: Number, default: 0 },
      summary: { type: String, default: '' },
      evaluatedBy: { type: String, default: 'rule-based' },
    },
    rootCause: {
      confirmedFailure: { type: String, default: '' },
      possibleCauses: { type: [String], default: [] },
      evidence: { type: [String], default: [] },
      debuggingSteps: { type: [String], default: [] },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Execution', executionSchema);
