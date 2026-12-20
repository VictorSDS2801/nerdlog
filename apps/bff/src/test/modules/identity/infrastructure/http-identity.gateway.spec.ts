import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { HttpIdentityGateway } from '../../../../modules/identity/infrastructure/http-identity.gateway';
import { AppConfig } from '../../../../shared/config/app-config';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

async function listen(handler: Handler): Promise<{ server: Server; baseUrl: string }> {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

function close(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  });
}

function buildGateway(baseUrl: string): HttpIdentityGateway {
  return new HttpIdentityGateway(
    AppConfig.fromEnv({ IDENTITY_SERVICE_URL: baseUrl, DOWNSTREAM_TIMEOUT_MS: '100' }),
  );
}

describe('HttpIdentityGateway', () => {
  const servers: Server[] = [];

  afterEach(async () => {
    await Promise.all(servers.splice(0).map(close));
  });

  async function startFakeIdentity(handler: Handler): Promise<string> {
    const { server, baseUrl } = await listen(handler);
    servers.push(server);
    return baseUrl;
  }

  it('is healthy when identity answers 200 on /health', async () => {
    let requestedPath: string | undefined;
    const baseUrl = await startFakeIdentity((req, res) => {
      requestedPath = req.url;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
    });

    await expect(buildGateway(baseUrl).isHealthy()).resolves.toBe(true);
    expect(requestedPath).toBe('/health');
  });

  it('is not healthy when identity answers 503', async () => {
    const baseUrl = await startFakeIdentity((_req, res) => {
      res.writeHead(503);
      res.end();
    });

    await expect(buildGateway(baseUrl).isHealthy()).resolves.toBe(false);
  });

  it('is not healthy when the connection is refused', async () => {
    const { server, baseUrl } = await listen((_req, res) => res.end());
    await close(server);

    await expect(buildGateway(baseUrl).isHealthy()).resolves.toBe(false);
  });

  it('is not healthy when identity does not answer within the timeout', async () => {
    const baseUrl = await startFakeIdentity(() => {});

    await expect(buildGateway(baseUrl).isHealthy()).resolves.toBe(false);
  });
});
