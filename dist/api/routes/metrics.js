import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import client from 'prom-client';
const router = Router();
client.collectDefaultMetrics();
router.get('/', async (_req, res) => {
    const [pending, inprog, completed, failed, expired, total] = await Promise.all([
        prisma.call.count({ where: { status: 'PENDING' } }),
        prisma.call.count({ where: { status: 'IN_PROGRESS' } }),
        prisma.call.count({ where: { status: 'COMPLETED' } }),
        prisma.call.count({ where: { status: 'FAILED' } }),
        prisma.call.count({ where: { status: 'EXPIRED' } }),
        prisma.call.count(),
    ]);
    res.json({ pending, inProgress: inprog, completed, failed, expired, total });
});
router.get('/prometheus', async (_req, res) => {
    const register = client.register;
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
});
export default router;
