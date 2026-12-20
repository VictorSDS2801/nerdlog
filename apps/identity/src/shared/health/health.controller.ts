import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

export interface HealthResponse {
  status: 'ok' | 'error';
  checks: { database: 'up' | 'down' };
}

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  async check(): Promise<HealthResponse> {
    if (!(await this.isDatabaseUp())) {
      const body: HealthResponse = { status: 'error', checks: { database: 'down' } };
      throw new ServiceUnavailableException(body);
    }
    return { status: 'ok', checks: { database: 'up' } };
  }

  private async isDatabaseUp(): Promise<boolean> {
    try {
      const db = this.connection.db;
      if (!db) {
        return false;
      }
      await db.admin().ping();
      return true;
    } catch {
      return false;
    }
  }
}
