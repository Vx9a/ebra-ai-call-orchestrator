import 'dotenv/config';
export const env = {
    NODE_ENV: process.env.NODE_ENV ?? 'development',
    PORT: Number(process.env.PORT ?? 3000),
    DATABASE_URL: process.env.DATABASE_URL,
    REDIS_URL: process.env.REDIS_URL,
    PROVIDER_API_URL: process.env.PROVIDER_API_URL,
    WEBHOOK_PUBLIC_URL: process.env.WEBHOOK_PUBLIC_URL,
    WEBHOOK_HMAC_SECRET: process.env.WEBHOOK_HMAC_SECRET ?? 'devsecret',
    GLOBAL_MAX_CONCURRENCY: Number(process.env.GLOBAL_MAX_CONCURRENCY ?? 30),
    PER_PHONE_INFLIGHT_TTL_SEC: Number(process.env.PER_PHONE_INFLIGHT_TTL_SEC ?? 900),
    MAX_ATTEMPTS: Number(process.env.MAX_ATTEMPTS ?? 3),
    BASE_BACKOFF_MS: Number(process.env.BASE_BACKOFF_MS ?? 10000),
    PENDING_EXPIRATION_MINUTES: Number(process.env.PENDING_EXPIRATION_MINUTES ?? 30),
};
// C:\Users\Jazan\Desktop\ebra-ai-call-orchestrator\src\config\env.ts
