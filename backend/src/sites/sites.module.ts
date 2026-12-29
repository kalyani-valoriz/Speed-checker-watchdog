import { Module } from '@nestjs/common';
import { ChecksModule } from '../checks/checks.module.js';
import { SitesController } from './sites.controller.js';
import { SitesService } from './sites.service.js';

@Module({
  imports: [ChecksModule],
  controllers: [SitesController],
  providers: [SitesService],
})
export class SitesModule {}
