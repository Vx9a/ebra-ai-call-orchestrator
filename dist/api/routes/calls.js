import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { CreateCallSchema, UpdateCallSchema } from '../../types/call.js';
const router = Router();
router.post('/', async (req, res) => {
    const parsed = CreateCallSchema.safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: parsed.error.flatten() });
    const call = await prisma.call.create({
        data: {
            to: parsed.data.to,
            scriptId: parsed.data.scriptId,
            metadata: parsed.data.metadata ?? undefined,
            status: 'PENDING',
            attempts: 0,
        },
    });
    res.status(201).json(call);
});
router.get('/:id', async (req, res) => {
    const call = await prisma.call.findUnique({ where: { id: req.params.id } });
    if (!call)
        return res.status(404).json({ error: 'Not found' });
    res.json(call);
});
router.patch('/:id', async (req, res) => {
    const parsed = UpdateCallSchema.safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ error: parsed.error.flatten() });
    const call = await prisma.call.findUnique({ where: { id: req.params.id } });
    if (!call)
        return res.status(404).json({ error: 'Not found' });
    if (call.status !== 'PENDING')
        return res.status(409).json({ error: 'Can update only PENDING calls' });
    const updated = await prisma.call.update({
        where: { id: call.id },
        data: {
            to: parsed.data.to ?? call.to,
            scriptId: parsed.data.scriptId ?? call.scriptId,
            metadata: parsed.data.metadata ?? undefined,
        },
    });
    res.json(updated);
});
router.get('/', async (req, res) => {
    const status = req.query.status;
    const limitParam = Number(req.query.limit ?? 20);
    const offsetParam = Number(req.query.offset ?? 0);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 20;
    const offset = Number.isFinite(offsetParam) ? Math.max(offsetParam, 0) : 0;
    const where = status ? { status: status } : {};
    const [items, total] = await Promise.all([
        prisma.call.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: offset,
            take: limit,
        }),
        prisma.call.count({ where }),
    ]);
    res.json({ items, limit, offset, total });
});
export default router;
