const { validateAgentUrl } = require('../utils/ssrfGuard');

/**
 * Safely extract a nested value from an object using dot-notation path (e.g. "choices.0.message.content").
 */
function getByPath(obj, path) {
  if (!path || !obj || typeof obj !== 'object') return undefined;
  return path.split('.').reduce((acc, key) => (acc !== undefined && acc !== null ? acc[key] : undefined), obj);
}

/**
 * Extract human-readable text from an agent's JSON/text response.
 */
function extractResponseText(data, responsePath) {
  if (typeof data === 'string') return data;
  if (!data || typeof data !== 'object') return String(data ?? '');

  if (responsePath) {
    const val = getByPath(data, responsePath);
    if (val !== undefined) return typeof val === 'string' ? val : JSON.stringify(val);
  }

  const candidatePaths = [
    'output',
    'response',
    'answer',
    'reply',
    'text',
    'message',
    'result',
    'data.output',
    'data.response',
    'choices.0.message.content',
    'choices.0.text',
  ];

  for (const p of candidatePaths) {
    const val = getByPath(data, p);
    if (val !== undefined && val !== null) {
      return typeof val === 'string' ? val : JSON.stringify(val);
    }
  }

  return JSON.stringify(data);
}

/**
 * Call an external AI agent endpoint with SSRF protection, auth headers, and timing.
 */
async function callAgent(agent, input) {
  const safeUrl = await validateAgentUrl(agent.endpointUrl);

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (agent.headers && typeof agent.headers.forEach === 'function') {
    agent.headers.forEach((v, k) => {
      headers[k] = v;
    });
  } else if (agent.headers && typeof agent.headers === 'object') {
    Object.assign(headers, agent.headers);
  }

  if (agent.authType === 'bearer' && agent.authConfig?.token) {
    headers['Authorization'] = `Bearer ${agent.authConfig.token}`;
  } else if (agent.authType === 'api_key' && agent.authConfig?.token) {
    const headerName = agent.authConfig.headerName || 'X-API-Key';
    headers[headerName] = agent.authConfig.token;
  } else if (agent.authType === 'basic' && agent.authConfig?.token) {
    headers['Authorization'] = `Basic ${Buffer.from(agent.authConfig.token).toString('base64')}`;
  }

  const controller = new AbortController();
  const timeoutMs = agent.timeoutMs || 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const start = Date.now();
  try {
    const fetchOptions = {
      method: agent.method || 'POST',
      headers,
      signal: controller.signal,
    };

    if (fetchOptions.method !== 'GET') {
      const field = agent.inputField || 'input';
      let parsedInput = input;
      if (typeof input === 'string' && (input.trim().startsWith('{') || input.trim().startsWith('['))) {
        try {
          parsedInput = JSON.parse(input);
        } catch {
          parsedInput = input;
        }
      }
      fetchOptions.body = JSON.stringify({ [field]: parsedInput });
    }

    const response = await fetch(safeUrl, fetchOptions);
    const latencyMs = Date.now() - start;
    const rawText = await response.text();

    let rawJson = null;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      rawJson = rawText;
    }

    const actualResponse = extractResponseText(rawJson, agent.responsePath);
    const trace = Array.isArray(rawJson?.trace) ? rawJson.trace : [];

    return {
      ok: response.ok,
      httpStatus: response.status,
      latencyMs,
      actualResponse,
      rawResponse: rawJson,
      trace,
      errorMessage: response.ok ? '' : `HTTP ${response.status}: ${actualResponse.slice(0, 200)}`,
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const isTimeout = err.name === 'AbortError';
    return {
      ok: false,
      httpStatus: null,
      latencyMs,
      actualResponse: '',
      rawResponse: null,
      trace: [],
      errorMessage: isTimeout ? `Request timed out after ${timeoutMs}ms` : err.message || 'Network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { callAgent, extractResponseText };
