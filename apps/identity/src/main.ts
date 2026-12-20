import { existsSync } from 'node:fs';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { AppConfig } from './shared/config/app-config';

async function bootstrap(): Promise<void> {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const config = app.get(AppConfig);
  await app.listen(config.port);
  Logger.log(`Identity service listening on port ${config.port}`, 'Bootstrap');
}

void bootstrap();
