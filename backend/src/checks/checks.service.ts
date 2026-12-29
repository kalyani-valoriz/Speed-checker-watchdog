import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Check, CheckStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

interface PageSpeedResponse {
  lighthouseResult?: {
    categories?: {
      performance?: {
        score?: number | null;
      };
    };
    audits?: {
      'largest-contentful-paint'?: { numericValue?: number };
      'cumulative-layout-shift'?: { numericValue?: number };
      'total-blocking-time'?: { numericValue?: number };
    };
  };
  error?: {
    message?: string;
  };
}

@Injectable()
export class ChecksService {
  private readonly logger = new Logger(ChecksService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Runs a PageSpeed Insights check for a site and persists either a SUCCESS or FAILED row.
   * Never throws on Google API / network failures so callers and cron jobs stay resilient.
   */
  async runCheckForSite(siteId: number): Promise<Check> {
    const site = await this.prisma.site.findUnique({ where: { id: siteId } });
    if (!site) {
      throw new NotFoundException(`Site ${siteId} not found`);
    }

    const apiKey = process.env.PAGESPEED_API_KEY?.trim();
    const strategyParam = site.strategy === 'DESKTOP' ? 'desktop' : 'mobile';
    const endpoint = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
    endpoint.searchParams.set('url', site.url);
    endpoint.searchParams.set('strategy', strategyParam);
    endpoint.searchParams.set('category', 'performance');
    if (apiKey && apiKey !== 'your-google-key' && apiKey !== 'your-google-pagespeed-api-key') {
      endpoint.searchParams.set('key', apiKey);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);

    try {
      const response = await fetch(endpoint.toString(), {
        method: 'GET',
        signal: controller.signal,
      });

      const body = (await response.json().catch(() => null)) as PageSpeedResponse | null;
      if (!response.ok) {
        const reason = body?.error?.message ?? `PageSpeed API returned HTTP ${response.status}`;
        return this.saveFailedCheck(site.id, reason);
      }

      const rawScore = body?.lighthouseResult?.categories?.performance?.score;
      const audits = body?.lighthouseResult?.audits;
      if (typeof rawScore !== 'number' || !audits) {
        return this.saveFailedCheck(
          site.id,
          'PageSpeed API response missing lighthouseResult performance metrics',
        );
      }

      const performanceScore = Math.round(rawScore * 100);
      const lcpRaw = audits['largest-contentful-paint']?.numericValue;
      const clsRaw = audits['cumulative-layout-shift']?.numericValue;
      const tbtRaw = audits['total-blocking-time']?.numericValue;

      return await this.prisma.check.create({
        data: {
          siteId: site.id,
          status: CheckStatus.SUCCESS,
          performanceScore,
          lcpMs: typeof lcpRaw === 'number' ? Math.round(lcpRaw) : null,
          cls: typeof clsRaw === 'number' ? Number(clsRaw.toFixed(4)) : null,
          tbtMs: typeof tbtRaw === 'number' ? Math.round(tbtRaw) : null,
        },
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.name === 'AbortError'
            ? 'PageSpeed API request timed out after 45s'
            : error.message
          : 'Unknown error calling PageSpeed API';
      this.logger.warn(`Check failed for site ${site.id} (${site.url}): ${message}`);
      return this.saveFailedCheck(site.id, message);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async saveFailedCheck(siteId: number, errorMessage: string): Promise<Check> {
    return this.prisma.check.create({
      data: {
        siteId,
        status: CheckStatus.FAILED,
        errorMessage: errorMessage.slice(0, 500),
      },
    });
  }
}
