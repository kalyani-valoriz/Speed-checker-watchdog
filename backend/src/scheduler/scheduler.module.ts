import { Module } from '@nestjs/common';
import { ChecksModule } from '../checks/checks.module.js';
import { SchedulerService } from './scheduler.service.js';

@Module({
  imports: [ChecksModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
