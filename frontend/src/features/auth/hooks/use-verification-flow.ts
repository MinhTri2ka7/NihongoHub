'use client';

import { useEffect, useState } from 'react';
import { authSession } from '../services/auth-client';
import type { VerificationFlow } from '../types/auth.types.ts';

export function useVerificationFlow(purpose: 'register' | 'reset') {
  const [flow, setFlow] = useState<VerificationFlow | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const initialize = window.setTimeout(() => {
      setFlow(authSession.getVerification());
      setNow(Date.now());
    }, 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initialize);
      window.clearInterval(timer);
    };
  }, []);

  const ready = now !== null;
  const valid =
    ready && flow?.purpose === purpose && flow.expiresAt > (now ?? 0);
  return {
    ready,
    valid,
    email: flow?.email ?? '',
    secondsLeft:
      valid && flow
        ? Math.ceil((flow.expiresAt - (now ?? 0)) / 1000)
        : 0,
  };
}
