import request from 'supertest';
import app from '../api/server.js';
import { prisma } from '../lib/prisma.js';

describe('Calls API', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates and fetches a call', async () => {
    const res = await request(app).post('/calls').send({ to: '+966500000000', scriptId: 'welcomeFlow' });
    expect(res.status).toBe(201);
    const id = res.body.id as string;

    const get = await request(app).get(`/calls/${id}`);
    expect(get.status).toBe(200);
    expect(get.body.to).toBe('+966500000000');
  });
});
