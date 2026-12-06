import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.ts';
import { ApiLoggerModule } from './common/logger/api-logger.module.ts';
import { McpClientModule } from './mcp/mcp-client.module.ts';
import { VerificationModule } from './verification/verification.module.ts';
import { DealsModule } from './deals/deals.module.ts';
import { StatusModule } from './status/status.module.ts';

@Module({
  imports: [
    ConfigModule,
    ApiLoggerModule,
    McpClientModule,
    VerificationModule,
    DealsModule,
    StatusModule,
  ],
})
export class AppModule {}
