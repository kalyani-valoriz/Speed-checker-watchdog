import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Strategy } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { MAX_SITES_PER_USER, SitesService } from './sites.service.js';

describe('SitesService', () => {
  const createMocks = () => {
    const prisma = {
      site: {
        findMany: vi.fn(),
        count: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      check: {
        findMany: vi.fn(),
      },
    };
    const checksService = {
      runCheckForSite: vi.fn(),
    };
    const service = new SitesService(prisma as never, checksService as never);
    return { prisma, checksService, service };
  };

  it('creates a public site for the user', async () => {
    const { prisma, service } = createMocks();
    prisma.site.count.mockResolvedValue(0);
    prisma.site.findUnique.mockResolvedValue(null);
    prisma.site.create.mockResolvedValue({
      id: 1,
      userId: 10,
      url: 'https://example.com/',
      strategy: Strategy.MOBILE,
      dropThreshold: 10,
      createdAt: new Date(),
    });

    const site = await service.createSite(10, {
      url: 'https://example.com',
      strategy: Strategy.MOBILE,
    });

    expect(site.id).toBe(1);
    expect(prisma.site.create).toHaveBeenCalledTimes(1);
  });

  it('rejects private URLs and enforces max 5 sites per user', async () => {
    const { prisma, service } = createMocks();

    await expect(
      service.createSite(10, { url: 'http://127.0.0.1:3000' }),
    ).rejects.toThrow(BadRequestException);

    prisma.site.count.mockResolvedValue(MAX_SITES_PER_USER);
    await expect(
      service.createSite(10, { url: 'https://example.com' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces site ownership on delete, check, and history', async () => {
    const { prisma, service } = createMocks();

    prisma.site.findUnique.mockResolvedValue(null);
    await expect(service.deleteSite(10, 999)).rejects.toThrow(NotFoundException);

    prisma.site.findUnique.mockResolvedValue({
      id: 1,
      userId: 22,
      url: 'https://example.com/',
      strategy: Strategy.MOBILE,
      dropThreshold: 10,
    });
    await expect(service.deleteSite(10, 1)).rejects.toThrow(ForbiddenException);
    await expect(service.runManualCheck(10, 1)).rejects.toThrow(ForbiddenException);
    await expect(service.getHistory(10, 1, 30)).rejects.toThrow(ForbiddenException);
  });
});
