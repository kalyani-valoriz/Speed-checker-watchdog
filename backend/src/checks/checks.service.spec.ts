import { CheckStatus, Strategy } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChecksService } from './checks.service.js';

describe('ChecksService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('extracts metrics and saves a SUCCESS check when PageSpeed API succeeds', async () => {
    const prisma = {
      site: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          url: 'https://example.com/',
          strategy: Strategy.MOBILE,
        }),
      },
      check: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: 101,
          ...data,
        })),
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        lighthouseResult: {
          categories: { performance: { score: 0.92 } },
          audits: {
            'largest-contentful-paint': { numericValue: 1850.4 },
            'cumulative-layout-shift': { numericValue: 0.01234 },
            'total-blocking-time': { numericValue: 45.2 },
          },
        },
      }),
    }) as unknown as typeof fetch;

    const service = new ChecksService(prisma as never);
    const check = await service.runCheckForSite(1);

    expect(check.status).toBe(CheckStatus.SUCCESS);
    expect(check.performanceScore).toBe(92);
    expect(check.lcpMs).toBe(1850);
    expect(check.cls).toBe(0.0123);
    expect(check.tbtMs).toBe(45);
  });

  it('saves a FAILED check without throwing when PageSpeed API fails', async () => {
    const prisma = {
      site: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          url: 'https://example.com/',
          strategy: Strategy.DESKTOP,
        }),
      },
      check: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: 102,
          ...data,
        })),
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Quota exceeded' } }),
    }) as unknown as typeof fetch;

    const service = new ChecksService(prisma as never);
    const check = await service.runCheckForSite(1);

    expect(check.status).toBe(CheckStatus.FAILED);
    expect(check.errorMessage).toContain('Quota exceeded');
  });
});
