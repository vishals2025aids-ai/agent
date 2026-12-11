const mongoose = require('mongoose');

const agentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Agent name is required'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    endpointUrl: {
      type: String,
      required: [true, 'Endpoint URL is required'],
      trim: true,
    },
    method: {
      type: String,
      enum: ['POST', 'GET', 'PUT'],
      default: 'POST',
    },
    authType: {
      type: String,
      enum: ['none', 'bearer', 'api_key', 'basic'],
      default: 'none',
    },
    authConfig: {
      headerName: { type: String, default: 'X-API-Key' },
      token: { type: String, default: '' },
    },
    headers: {
      type: Map,
      of: String,
      default: {},
    },
    inputField: {
      type: String,
      default: 'input',
    },
    responsePath: {
      type: String,
      default: '',
    },
    version: {
      type: String,
      default: 'v1.0.0',
      trim: true,
    },
    timeoutMs: {
      type: Number,
      default: 15000,
      min: 1000,
      max: 60000,
    },
    lastTestedAt: {
      type: Date,
      default: null,
    },
    lastStatus: {
      type: String,
      enum: ['unknown', 'healthy', 'error'],
      default: 'unknown',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Agent', agentSchema);
