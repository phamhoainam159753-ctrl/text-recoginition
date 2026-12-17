import crypto from 'node:crypto';

export function getConfiguredPin(): string {
  return (process.env.APP_ACCESS_PIN ?? '').trim();
}

export function isPinProtectionEnabled(): boolean {
  return getConfiguredPin().length > 0;
}

export function verifyAccessPin(candidate: string | null | undefined): boolean {
  const configured = getConfiguredPin();
  if (configured.length === 0) {
    return true;
  }

  const trimmedCandidate = candidate?.trim();
  if (!trimmedCandidate) {
    return false;
  }

  const candidateHash = crypto.createHash('sha256').update(trimmedCandidate).digest();
  const configuredHash = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(candidateHash, configuredHash);
}
