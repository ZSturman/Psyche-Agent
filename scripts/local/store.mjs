/**
 * The part of Redis that the app uses. Shared by the services on this computer
 * (scripts/local/services.mjs) and the hosted storage (hosting/cloudflare/worker.mjs),
 * so it must not use anything that exists only in Node.
 */

/** Values are strings, as in Redis. `expiresAt` is a time in milliseconds, or null. */
export class MemoryStore {
  constructor(entries = []) {
    this.data = new Map(entries);
  }

  entry(key) {
    const entry = this.data.get(key);
    if (entry?.expiresAt && entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  run([name, ...args]) {
    const key = String(args[0]);
    const entry = this.entry(key);
    switch (String(name).toUpperCase()) {
      case 'PING':
        return 'PONG';
      case 'GET':
        return entry?.value ?? null;
      case 'MGET':
        return args.map((k) => this.entry(String(k))?.value ?? null);
      case 'SET': {
        const options = args.slice(2).map((a) => String(a).toUpperCase());
        const seconds = options[0] === 'EX' ? Number(options[1]) : null;
        if (options.length && !(seconds > 0 && options.length === 2)) throw new Error('unsupported SET option');
        this.data.set(key, { value: String(args[1]), expiresAt: seconds ? Date.now() + seconds * 1000 : null });
        return 'OK';
      }
      case 'DEL':
        return args.filter((k) => this.data.delete(String(k))).length;
      case 'INCR':
      case 'INCRBY': {
        const value = Number(entry?.value ?? 0) + (args.length > 1 ? Number(args[1]) : 1);
        if (!Number.isSafeInteger(value)) throw new Error('value is not an integer');
        this.data.set(key, { value: String(value), expiresAt: entry?.expiresAt ?? null });
        return value;
      }
      case 'EXPIRE':
        if (!entry || (String(args[2]).toUpperCase() === 'NX' && entry.expiresAt)) return 0;
        entry.expiresAt = Date.now() + Number(args[1]) * 1000;
        return 1;
      case 'PTTL':
        return !entry ? -2 : entry.expiresAt ? entry.expiresAt - Date.now() : -1;
      case 'KEYS': {
        // Only a trailing * is supported.
        const prefix = key.replace(/\*$/, '');
        return [...this.data.keys()].filter((k) => k.startsWith(prefix) && this.entry(k));
      }
      default:
        throw new Error(`unsupported command ${name}`);
    }
  }
}
