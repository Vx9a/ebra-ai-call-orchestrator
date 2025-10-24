import { env } from '../config/env.js';
export function computeBackoffMs(attempts) {
    // exponential with jitter
    const base = env.BASE_BACKOFF_MS;
    const exp = base * Math.pow(2, attempts);
    const jitter = Math.floor(Math.random() * base);
    return Math.min(exp + jitter, 5 * 60_000);
}
