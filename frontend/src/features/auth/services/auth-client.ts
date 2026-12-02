'use client';

import type { AxiosInstance } from 'axios';
import { createApiClient, createAuthenticatedClient } from '../../../lib/axios.ts';
import { getBrowserApiUrl } from '../../../config/api.ts';
import { useAuthStore } from '../../../stores/auth.store.ts';
import { createAuthSession } from './auth-session.ts';
import { createAuthService } from './auth.service.ts';
import { createAuthController } from './auth-controller.ts';

export const authSession = createAuthSession();
let service: ReturnType<typeof createAuthService> | undefined;
let protectedClient: AxiosInstance | undefined;
export const authController = createAuthController(authSession, getAuthService, useAuthStore.getState);

export function getAuthService() {
  if (typeof window === 'undefined') throw new Error('Browser auth only');
  if (service) return service;
  const baseURL = getBrowserApiUrl();
  const publicClient = createApiClient(baseURL);
  protectedClient = createAuthenticatedClient(baseURL, {
    getToken: authSession.getToken,
    getGeneration: authSession.getGeneration,
    refresh: authController.refreshAccessToken,
    onExpired: authController.clear,
  });
  service = createAuthService(publicClient, protectedClient);
  return service;
}

export function getProtectedApiClient() {
  getAuthService();
  if (!protectedClient) throw new Error('Authenticated API client unavailable');
  return protectedClient;
}

export const bootstrapAuth = authController.bootstrapAuth;
