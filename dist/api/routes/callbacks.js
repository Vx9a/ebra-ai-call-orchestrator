import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { ProviderCallbackSchema } from '../../types/call.js';
import { verifyHmac } from '../../utils/hmac.js';
import { releaseGlobalSlot } from '../../worker/locks.js';
const router = Router();
router.post('/call-status', async (req, res) => {
    const signature = req.header('x-signature');
    const raw = req.rawBody ?? JSON.stringify(req.body);
    if (!verifyHmac(raw, signature ?? '')) {
        return res.status(401).json({ error: 'Invalid signature' });
    }
    const parsed = ProviderCallbackSchema.safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: parsed.error.flatten() });
    const { callId, status, durationSec, completedAt } = parsed.data;
    const call = await prisma.call.findFirst({ where: { providerCallId: callId } });
    if (!call)
        return res.status(404).json({ error: 'Call not found' });
    const terminal = status === 'COMPLETED' ? 'COMPLETED' : 'FAILED';
    await prisma.call.update({
        where: { id: call.id },
        data: {
            status: terminal,
            durationSec: durationSec ?? undefined,
            endedAt: completedAt ? new Date(completedAt) : new Date(),
        },
    });
    // Safety release (worker also releases in finally)
    await releaseGlobalSlot();
    res.json({ ok: true });
});
export default router;
