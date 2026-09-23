import type { NestExpressApplication } from '@nestjs/platform-express';
import { IUnitOfWork } from '../../src/application/common/interfaces/unit-of-work.interface';
import { ADMIN, createTestApp, http, login, register, waitFor } from './support/test-app';

type Json = Record<string, any>;

describe('API (e2e, SQL Server thật)', () => {
  let app: NestExpressApplication;
  let adminToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await login(app, ADMIN.email, ADMIN.password);
  });

  afterAll(async () => {
    await app.close();
  });

  const asAdmin = () => ({ Authorization: `Bearer ${adminToken}` });

  describe('auth', () => {
    it('admin login returns isAdmin + all permissions, JWT carries identity only', async () => {
      const res = await http(app).post('/api/v1/auth/login').send(ADMIN).expect(200);
      const body = res.body as Json;

      expect(body.user.isAdmin).toBe(true);
      expect(body.user.roles).toEqual(['Admin']);
      expect(body.user.permissions).toEqual(
        expect.arrayContaining([{ code: 'ROLE', c: true, r: true, u: true, d: true }]),
      );
      expect(body.accessTokenExpiresAt).toMatch(/Z$/);

      const payload = JSON.parse(Buffer.from(String(body.accessToken).split('.')[1], 'base64url').toString());
      expect(Object.keys(payload).sort()).toEqual(['aud', 'email', 'exp', 'iat', 'iss', 'jti', 'name', 'nbf', 'sub']);
      expect(payload.email).toBe(ADMIN.email);
    });

    it('GET /auth/me returns the current user and effective permissions', async () => {
      const res = await http(app).get('/api/v1/auth/me').set(asAdmin()).expect(200);
      expect(res.body).toMatchObject({ email: ADMIN.email, fullName: 'E2E Admin', isAdmin: true });
    });

    it('401 is a ProblemDetails with traceId', async () => {
      const res = await http(app).get('/api/v1/auth/me').expect(401);

      expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(res.body).toMatchObject({
        type: 'https://tools.ietf.org/html/rfc9110#section-15.5.2',
        status: 401,
        instance: '/api/v1/auth/me',
      });
      expect(res.body.traceId).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/);
    });

    it('wrong password → 401 ProblemDetails', async () => {
      const res = await http(app)
        .post('/api/v1/auth/login')
        .send({ email: ADMIN.email, password: 'wrong' })
        .expect(401);
      expect(res.body.detail).toBe('Email hoặc mật khẩu không đúng.');
    });

    it('400 validation errors keyed by camelCase field', async () => {
      const res = await http(app)
        .post('/api/v1/auth/register')
        .send({ email: 'not-an-email', password: 'weak', fullName: '' })
        .expect(400);

      expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(Object.keys(res.body.errors).sort()).toEqual(['email', 'fullName', 'password']);
      expect(res.body.errors.password).toEqual(
        expect.arrayContaining(['Mật khẩu tối thiểu 8 ký tự.', 'Mật khẩu phải có ít nhất 1 chữ hoa.']),
      );
    });

    it('refresh token rotation detects reuse and revokes every session', async () => {
      const auth = await register(app);

      const rotated = await http(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: auth.refreshToken })
        .expect(200);
      const newToken = (rotated.body as Json).refreshToken as string;
      expect(newToken).not.toBe(auth.refreshToken);

      await http(app).post('/api/v1/auth/refresh').send({ refreshToken: auth.refreshToken }).expect(401); // dùng lại
      await http(app).post('/api/v1/auth/refresh').send({ refreshToken: newToken }).expect(401); // đã bị thu hồi theo
    });

    it('logout returns 204', async () => {
      const auth = await register(app);
      await http(app).post('/api/v1/auth/logout').send({ refreshToken: auth.refreshToken }).expect(204);
      await http(app).post('/api/v1/auth/refresh').send({ refreshToken: auth.refreshToken }).expect(401);
    });
  });

  describe('permissions', () => {
    it('a new user is forbidden until granted a per-account permission (effective immediately)', async () => {
      const user = await register(app);
      const asUser = { Authorization: `Bearer ${user.accessToken}` };

      const denied = await http(app).get('/api/v1/roles').set(asUser).expect(403);
      expect(denied.body.title).toBe('Không đủ quyền');

      const activities = (await http(app).get('/api/v1/activities').set(asAdmin()).expect(200)).body as Json[];
      const roleActivityId = activities.find((a) => a.code === 'ROLE')!.id as string;
      const granted = await http(app)
        .put(`/api/v1/users/${user.user.id}/permissions`)
        .set(asAdmin())
        .send({ activities: [{ activityId: roleActivityId, c: false, r: true, u: false, d: false }] })
        .expect(200);
      expect(granted.body.effective).toEqual([expect.objectContaining({ code: 'ROLE', r: true, d: false })]);

      // Không cần đăng nhập lại — JWT không chứa quyền, cache đã được invalidate.
      await http(app).get('/api/v1/roles').set(asUser).expect(200);
      await http(app).delete('/api/v1/roles/00000000-0000-0000-0000-000000000001').set(asUser).expect(403);
    });

    it('locking an account removes every permission immediately', async () => {
      const user = await register(app);
      const activities = (await http(app).get('/api/v1/activities').set(asAdmin())).body as Json[];
      await http(app)
        .put(`/api/v1/users/${user.user.id}/permissions`)
        .set(asAdmin())
        .send({ activities: [{ activityId: activities[0].id, c: false, r: true, u: false, d: false }] })
        .expect(200);

      await http(app).patch(`/api/v1/users/${user.user.id}`).set(asAdmin()).send({ isActive: false }).expect(200);

      await http(app)
        .get('/api/v1/activities')
        .set({ Authorization: `Bearer ${user.accessToken}` })
        .expect(403);
    });
  });

  describe('roles CRUD + soft delete + audit', () => {
    it('201 + Location on create, 204 on delete, then 404 (soft deleted with audit columns)', async () => {
      const created = await http(app)
        .post('/api/v1/roles')
        .set(asAdmin())
        .send({ name: `Role ${Date.now()}`, activities: [] })
        .expect(201);
      const roleId = (created.body as Json).id as string;
      expect(created.headers.location).toBe(`/api/v1/roles/${roleId}`);

      await http(app).delete(`/api/v1/roles/${roleId}`).set(asAdmin()).expect(204);
      await http(app).get(`/api/v1/roles/${roleId}`).set(asAdmin()).expect(404);

      const me = (await http(app).get('/api/v1/auth/me').set(asAdmin())).body as Json;
      // Ghi rõ isDeleted để đọc bản ghi đã xóa (≈ IgnoreQueryFilters) — chỉ để kiểm tra trong test.
      const row = await app
        .get(IUnitOfWork)
        .repository('sysRole')
        .findFirst({ where: { id: roleId, isDeleted: true } });
      expect(row).toMatchObject({
        isDeleted: true,
        createdById: me.id,
        createdName: 'E2E Admin',
        updater: 'E2E Admin',
      });
      expect(row!.updatedDate).toBeInstanceOf(Date);
    });

    it('the Admin role cannot be edited or deleted', async () => {
      const roles = (await http(app).get('/api/v1/roles').set(asAdmin())).body as Json[];
      const admin = roles.find((r) => r.isAdmin)!;
      await http(app).delete(`/api/v1/roles/${admin.id}`).set(asAdmin()).expect(409);
      await http(app).put(`/api/v1/roles/${admin.id}`).set(asAdmin()).send({ name: 'X', activities: [] }).expect(409);
    });

    it('invalid :id → 404, dates are UTC ISO strings with Z', async () => {
      await http(app).get('/api/v1/roles/not-a-guid').set(asAdmin()).expect(404);
      const users = (await http(app).get('/api/v1/users?pageSize=1').set(asAdmin()).expect(200)).body as Json;
      expect(users).toMatchObject({ page: 1, pageSize: 1 });
      expect(users.items[0].createdDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });
  });

  describe('API log (Sys_LogApi)', () => {
    it('finds a failed request by the ProblemDetails traceId; the password in the register body is masked', async () => {
      const user = await register(app);
      const denied = await http(app)
        .get('/api/v1/roles')
        .set({ Authorization: `Bearer ${user.accessToken}` })
        .expect(403);
      const traceId = (denied.body as Json).traceId as string;

      const logs = await waitFor(async () => {
        const res = await http(app).get('/api/v1/api-logs').query({ traceId }).set(asAdmin()).expect(200);
        return (res.body as Json).totalCount > 0 ? (res.body as Json) : undefined;
      });
      expect(logs.items[0]).toMatchObject({
        traceId,
        statusCode: 403,
        method: 'GET',
        url: '/api/v1/roles',
        userId: user.user.id,
        userName: user.user.email,
      });

      const registerLog = await waitFor(async () => {
        const res = await http(app)
          .get('/api/v1/api-logs')
          .query({ url: '/auth/register', statusCode: 200, pageSize: 1 })
          .set(asAdmin())
          .expect(200);
        return (res.body as Json).items[0] as Json | undefined;
      });
      const detail = (await http(app).get(`/api/v1/api-logs/${registerLog.id}`).set(asAdmin()).expect(200))
        .body as Json;
      expect(detail.request).not.toContain('Secret@123');
      expect(JSON.parse(detail.request as string).password).toBe('***');
      expect(JSON.parse(detail.response as string).accessToken).toBe('***');
    });

    it('GET requests that succeed are not logged; api-logs itself is excluded', async () => {
      const res = await http(app).get('/api/v1/api-logs').query({ method: 'GET', statusCode: 200 }).set(asAdmin());
      expect((res.body as Json).items.every((i: Json) => i.statusCode >= 400 || i.method !== 'GET')).toBe(true);
    });
  });

  it('GET /health → Healthy', async () => {
    const res = await http(app).get('/health').expect(200);
    expect(res.text).toBe('Healthy');
  });
});
