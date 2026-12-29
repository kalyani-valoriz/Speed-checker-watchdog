import { Test, TestingModule } from '@nestjs/testing';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { SitesController } from './sites.controller.js';
import { SitesService } from './sites.service.js';

describe('SitesController', () => {
  let controller: SitesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SitesController],
      providers: [
        {
          provide: SitesService,
          useValue: {
            listSites: vi.fn(),
            createSite: vi.fn(),
            deleteSite: vi.fn(),
            runManualCheck: vi.fn(),
            getHistory: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<SitesController>(SitesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
