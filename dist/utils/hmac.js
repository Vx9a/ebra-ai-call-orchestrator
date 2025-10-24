import crypto from 'crypto';
import { env } from '../config/env.js';
export function verifyHmac(rawBody, signature) {
    if (!signature)
        return false;
    const digest = computeDigest(rawBody);
    // Expect signature header "sha256=<hex>"
    const provided = signature.includes('=') ? signature.split('=')[1] : signature;
    if (provided.length !== digest.length)
        return false;
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(provided));
}
function computeDigest(rawBody) {
    const hmac = crypto.createHmac('sha256', env.WEBHOOK_HMAC_SECRET);
    hmac.update(rawBody);
    return hmac.digest('hex');
}
export function createHmacSignature(rawBody) {
    const digest = computeDigest(rawBody);
    return `sha256=${digest}`;
}
