import { env } from './config/env.js';
import app from './api/server.js';
import { prisma } from './lib/prisma.js';
const port = env.PORT;
app.listen(port, async () => {
    await prisma.$connect();
    console.log(`API listening on http://localhost:${port}`);
});
