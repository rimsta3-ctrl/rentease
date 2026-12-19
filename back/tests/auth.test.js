const jwt = require('jsonwebtoken');
const request = require('supertest');
const { PASSWORD, createApp, signup, useDatabase } = require('./helpers');
const User = require('../models/User');

useDatabase();
const app = createApp();

describe('signup', () => {
    test('creates a user and returns a token but no password', async () => {
        const res = await request(app).post('/api/users/signup')
            .send({ username: 'alice', email: 'Alice@Example.com', password: PASSWORD, role: 'Host' });
        expect(res.status).toBe(201);
        expect(Object.keys(res.body).sort()).toEqual(['_id', 'email', 'role', 'token', 'username']);
        expect(res.body).toMatchObject({ username: 'alice', email: 'alice@example.com', role: 'Host' });
    });

    test('the token expires after JWT_EXPIRES_IN', async () => {
        const { user } = await signup(app, 'alice');
        const { iat, exp } = jwt.decode(user.token);
        expect(exp - iat).toBe(3600);
    });

    test.each([
        ['invalid email', { email: 'nope' }],
        ['short password', { password: 'short' }],
        ['unknown role', { role: 'Admin' }],
        ['missing username', { username: undefined }],
    ])('rejects: %s', async (_name, change) => {
        const res = await request(app).post('/api/users/signup')
            .send({ username: 'bob', email: 'bob@example.com', password: PASSWORD, ...change });
        expect(res.status).toBe(400);
        expect(res.body.message).toContain(Object.keys(change)[0]);
        expect(await User.countDocuments()).toBe(0);
    });

    test('rejects an email or username that is already used', async () => {
        await signup(app, 'alice');
        const send = (body) => request(app).post('/api/users/signup').send({ password: PASSWORD, ...body });
        expect((await send({ username: 'other', email: 'alice@example.com' })).status).toBe(400);
        const res = await send({ username: 'alice', email: 'other@example.com' });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: 'This username is already in use.' });
    });
});

describe('login', () => {
    const login = (body) => request(app).post('/api/users/login').send(body);

    test('right password', async () => {
        await signup(app, 'alice');
        const res = await login({ email: 'ALICE@example.com', password: PASSWORD });
        expect(res.status).toBe(200);
        expect(res.body.token).toBeDefined();
        expect(res.body).not.toHaveProperty('password');
    });

    test('wrong password and unknown email get the same 401', async () => {
        await signup(app, 'alice');
        const wrong = await login({ email: 'alice@example.com', password: 'wrong-password' });
        const unknown = await login({ email: 'nobody@example.com', password: PASSWORD });
        expect(wrong.status).toBe(401);
        expect(unknown.status).toBe(401);
        expect(unknown.body).toEqual(wrong.body);
    });

    test('rejects a MongoDB operator in place of the email', async () => {
        await signup(app, 'alice');
        expect((await login({ email: { $ne: null }, password: PASSWORD })).status).toBe(400);
    });
});

describe('protected route', () => {
    const get = (header) => {
        const req = request(app).get('/api/messages');
        return header === undefined ? req : req.set('Authorization', header);
    };
    const sign = (payload, secret = process.env.JWT_SECRET, options = {}) => jwt.sign(payload, secret, options);

    test('accepts a good token', async () => {
        const { user } = await signup(app, 'alice');
        expect((await get(`Bearer ${user.token}`)).status).toBe(200);
    });

    test('rejects missing, malformed, forged, unsigned and expired tokens', async () => {
        const { user } = await signup(app, 'alice');
        const id = user._id;
        const headers = [
            undefined,
            'Bearer',
            'Bearer not-a-token',
            `Basic ${user.token}`,
            `Bearer ${sign({ id }, 'another-secret')}`,
            `Bearer ${sign({ id }, '', { algorithm: 'none' })}`,
            `Bearer ${sign({ id }, undefined, { expiresIn: -1 })}`,
            `Bearer ${sign({})}`,
        ];
        for (const header of headers) {
            expect((await get(header)).status).toBe(401);
        }
    });

    test('rejects the token of a deleted user', async () => {
        const { user } = await signup(app, 'alice');
        await User.deleteOne({ _id: user._id });
        expect((await get(`Bearer ${user.token}`)).status).toBe(401);
    });
});
