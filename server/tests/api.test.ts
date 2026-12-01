/**
 * API tests with mocked database models and AI client: no MongoDB,
 * Gemini or Cloudinary needed. Run with `npm test`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

const { users, thumbnailMocks, generateContent } = vi.hoisted(() => ({
    users: new Map<string, any>(),
    thumbnailMocks: {
        create: vi.fn(),
        find: vi.fn(),
        findOne: vi.fn(),
        findOneAndDelete: vi.fn(),
        findByIdAndDelete: vi.fn(),
    },
    generateContent: vi.fn(),
}));

vi.mock('../configs/ai', () => ({ default: { models: { generateContent } } }));

vi.mock('../models/user', () => {
    let nextId = 1;
    function User(this: any, data: any) {
        Object.assign(this, data);
        this._id = `u${nextId++}`;
        this.save = async () => { users.set(this.email, this); return this; };
    }
    (User as any).findOne = async ({ email }: { email: string }) => users.get(email) ?? null;
    (User as any).findById = (id: string) => ({
        select: async () => {
            const u = [...users.values()].find((x) => x._id === id);
            return u ? { _id: u._id, name: u.name, email: u.email } : null;
        },
    });
    return { default: User };
});

vi.mock('../models/Thumbnail', () => ({ default: thumbnailMocks }));

import { createApp } from '../app';

const VALID_ID = '64b7f9c2a1b2c3d4e5f60718';

const signUp = async (agent: ReturnType<typeof request.agent>, email = 'a@example.com') =>
    agent.post('/api/auth/register').send({ name: 'Asha', email, password: 'secret123' });

beforeEach(() => {
    users.clear();
    Object.values(thumbnailMocks).forEach((m) => m.mockReset());
    generateContent.mockReset();
    delete process.env.RATE_LIMIT_IN_TESTS;
});

describe('health', () => {
    it('reports degraded when the database is not connected', async () => {
        const res = await request(createApp()).get('/health');
        expect(res.status).toBe(503);
        expect(res.body).toEqual({ status: 'degraded', database: 'disconnected' });
    });
});

describe('auth', () => {
    it('signs up, keeps the session, and verifies the user', async () => {
        const agent = request.agent(createApp());
        const res = await signUp(agent);
        expect(res.status).toBe(200);
        expect(res.body.user.email).toBe('a@example.com');
        expect(res.headers['set-cookie']?.[0]).toMatch(/connect\.sid=/);

        const verify = await agent.get('/api/auth/verify');
        expect(verify.status).toBe(200);
        expect(verify.body.user.email).toBe('a@example.com');
    });

    it('stores a hashed password, never the plain one', async () => {
        await signUp(request.agent(createApp()));
        const stored = users.get('a@example.com');
        expect(stored.password).not.toBe('secret123');
        expect(await bcrypt.compare('secret123', stored.password)).toBe(true);
    });

    it('normalises email case so the same person cannot sign up twice', async () => {
        const app = createApp();
        await signUp(request.agent(app), 'a@example.com');
        const res = await signUp(request.agent(app), '  A@Example.COM ');
        expect(res.status).toBe(400);
        expect(res.body.message).toBe('User already exists');
    });

    it.each([
        [{ name: 'Asha', email: 'a@example.com' }, 'Invalid password'],
        [{ name: 'Asha', email: 'not-an-email', password: 'secret123' }, 'Invalid email'],
        [{ name: '', email: 'a@example.com', password: 'secret123' }, 'Invalid name'],
        [{ name: 'Asha', email: 'a@example.com', password: '123' }, 'Invalid password'],
    ])('rejects bad sign-up input %j with 400', async (body, message) => {
        const res = await request(createApp()).post('/api/auth/register').send(body);
        expect(res.status).toBe(400);
        expect(res.body.message).toContain(message);
    });

    it('logs in with the right password and rejects the wrong one', async () => {
        const app = createApp();
        await signUp(request.agent(app));

        const bad = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'nope' });
        expect(bad.status).toBe(400);
        expect(bad.body.message).toBe('Invalid email or password');

        const agent = request.agent(app);
        const good = await agent.post('/api/auth/login').send({ email: 'A@example.com', password: 'secret123' });
        expect(good.status).toBe(200);
        expect((await agent.get('/api/auth/verify')).status).toBe(200);
    });

    it('logout ends the session', async () => {
        const agent = request.agent(createApp());
        await signUp(agent);
        const out = await agent.post('/api/auth/logout');
        expect(out.status).toBe(200);
        expect((await agent.get('/api/auth/verify')).status).toBe(401);
    });

    it('blocks the 11th login attempt on the same account within 15 minutes', async () => {
        process.env.RATE_LIMIT_IN_TESTS = '1';
        const app = createApp();
        const attempt = () =>
            request(app).post('/api/auth/login').send({ email: 'target@example.com', password: 'guess' });
        for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(400);
        const blocked = await attempt();
        expect(blocked.status).toBe(429);
        expect(blocked.body.message).toMatch(/Too many login attempts/);
    });
});

describe('protected routes', () => {
    it.each([
        ['get', '/api/user/thumbnails'],
        ['post', '/api/thumbnail/generate'],
        ['delete', `/api/thumbnail/delete/${VALID_ID}`],
    ] as const)('%s %s requires login', async (method, url) => {
        const res = await request(createApp())[method](url);
        expect(res.status).toBe(401);
    });
});

describe('thumbnails', () => {
    it('rejects an unknown style with 400 before touching the database or AI', async () => {
        const agent = request.agent(createApp());
        await signUp(agent);
        const res = await agent.post('/api/thumbnail/generate').send({ title: 'My video', style: 'Spooky' });
        expect(res.status).toBe(400);
        expect(res.body.message).toContain('Invalid style');
        expect(thumbnailMocks.create).not.toHaveBeenCalled();
        expect(generateContent).not.toHaveBeenCalled();
    });

    it('rejects an overly long title', async () => {
        const agent = request.agent(createApp());
        await signUp(agent);
        const res = await agent.post('/api/thumbnail/generate').send({ title: 'x'.repeat(101), style: 'Minimalist' });
        expect(res.status).toBe(400);
        expect(res.body.message).toContain('Invalid title');
    });

    it('limits generation to 10 per hour per user', async () => {
        process.env.RATE_LIMIT_IN_TESTS = '1';
        const agent = request.agent(createApp());
        await signUp(agent, 'busy@example.com');
        // Invalid bodies: counted by the limiter, but never reach the paid AI call
        const send = () => agent.post('/api/thumbnail/generate').send({ title: '' , style: 'Minimalist' });
        for (let i = 0; i < 10; i++) expect((await send()).status).toBe(400);
        expect((await send()).status).toBe(429);
        expect(generateContent).not.toHaveBeenCalled();
    });

    it('rejects a malformed id with 400 instead of a server error', async () => {
        const agent = request.agent(createApp());
        await signUp(agent);
        const res = await agent.delete('/api/thumbnail/delete/not-an-id');
        expect(res.status).toBe(400);
        expect(thumbnailMocks.findOneAndDelete).not.toHaveBeenCalled();
    });

    it("only deletes the user's own thumbnail", async () => {
        const agent = request.agent(createApp());
        const signup = await signUp(agent);
        thumbnailMocks.findOneAndDelete.mockResolvedValue(null); // owned by someone else

        const res = await agent.delete(`/api/thumbnail/delete/${VALID_ID}`);
        expect(res.status).toBe(404);
        expect(thumbnailMocks.findOneAndDelete).toHaveBeenCalledWith({
            _id: VALID_ID,
            userId: signup.body.user._id,
        });
    });

    it('lists only the logged-in user\'s thumbnails', async () => {
        const agent = request.agent(createApp());
        const signup = await signUp(agent);
        const chain = { select: vi.fn().mockReturnThis(), sort: vi.fn().mockReturnThis(), lean: vi.fn().mockResolvedValue([]) };
        thumbnailMocks.find.mockReturnValue(chain);

        const res = await agent.get('/api/user/thumbnails');
        expect(res.status).toBe(200);
        expect(thumbnailMocks.find).toHaveBeenCalledWith({ userId: signup.body.user._id });
    });
});
