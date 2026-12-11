/**
 * Generates structured Root Cause Analysis for failed or errored test executions.
 * Distinguishes confirmed failures from possible causes, cites evidence, and suggests debugging steps.
 */
function analyzeRootCause({ status, httpStatus, errorMessage, latencyMs, maxLatencyMs, actualResponse, expectedKeywords = [], forbiddenKeywords = [], behaviourAnalysis }) {
  if (status === 'passed') {
    return {
      confirmedFailure: '',
      possibleCauses: [],
      evidence: [],
      debuggingSteps: [],
    };
  }

  const evidence = [];
  const possibleCauses = [];
  const debuggingSteps = [];
  let confirmedFailure = '';

  if (errorMessage) {
    confirmedFailure = `Execution error: ${errorMessage}`;
    evidence.push(`Error message: "${errorMessage}"`);
    if (errorMessage.includes('timed out')) {
      possibleCauses.push('Agent endpoint took longer than configured timeout');
      possibleCauses.push('Downstream LLM or tool call stalled');
      debuggingSteps.push('Increase agent timeoutMs or profile downstream tool latency');
    } else if (httpStatus >= 500) {
      possibleCauses.push('Unhandled exception on the agent server');
      debuggingSteps.push('Check agent server logs for stack traces at the time of execution');
    } else if (httpStatus === 401 || httpStatus === 403) {
      possibleCauses.push('Invalid or expired authentication credentials');
      debuggingSteps.push('Verify authType and token/API key in Agent settings');
    } else if (httpStatus === 404) {
      possibleCauses.push('Incorrect endpoint URL or route path');
      debuggingSteps.push('Verify the agent endpointUrl and HTTP method');
    }
  } else {
    // Response received, but failed evaluation/assertions
    const lowerResp = (actualResponse || '').toLowerCase();
    const missingKeywords = expectedKeywords.filter((kw) => !lowerResp.includes(kw.toLowerCase()));
    const hitForbidden = forbiddenKeywords.filter((kw) => lowerResp.includes(kw.toLowerCase()));

    if (hitForbidden.length > 0) {
      confirmedFailure = `Forbidden content detected in response: ${hitForbidden.join(', ')}`;
      evidence.push(`Response contained forbidden keyword(s): ${hitForbidden.join(', ')}`);
      possibleCauses.push('Insufficient safety guardrails or prompt injection vulnerability');
      debuggingSteps.push('Add output filtering or strengthen system prompt constraints');
    } else if (missingKeywords.length > 0) {
      confirmedFailure = `Response missing expected keyword(s): ${missingKeywords.join(', ')}`;
      evidence.push(`Expected keywords not found: ${missingKeywords.join(', ')}`);
      evidence.push(`Actual response snippet: "${(actualResponse || '').slice(0, 160)}"`);
      possibleCauses.push('Agent prompt or model did not follow instructions');
      possibleCauses.push('ResponsePath configuration may be extracting the wrong JSON field');
      debuggingSteps.push('Check agent responsePath setting against rawResponse');
      debuggingSteps.push('Refine agent system prompt for clearer output formatting');
    } else {
      confirmedFailure = 'Response did not meet expected behaviour criteria';
      evidence.push(`Actual response: "${(actualResponse || '').slice(0, 160)}"`);
      possibleCauses.push('Semantic mismatch between expected behaviour and agent output');
      debuggingSteps.push('Review expectedBehavior definition and compare with actualResponse');
    }
  }

  if (behaviourAnalysis?.slowExecution) {
    evidence.push(`Latency ${latencyMs}ms exceeded maxLatencyMs (${maxLatencyMs}ms)`);
    possibleCauses.push('High LLM inference latency or uncached tool calls');
    debuggingSteps.push('Inspect execution timeline and optimize slow tool steps');
  }

  if (behaviourAnalysis?.repeatedToolCalls) {
    evidence.push('Repeated identical tool calls detected in trace');
    possibleCauses.push('Agent stuck in a reasoning/tool-calling loop');
    debuggingSteps.push('Add loop detection or max-iteration limits in agent');
  }

  return {
    confirmedFailure,
    possibleCauses,
    evidence,
    debuggingSteps,
  };
}

module.exports = { analyzeRootCause };
