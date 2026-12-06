import { Controller, Get, Inject, Module } from '@nestjs/common';
import { AppConfigService, EndpointStatusSnapshot } from '../config/config.module.ts';

@Controller('api/status')
export class StatusController {
  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
  ) {}

  @Get()
  getStatus(): EndpointStatusSnapshot {
    return this.config.getStatusSnapshot();
  }
}

@Module({
  controllers: [StatusController],
})
export class StatusModule {}
