import { once } from 'node:events';
import { createServer, get, IncomingMessage, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';
import { Role } from '@asset-sg/shared/v2';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import { AssetRepo } from '@/features/assets/asset.repo';
import { FileS3Service } from '@/features/assets/files/file-s3.service';
import { FileRepo } from '@/features/assets/files/file.repo';
import { FileService } from '@/features/assets/files/file.service';
import { FilesController } from '@/features/assets/files/files.controller';

jest.mock('@/features/assets/files/file.service', () => ({ FileService: class FileService {} }));

describe(FilesController, () => {
  const s3Server = createServer((request, response) => {
    if (request.headers.range === 'bytes=0-0') {
      response.writeHead(206, { 'Content-Length': 1, 'Content-Range': 'bytes 0-0/8' });
      response.end('%');
    }
  });
  let app: INestApplication;
  let downloadUrl: string;

  beforeAll(async () => {
    s3Server.listen(0, '127.0.0.1');
    await once(s3Server, 'listening');
    const { port } = s3Server.address() as AddressInfo;
    jest.replaceProperty(process, 'env', {
      ...process.env,
      S3_ENDPOINT: `http://127.0.0.1:${port}`,
      S3_REGION: 'eu-central-1',
      S3_BUCKET_NAME: 'test',
      S3_ASSET_FOLDER: 'files',
      S3_ACCESS_KEY_ID: 'local',
      S3_SECRET_ACCESS_KEY: 'local',
      S3_SOCKET_TIMEOUT: '0',
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [FilesController],
      providers: [
        {
          provide: AssetRepo,
          useValue: { find: async () => ({ workgroupId: 1, files: [{ id: 2, name: 'test.pdf' }] }) },
        },
        { provide: FileRepo, useValue: {} },
        { provide: FileService, useValue: {} },
        FileS3Service,
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.use((request: Request, _response: Response, next: NextFunction) => {
      Object.assign(request, { user: { roles: new Map([[1, Role.Reader]]) } });
      next();
    });
    await app.listen(0, '127.0.0.1');
    downloadUrl = `${await app.getUrl()}/assets/1/files/2`;
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    app?.getHttpServer().closeAllConnections();
    s3Server.closeAllConnections();
    await app?.close();
    await new Promise<void>((resolve) => s3Server.close(() => resolve()));
  });

  it.each([
    { phase: 'before S3 sends headers', sendHeaders: false },
    { phase: 'after S3 starts sending the body', sendHeaders: true },
  ])('releases the S3 connection if the client aborts $phase', async ({ sendHeaders }) => {
    const signal = AbortSignal.timeout(3_000);
    const s3Request = once(s3Server, 'request', { signal }) as Promise<[IncomingMessage, ServerResponse]>;
    const client = get(downloadUrl);
    client.on('error', () => undefined);

    try {
      const [request, response] = await s3Request;
      if (sendHeaders) {
        const clientResponse = once(client, 'response', { signal }) as Promise<[IncomingMessage]>;
        response.writeHead(200, { 'Content-Length': 8, 'Content-Type': 'application/pdf' });
        response.write('%');

        const [incoming] = await clientResponse;
        incoming.on('error', () => undefined);
        const [chunk] = (await once(incoming, 'data', { signal })) as [Buffer];
        expect(chunk.toString()).toBe('%');
      }

      const s3SocketClosed = once(request.socket, 'close', { signal });
      client.destroy();
      await s3SocketClosed;
    } finally {
      client.destroy();
    }

    const range = await fetch(downloadUrl, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(3_000) });
    expect(range.status).toBe(206);
    expect(await range.text()).toBe('%');
  });
});
