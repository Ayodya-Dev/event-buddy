import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createTestApp,
  createUser,
  deleteUsers,
  bearer,
  TestUser,
} from './setup';
import { Role } from '../src/types/role.enum';
import { PrismaService } from '../src/prisma/prisma.service';

describe('RBAC enforcement over HTTP', () => {
  let app: INestApplication;
  let http: App;
  const created: string[] = [];

  let user: TestUser;
  let viewer: TestUser;
  let worker1: TestUser;
  let worker2: TestUser;
  let admin: TestUser;
  let superAdmin: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    http = app.getHttpServer() as App;

    user = await createUser(app, [Role.USER]);
    viewer = await createUser(app, [Role.VIEWER]);
    worker1 = await createUser(app, [Role.WORKER]);
    worker2 = await createUser(app, [Role.WORKER]);
    admin = await createUser(app, [Role.ADMIN]);
    superAdmin = await createUser(app, [Role.SUPER_ADMIN]);
    created.push(
      user.id,
      viewer.id,
      worker1.id,
      worker2.id,
      admin.id,
      superAdmin.id,
    );
  }, 30_000);

  afterAll(async () => {
    await deleteUsers(app, created);
    await app.close();
  });

  describe('authentication', () => {
    it('rejects an unauthenticated request to a guarded route', async () => {
      await request(http).get('/v1/admin/leads').expect(401);
    });

    it('rejects a garbage token', async () => {
      await request(http)
        .get('/v1/admin/leads')
        .set(bearer('not-a-jwt'))
        .expect(401);
    });

    it('rejects a tampered token signature', async () => {
      const [header, payload, sig] = superAdmin.token.split('.');
      const forged = `${header}.${payload}.${sig.slice(0, -2)}xx`;

      await request(http)
        .get('/v1/admin/leads')
        .set(bearer(forged))
        .expect(401);
    });
  });

  describe('ceremonies & worker lead isolation', () => {
    it('serves the active ceremony publicly', async () => {
      await request(http).get('/v1/public/ceremony/active').expect(200);
    });

    it('403s a plain USER on admin leads', async () => {
      await request(http)
        .get('/v1/admin/leads')
        .set(bearer(user.token))
        .expect(403);
    });

    it('403s a VIEWER trying to create a ceremony', async () => {
      await request(http)
        .post('/v1/admin/ceremonies')
        .set(bearer(viewer.token))
        .send({ name: `Blocked ${randomUUID()}` })
        .expect(403);
    });

    it('isolates worker leads so worker2 cannot access worker1 leads', async () => {
      const prisma = app.get(PrismaService);
      const ceremony = await prisma.ceremony.create({
        data: {
          name: `Test Ceremony ${randomUUID()}`,
          slug: `test-ceremony-${randomUUID().slice(0, 8)}`,
          isActive: false,
        },
      });

      const createdLead = await request(http)
        .post('/v1/admin/leads')
        .set(bearer(worker1.token))
        .send({
          ceremonyId: ceremony.id,
          fullName: 'Lead One',
          phone: '0771234567',
        })
        .expect(201);

      const leadId = createdLead.body.data.id;

      await request(http)
        .get(`/v1/admin/leads/${leadId}`)
        .set(bearer(worker2.token))
        .expect(403);

      await request(http)
        .get(`/v1/admin/leads/${leadId}`)
        .set(bearer(admin.token))
        .expect(200);

      await prisma.lead.delete({ where: { id: leadId } });
      await prisma.ceremony.delete({ where: { id: ceremony.id } });
    });

    it('403s a WORKER trying to approve a payment receipt', async () => {
      await request(http)
        .post('/v1/admin/payments/non-existent/approve')
        .set(bearer(worker1.token))
        .expect(403);
    });
  });

  describe('staff', () => {
    it('403s a WORKER on /v1/admin/staff', async () => {
      await request(http)
        .get('/v1/admin/staff')
        .set(bearer(worker1.token))
        .expect(403);
    });

    it('lets an ADMIN read staff but 403s creating staff', async () => {
      await request(http)
        .get('/v1/admin/staff')
        .set(bearer(admin.token))
        .expect(200);

      await request(http)
        .post('/v1/admin/staff')
        .set(bearer(admin.token))
        .send({
          email: 'should-never-exist@example.test',
          username: 'Nope',
          password: 'hunter22',
          roles: [Role.WORKER],
        })
        .expect(403);
    });

    it('lets a SUPER_ADMIN create a worker with referral profile', async () => {
      const email = `worker-int-${Date.now()}@example.test`;
      const res = await request(http)
        .post('/v1/admin/staff')
        .set(bearer(superAdmin.token))
        .send({
          email,
          username: 'Worker Test',
          password: 'hunter22',
          roles: [Role.WORKER],
          whatsappNumber: '0775551234',
          referralCode: `wt${Date.now().toString(36).slice(-4)}`,
        })
        .expect(201);

      created.push(res.body.data.id);
      expect(res.body.data.roles).toEqual([Role.WORKER]);
      expect(res.body.data.workerProfile.whatsappNumber).toBe('+94775551234');
    });
  });

  describe('health', () => {
    it('reports database up and serves liveness', async () => {
      const res = await request(http).get('/health').expect(200);
      expect(res.body.data.checks.database).toBe('up');
      await request(http).get('/health/live').expect(200);
    });
  });
});
