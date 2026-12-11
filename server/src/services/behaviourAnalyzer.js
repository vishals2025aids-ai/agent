/**
 * Analyzes agent execution behaviour: repeated responses, repeated tool calls,
 * slow executions, and builds a step-by-step timeline.
 */
function analyzeBehaviour({ actualResponse, latencyMs, maxLatencyMs = 10000, trace = [], recentResponses = [] }) {
  const anomalies = [];
  let repeatedResponses = false;
  let repeatedToolCalls = false;
  const slowExecution = latencyMs > maxLatencyMs;

  if (slowExecution) {
    anomalies.push(`Slow execution: ${latencyMs}ms exceeded threshold of ${maxLatencyMs}ms`);
  }

  // Check if the exact same non-empty response was returned in recent executions
  const normalized = (actualResponse || '').trim().toLowerCase();
  if (normalized.length > 0 && recentResponses.some((r) => (r || '').trim().toLowerCase() === normalized)) {
    repeatedResponses = true;
    anomalies.push('Repeated response detected across recent executions');
  }

  // Check for repeated identical tool calls in trace data
  const timeline = [];
  if (Array.isArray(trace) && trace.length > 0) {
    const seenToolCalls = new Set();
    for (const step of trace) {
      const toolKey = `${step.tool || step.step}:${JSON.stringify(step.input || '')}`;
      if (seenToolCalls.has(toolKey)) {
        repeatedToolCalls = true;
      }
      seenToolCalls.add(toolKey);
      timeline.push({
        label: step.tool || step.step || 'Step',
        durationMs: Number(step.durationMs) || 0,
        status: 'completed',
      });
    }
    if (repeatedToolCalls) {
      anomalies.push('Repeated identical tool call detected in execution trace');
    }
  } else {
    timeline.push({
      label: 'Agent HTTP Call',
      durationMs: latencyMs,
      status: latencyMs > maxLatencyMs ? 'slow' : 'completed',
    });
  }

  return {
    repeatedResponses,
    repeatedToolCalls,
    slowExecution,
    anomalies,
    timeline,
  };
}

module.exports = { analyzeBehaviour };
