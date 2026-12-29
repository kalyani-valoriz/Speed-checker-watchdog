import { Module } from '@nestjs/common';
import { ChecksService } from './checks.service.js';

@Module({
  providers: [ChecksService],
  exports: [ChecksService],
})
export class ChecksModule {}
