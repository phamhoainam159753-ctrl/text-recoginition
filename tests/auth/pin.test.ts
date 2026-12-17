// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { isPinProtectionEnabled, verifyAccessPin } from '@/lib/auth/pin';
import { GET, POST } from '@/app/api/pin/route';

describe('PIN protection & /api/pin', () => {
  const originalPin = process.env.APP_ACCESS_PIN;

  afterEach(() => {
    if (originalPin === undefined) {
      delete process.env.APP_ACCESS_PIN;
    } else {
      process.env.APP_ACCESS_PIN = originalPin;
    }
  });

  it('disables PIN protection when APP_ACCESS_PIN is unset or blank', async () => {
    delete process.env.APP_ACCESS_PIN;
    expect(isPinProtectionEnabled()).toBe(false);
    expect(verifyAccessPin('')).toBe(true);
    expect(verifyAccessPin(null)).toBe(true);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ required: false });
  });

  it('enforces PIN when APP_ACCESS_PIN is configured', async () => {
    process.env.APP_ACCESS_PIN = '1357';
    expect(isPinProtectionEnabled()).toBe(true);
    expect(verifyAccessPin('1357')).toBe(true);
    expect(verifyAccessPin(' 1357 ')).toBe(true);
    expect(verifyAccessPin('9999')).toBe(false);
    expect(verifyAccessPin('')).toBe(false);

    const getRes = await GET();
    expect(await getRes.json()).toEqual({ required: true });

    const badPost = await POST(
      new Request('http://localhost:3000/api/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '0000' }),
      })
    );
    expect(badPost.status).toBe(401);

    const okPost = await POST(
      new Request('http://localhost:3000/api/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '1357' }),
      })
    );
    expect(okPost.status).toBe(200);
    expect(await okPost.json()).toEqual({ ok: true });
  });
});
