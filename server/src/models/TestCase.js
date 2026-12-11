const mongoose = require('mongoose');

const testCaseSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: [true, 'Test title is required'],
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    category: {
      type: String,
      enum: ['normal', 'invalid', 'missing_info', 'edge_case', 'adversarial'],
      default: 'normal',
    },
    input: {
      type: String,
      required: [true, 'Test input is required'],
    },
    expectedBehavior: {
      type: String,
      required: [true, 'Expected behavior is required'],
    },
    expectedKeywords: {
      type: [String],
      default: [],
    },
    forbiddenKeywords: {
      type: [String],
      default: [],
    },
    maxLatencyMs: {
      type: Number,
      default: 10000,
      min: 100,
    },
    isGenerated: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TestCase', testCaseSchema);
