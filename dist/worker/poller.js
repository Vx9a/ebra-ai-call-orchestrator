import { prisma } from '../lib/prisma.js';
export async function fetchAndMarkInProgress() {
    return await prisma.$transaction(async (tx) => {
        const result = await tx.$queryRawUnsafe(`
      UPDATE "Call"
      SET "status"='IN_PROGRESS', "startedAt"=NOW()
      WHERE "id" = (
        SELECT "id" FROM "Call"
        WHERE "status"='PENDING'
        ORDER BY "createdAt"
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *;
    `);
        if (Array.isArray(result) && result.length > 0) {
            return result[0];
        }
        return null;
    }, { timeout: 10000 });
}
export async function markFailed(id, message, attempts) {
    await prisma.call.update({
        where: { id },
        data: {
            status: 'FAILED',
            lastError: message,
            endedAt: new Date(),
            ...(typeof attempts === 'number' ? { attempts } : {}),
        },
    });
}
export async function markCompleted(id, durationSec) {
    await prisma.call.update({ where: { id }, data: { status: 'COMPLETED', endedAt: new Date(), durationSec } });
}
export async function expireStalePending(ageMinutes) {
    if (!Number.isFinite(ageMinutes) || ageMinutes <= 0) {
        return 0;
    }
    const cutoff = new Date(Date.now() - ageMinutes * 60_000);
    const result = await prisma.call.updateMany({
        where: {
            status: 'PENDING',
            createdAt: { lt: cutoff },
        },
        data: {
            status: 'EXPIRED',
            endedAt: new Date(),
            lastError: 'Expired due to inactivity',
        },
    });
    return result.count ?? 0;
}
