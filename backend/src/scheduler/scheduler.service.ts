import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ChecksService } from '../checks/checks.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly checksService: ChecksService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDailyChecks(): Promise<void> {
    const sites = await this.prisma.site.findMany({
      select: { id: true, url: true, strategy: true },
    });

    this.logger.log(`Starting daily speed check for ${sites.length} site(s)`);

    for (const site of sites) {
      try {
        await this.checksService.runCheckForSite(site.id);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Unexpected error checking site ${site.id}: ${message}`);
      }
    }

    this.logger.log('Completed daily speed checks');
  }
}
