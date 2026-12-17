import { NextResponse } from 'next/server';
import { isPinProtectionEnabled, verifyAccessPin } from '@/lib/auth/pin';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    { required: isPinProtectionEnabled() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  let pin: string | undefined;
  try {
    const body = (await request.json()) as { pin?: unknown };
    if (typeof body?.pin === 'string') {
      pin = body.pin;
    }
  } catch {
    pin = undefined;
  }

  if (verifyAccessPin(pin)) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  return NextResponse.json(
    { errorCode: 'UNAUTHORIZED', message: 'Invalid access PIN.' },
    { status: 401 }
  );
}
