import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../src/api/configure-app';
import { AppModule } from '../../../src/app.module';
import { DatabaseInitializer } from '../../../src/infrastructure/seed/database-initializer';

export const ADMIN = { email: 'admin@e2e.local', password: 'Admin@12345' };

/** App đầy đủ như production (cùng pipeline configureApp) trên database test. */
export async function createTestApp(): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false, rawBody: true });
  configureApp(app);
  await app.get(DatabaseInitializer).initialize();
  await app.init();
  return app;
}

export function http(app: NestExpressApplication) {
  return request(app.getHttpServer());
}

export async function login(app: NestExpressApplication, email: string, password: string): Promise<string> {
  const res = await http(app).post('/api/v1/auth/login').send({ email, password }).expect(200);
  return (res.body as { accessToken: string }).accessToken;
}

export async function register(app: NestExpressApplication) {
  const email = `it${Date.now()}${Math.floor(Math.random() * 1e6)}@test.local`;
  const res = await http(app)
    .post('/api/v1/auth/register')
    .send({ email, password: 'Secret@123', fullName: 'IT user' })
    .expect(200);
  return res.body as { accessToken: string; refreshToken: string; user: { id: string; email: string } };
}

/** Chờ writer nền ghi log API (lô 2 giây). */
export async function waitFor<T>(probe: () => Promise<T | undefined>, timeoutMs = 15_000): Promise<T> {
  const started = Date.now();
  for (;;) {
    const value = await probe();
    if (value !== undefined) return value;
    if (Date.now() - started > timeoutMs) throw new Error('Hết thời gian chờ');
    await new Promise((r) => setTimeout(r, 500));
  }
}
