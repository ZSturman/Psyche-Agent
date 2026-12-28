/** True for addresses that live on this machine or its private network. */
export function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (host.includes(':')) {
    // IPv6: loopback, or unique-local fc00::/7. Only literal addresses contain a colon.
    return host === '::1' || /^f[cd][0-9a-f]{2}:/.test(host);
  }
  if (host === 'localhost' || host === 'host.docker.internal') return true;
  if (host.endsWith('.localhost') || host.endsWith('.local')) return true;

  const octets = host.split('.');
  if (octets.length !== 4 || !octets.every((o) => /^\d{1,3}$/.test(o) && Number(o) <= 255)) return false;
  const [a, b] = octets.map(Number);
  return (
    a === 127 ||
    host === '0.0.0.0' ||
    a === 10 ||
    (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31)
  );
}
