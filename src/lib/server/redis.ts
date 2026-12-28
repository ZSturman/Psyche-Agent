/**
 * Minimal Upstash Redis REST client (no SDK). Environment variables are read on
 * each call so configuration can be tested and changed without a reload.
 *
 * Vercel's Upstash integration sets KV_REST_API_*; a direct Upstash account
 * gives UPSTASH_REDIS_REST_*. Either pair works.
 */
function credentials(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)?.trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)?.trim();
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

export function isRedisConfigured(): boolean {
  return credentials() !== null;
}

/** Stable secret for salting IP hashes when IP_HASH_SALT is not set. */
export function redisToken(): string | undefined {
  return credentials()?.token;
}

/** Runs commands in one round trip. Throws on any failure. */
export async function redisPipeline(commands: string[][]): Promise<unknown[]> {
  const creds = credentials();
  if (!creds) throw new Error('redis is not configured');

  const response = await fetch(`${creds.url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${creds.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(1500),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`redis status ${response.status}`);

  const data = (await response.json()) as { result?: unknown; error?: string }[];
  return data.map((entry) => {
    if (entry.error) throw new Error('redis command failed');
    return entry.result;
  });
}
