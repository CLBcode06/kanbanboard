import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from '../test/testDb.ts';
import { startTestServer } from '../test/testApp.ts';
import { users } from '../db/schema/index.ts';

vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

describe('/api/projects', () => {

    let api: Awaited<ReturnType<typeof startTestServer>>;
    let ownerId: string;

    beforeAll(async () => {
        api = await startTestServer();
    });

    afterAll(async () => {
        await api.close();  
    });

    beforeEach(async () => {
        await resetDb();

        // create a user for testing, to allow for project creation
        const { db } = await import('../db/index.ts');
        await db.insert(users).values({ id: "1", firstName: 'Edgar', lastName: 'Wright', email: 'EW@example.com', password: 'password' });
        ownerId = "1";
    });

    it('creates a new project and returns it', async () => {
        const res = await api.post('/api/projects', { name: 'New Project', ownerId });
        expect(res.status).toBe(201);
        expect(res.json.name).toBe('New Project');
        expect(res.json.ownerId).toBe(ownerId);
    });

    it('returns 400 when name or ownerId is missing', async () => {
        const noName = await api.post('/api/projects', { ownerId });
        expect(noName.status).toBe(400);

        const noOwnerId = await api.post('/api/projects', { name: 'Valid Name' });
        expect(noOwnerId.status).toBe(400);
    });

    it('returns 204 when a project is deleted', async () => {
        const created = await api.post('/api/projects', { name: 'Project to Delete', ownerId });
        const projectId = created.json.id;
        const deleteRes = await api.delete(`/api/projects/${projectId}`);
        expect(deleteRes.status).toBe(204);
    });

    it('returns 404 when trying to get a non-existent project', async () => {
        const res = await api.get('/api/projects/nonexistent');
        expect(res.status).toBe(404);
    });
});