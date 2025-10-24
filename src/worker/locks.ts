import { redis } from '../lib/redis.js';
import { env } from '../config/env.js';

const SEM_KEY = 'sem:global_inprogress';
function phoneKey(phone: string) { return `lock:phone:${phone}`; }

export async function tryAcquireGlobalSlot(): Promise<boolean> {
  const current = await redis.incr(SEM_KEY);
  if (current > env.GLOBAL_MAX_CONCURRENCY) {
    await redis.decr(SEM_KEY);
    return false;
  }
  return true;
}

export async function releaseGlobalSlot(): Promise<void> {
  const n = await redis.decr(SEM_KEY);
  if (n < 0) await redis.set(SEM_KEY, 0);
}

export async function tryLockPhone(phone: string): Promise<boolean> {
const ok = await (redis as any).set(
  phoneKey(phone),
  '1',
  'NX',
  'EX',
  env.PER_PHONE_INFLIGHT_TTL_SEC
);

  return ok === 'OK';
}

export async function unlockPhone(phone: string): Promise<void> {
  await redis.del(phoneKey(phone));
}
