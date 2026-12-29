import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Check, Site, Strategy } from '@prisma/client';
import { ChecksService } from '../checks/checks.service.js';
import { computeDropStatus, DropStatus } from '../common/drop-detection.js';
import { isPublicHttpUrl } from '../common/url-validator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSiteDto } from './dto/create-site.dto.js';

export const MAX_SITES_PER_USER = 5;

export interface SiteWithLatest extends Site {
  latestCheck: Check | null;
  dropStatus: DropStatus;
}

export interface SiteHistoryResponse {
  site: Site;
  dropStatus: DropStatus;
  checks: Check[];
}

@Injectable()
export class SitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checksService: ChecksService,
  ) {}

  async listSites(userId: number): Promise<SiteWithLatest[]> {
    const sites = await this.prisma.site.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        checks: {
          orderBy: { runAt: 'desc' },
          take: 10,
        },
      },
    });

    return sites.map(({ checks, ...site }) => ({
      ...site,
      latestCheck: checks[0] ?? null,
      dropStatus: computeDropStatus(checks, site.dropThreshold),
    }));
  }

  async createSite(userId: number, dto: CreateSiteDto): Promise<Site> {
    if (!isPublicHttpUrl(dto.url)) {
      throw new BadRequestException(
        'url must be a valid public http or https URL (localhost and private IP ranges are not allowed)',
      );
    }

    const existingCount = await this.prisma.site.count({ where: { userId } });
    if (existingCount >= MAX_SITES_PER_USER) {
      throw new BadRequestException(
        `You can monitor at most ${MAX_SITES_PER_USER} sites per account`,
      );
    }

    const normalizedUrl = new URL(dto.url.trim()).toString();
    const strategy = dto.strategy ?? Strategy.MOBILE;

    const duplicate = await this.prisma.site.findUnique({
      where: {
        userId_url_strategy: {
          userId,
          url: normalizedUrl,
          strategy,
        },
      },
    });
    if (duplicate) {
      throw new ConflictException('You are already monitoring this URL and strategy');
    }

    return this.prisma.site.create({
      data: {
        userId,
        url: normalizedUrl,
        strategy,
        dropThreshold: dto.dropThreshold ?? 10,
      },
    });
  }

  async deleteSite(userId: number, siteId: number): Promise<{ deleted: true }> {
    await this.findOwnedSiteOrThrow(userId, siteId);
    await this.prisma.site.delete({ where: { id: siteId } });
    return { deleted: true };
  }

  async runManualCheck(userId: number, siteId: number): Promise<Check> {
    await this.findOwnedSiteOrThrow(userId, siteId);
    return this.checksService.runCheckForSite(siteId);
  }

  async getHistory(
    userId: number,
    siteId: number,
    days = 30,
  ): Promise<SiteHistoryResponse> {
    const site = await this.findOwnedSiteOrThrow(userId, siteId);
    const clampedDays = Math.min(Math.max(days, 1), 365);
    const since = new Date(Date.now() - clampedDays * 24 * 60 * 60 * 1000);

    const checksAsc = await this.prisma.check.findMany({
      where: {
        siteId,
        runAt: { gte: since },
      },
      orderBy: { runAt: 'asc' },
    });

    const checksDesc = [...checksAsc].reverse();
    const dropStatus = computeDropStatus(checksDesc, site.dropThreshold);

    return {
      site,
      dropStatus,
      checks: checksAsc,
    };
  }

  private async findOwnedSiteOrThrow(userId: number, siteId: number): Promise<Site> {
    const site = await this.prisma.site.findUnique({ where: { id: siteId } });
    if (!site) {
      throw new NotFoundException(`Site ${siteId} not found`);
    }
    if (site.userId !== userId) {
      throw new ForbiddenException('You do not have access to this site');
    }
    return site;
  }
}
