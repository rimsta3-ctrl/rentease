const request = require('supertest');
const { createApp, useDatabase } = require('./helpers');
const Listing = require('../models/Listing');

useDatabase();
const app = createApp();

test('/health reports the database state', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
});

test('sends security headers and allows only the frontend origin', async () => {
    const ok = await request(app).get('/').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(ok.headers['x-content-type-options']).toBe('nosniff');
    expect(ok.headers).not.toHaveProperty('x-powered-by');

    const other = await request(app).get('/').set('Origin', 'http://evil.example');
    expect(other.headers).not.toHaveProperty('access-control-allow-origin');
});

test('limits login attempts', async () => {
    process.env.AUTH_RATE_LIMIT_MAX = '3';
    const limited = createApp();
    process.env.AUTH_RATE_LIMIT_MAX = '1000';
    const attempt = () => request(limited).post('/api/users/login').send({ email: 'a@example.com', password: 'x' });

    for (let i = 0; i < 3; i += 1) expect((await attempt()).status).toBe(401);
    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body.message).toMatch(/Too many attempts/);
});

describe('error handler', () => {
    test('returns JSON for client errors', async () => {
        expect((await request(app).get('/nope')).body).toEqual({ message: 'Route not found.' });
        expect((await request(app).get('/api/listings/not-an-id')).status).toBe(400);
        const badJson = await request(app).post('/api/users/login').set('Content-Type', 'application/json').send('{oops');
        expect(badJson.status).toBe(400);
        expect(badJson.body).toEqual({ message: 'Request body is not valid JSON.' });
    });

    test('hides the details of unexpected errors', async () => {
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        const find = jest.spyOn(Listing, 'find').mockImplementation(() => { throw new Error('secret detail'); });
        const res = await request(app).get('/api/listings');
        expect(res.status).toBe(500);
        expect(res.body).toEqual({ message: 'Internal server error.' });
        expect(log).toHaveBeenCalled();
        find.mockRestore();
        log.mockRestore();
    });
});
