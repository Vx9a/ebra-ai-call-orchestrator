import { Redis as RedisClient } from 'ioredis';
import { env } from '../config/env.js';

export const redis = new RedisClient(env.REDIS_URL);
