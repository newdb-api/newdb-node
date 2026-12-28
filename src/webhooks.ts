import { createHmac, timingSafeEqual } from 'node:crypto';

export const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 300;

export type WebhookHeaders = Record<string, string | string[] | undefined>;

/**
 * Returns true if the webhook was signed by NewDB with your secret.
 *
 * `body` must be the raw request body exactly as received, before JSON parsing.
 * `toleranceSeconds` is the maximum age of the signature; every retry is signed anew.
 */
export function verifyWebhook(
  secret: string,
  body: string | Uint8Array,
  headers: WebhookHeaders,
  toleranceSeconds: number = DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  nowMs: number = Date.now(),
): boolean {
  if (!secret) {
    throw new Error('secret is required');
  }
  const header = (name: string): string => {
    const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name);
    const value = key === undefined ? undefined : headers[key];
    return (Array.isArray(value) ? value[0] : value) ?? '';
  };
  const timestamp = header('x-newdb-timestamp');
  if (!/^\d+$/.test(timestamp) || Math.abs(nowMs / 1000 - Number(timestamp)) > toleranceSeconds) {
    return false;
  }
  const digest = createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest('hex');
  const expected = Buffer.from(`sha256=${digest}`);
  const received = Buffer.from(header('x-newdb-signature'));
  return expected.length === received.length && timingSafeEqual(expected, received);
}
