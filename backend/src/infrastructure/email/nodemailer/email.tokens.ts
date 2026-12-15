import type { Resend } from 'resend';

export const RESEND_CLIENT = Symbol('RESEND_CLIENT');
export type ResendClient = Pick<Resend, 'emails'>;
