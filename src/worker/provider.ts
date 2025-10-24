import axios from 'axios';
import { Agent as HttpsAgent } from 'node:https';
import { env } from '../config/env.js';

const shouldAllowInsecureTls =
  env.NODE_ENV !== 'production' && env.PROVIDER_API_URL?.toLowerCase().startsWith('https://');

const devHttpsAgent = shouldAllowInsecureTls ? new HttpsAgent({ rejectUnauthorized: false }) : undefined;

export async function startProviderCall(payload: { to: string; scriptId: string; webhookUrl: string }) {
  const res = await axios.post(env.PROVIDER_API_URL, payload, {
    validateStatus: () => true,
    ...(devHttpsAgent ? { httpsAgent: devHttpsAgent } : {}),
  });
  if (res.status === 202 || res.status === 200) {
    return (res.data && res.data.callId) ? String(res.data.callId) : undefined;
  }
  throw new Error(`Provider responded ${res.status}`);
}
