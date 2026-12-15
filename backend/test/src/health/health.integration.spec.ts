import { ServiceUnavailableException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthController } from '../../../src/health/health.controller.js';
import { HealthService } from '../../../src/health/health.service.js';

describe('Health API HTTP contract', () => {
  let app: INestApplication;
  const health = { check: vi.fn(), ready: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: health }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => app.close());

  it('exposes public liveness with no-store and does not probe readiness', async () => {
    const payload = {
      status: 'ok',
      uptime: 12,
      timestamp: '2026-01-01T00:00:00.000Z',
    };
    health.check.mockReturnValue(payload);
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200, payload);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(health.check).toHaveBeenCalledOnce();
    expect(health.ready).not.toHaveBeenCalled();
  });

  it('exposes readiness success with no-store', async () => {
    const payload = {
      status: 'ok',
      database: 'up',
      timestamp: '2026-01-01T00:00:00.000Z',
    };
    health.ready.mockResolvedValue(payload);
    const response = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200, payload);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('maps readiness failure to 503 without exposing the provider error', async () => {
    health.ready.mockRejectedValue(
      new ServiceUnavailableException('Database is unavailable'),
    );
    const response = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503);
    expect(JSON.stringify(response.body)).not.toContain('postgresql://');
  });
});
