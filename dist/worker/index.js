import axios from 'axios';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { tryAcquireGlobalSlot, releaseGlobalSlot, tryLockPhone, unlockPhone } from './locks.js';
import { expireStalePending, fetchAndMarkInProgress, markFailed } from './poller.js';
import { startProviderCall } from './provider.js';
import { createHmacSignature } from '../utils/hmac.js';
import { computeBackoffMs } from '../utils/backoff.js';
const isProduction = env.NODE_ENV === 'production';
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function resolveWebhookUrl() {
    const raw = env.WEBHOOK_PUBLIC_URL;
    if (!raw) {
        throw new Error('WEBHOOK_PUBLIC_URL is not configured');
    }
    if (isProduction)
        return raw;
    try {
        const url = new URL(raw);
        if (['localhost', '127.0.0.1', '0.0.0.0'].includes(url.hostname)) {
            url.hostname = 'api';
        }
        return url.toString();
    }
    catch {
        return raw;
    }
}
async function simulateProviderCallback(call, providerCallId, webhookUrl) {
    if (isProduction)
        return;
    const payload = {
        callId: providerCallId ?? call.id,
        status: 'COMPLETED',
        durationSec: Math.max(1, Math.floor(Math.random() * 60)),
        completedAt: new Date().toISOString(),
    };
    const body = JSON.stringify(payload);
    try {
        await sleep(500);
        await axios.post(webhookUrl, payload, {
            headers: {
                'content-type': 'application/json',
                'x-signature': createHmacSignature(body),
            },
        });
        console.log(`Simulated provider callback for call ${call.id}`);
    }
    catch (err) {
        console.warn(`Failed to simulate provider callback for call ${call.id}:`, err?.message ?? err);
    }
}
async function processOnce() {
    await expireStalePending(env.PENDING_EXPIRATION_MINUTES);
    if (!(await tryAcquireGlobalSlot()))
        return;
    console.log('Checking for pending calls...');
    let call = null;
    try {
        await expireStalePending(env.PENDING_EXPIRATION_MINUTES);
        call = await fetchAndMarkInProgress();
        if (!call) {
            await releaseGlobalSlot();
            console.log('No calls pending.');
            return;
        }
        console.log(`Processing call ${call.id} to ${call.to}`);
        const phone = call.to;
        const phoneLocked = await tryLockPhone(phone);
        if (!phoneLocked) {
            console.log(`Skipping ${phone} (already locked).`);
            await prisma.call.update({
                where: { id: call.id },
                data: { status: 'PENDING', startedAt: null },
            });
            await releaseGlobalSlot();
            return;
        }
        const webhookUrl = resolveWebhookUrl();
        const providerCallId = await startProviderCall({
            to: call.to,
            scriptId: call.scriptId,
            webhookUrl,
        });
        const resolvedProviderCallId = providerCallId ?? call.id;
        await prisma.call.update({
            where: { id: call.id },
            data: { providerCallId: resolvedProviderCallId },
        });
        console.log(`Call ${call.id} handed to provider.`);
        await simulateProviderCallback(call, resolvedProviderCallId, webhookUrl);
    }
    catch (err) {
        console.error(`Error processing call ${call?.id}`, err);
        if (call) {
            const nextAttempts = (call.attempts ?? 0) + 1;
            if (nextAttempts < env.MAX_ATTEMPTS) {
                const backoff = computeBackoffMs(nextAttempts);
                await prisma.call.update({
                    where: { id: call.id },
                    data: {
                        status: 'PENDING',
                        attempts: nextAttempts,
                        lastError: err?.message ?? 'worker error',
                        startedAt: null,
                    },
                });
                await sleep(backoff);
            }
            else {
                await markFailed(call.id, err?.message ?? 'worker error', nextAttempts);
            }
        }
    }
    finally {
        if (call)
            await unlockPhone(call.to);
        await releaseGlobalSlot();
    }
}
async function run() {
    console.log('Worker started, waiting for jobs...');
    await prisma.$connect();
    for (;;) {
        try {
            await processOnce();
        }
        catch (err) {
            console.error('Worker loop error', err);
        }
        await sleep(2500);
    }
}
run().catch((err) => {
    console.error('Worker fatal', err);
    process.exit(1);
});
