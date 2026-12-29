import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/jwt.strategy.js';
import { CreateSiteDto } from './dto/create-site.dto.js';
import { SitesService } from './sites.service.js';

interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

@ApiTags('sites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sites')
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get()
  @ApiOperation({ summary: 'List all sites belonging to the authenticated user' })
  listSites(@Req() req: AuthenticatedRequest) {
    return this.sitesService.listSites(req.user.userId);
  }

  @Post()
  @ApiOperation({ summary: 'Add a public URL to monitor (max 5 per user)' })
  createSite(@Req() req: AuthenticatedRequest, @Body() dto: CreateSiteDto) {
    return this.sitesService.createSite(req.user.userId, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a monitored site and its check history' })
  deleteSite(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.sitesService.deleteSite(req.user.userId, id);
  }

  @Post(':id/check')
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  @ApiOperation({ summary: 'Run an on-demand PageSpeed check (max 10/hour)' })
  runCheck(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.sitesService.runManualCheck(req.user.userId, id);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Get historical checks for a site' })
  @ApiQuery({ name: 'days', required: false, type: Number, example: 30 })
  getHistory(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Query('days') days?: string,
  ) {
    const parsedDays = days ? Number.parseInt(days, 10) : 30;
    return this.sitesService.getHistory(
      req.user.userId,
      id,
      Number.isNaN(parsedDays) ? 30 : parsedDays,
    );
  }
}
