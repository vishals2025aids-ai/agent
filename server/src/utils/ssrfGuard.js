const dns = require('dns').promises;
const net = require('net');

/**
 * Checks if an IPv4 or IPv6 address is private, loopback, link-local, or reserved.
 */
function isPrivateIP(ip) {
  if (!net.isIP(ip)) return false;

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    return false;
  }

  // IPv6 checks
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local
  if (normalized.startsWith('fe80')) return true; // Link-local
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.replace('::ffff:', '');
    return isPrivateIP(v4);
  }
  return false;
}

/**
 * Validates an external agent URL against SSRF attacks.
 * Blocks non-HTTP(S) schemes, localhost, and private/metadata IP ranges.
 */
async function validateAgentUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https protocols are allowed');
  }

  const hostname = parsed.hostname.toLowerCase();
  const allowLocal = process.env.ALLOW_LOCAL_AGENTS === 'true';

  if (!allowLocal) {
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname === 'metadata.google.internal'
    ) {
      throw new Error('SSRF protection: local or internal hostnames are blocked');
    }

    if (net.isIP(hostname) && isPrivateIP(hostname)) {
      throw new Error('SSRF protection: private or reserved IP addresses are blocked');
    }

    try {
      const addresses = await dns.lookup(hostname, { all: true });
      for (const addr of addresses) {
        if (isPrivateIP(addr.address)) {
          throw new Error('SSRF protection: hostname resolves to a private or reserved IP');
        }
      }
    } catch (err) {
      if (err.message.startsWith('SSRF protection')) throw err;
      // If DNS resolution fails, let the HTTP client handle connection errors later
    }
  }

  return parsed.toString();
}

module.exports = { validateAgentUrl, isPrivateIP };
