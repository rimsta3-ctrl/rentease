const request = require('supertest');
const { createApp, createListing, signup, useDatabase } = require('./helpers');

useDatabase();
const app = createApp();

let host; let otherHost; let tenant; let stranger; let listing;
beforeEach(async () => {
    host = await signup(app, 'host', 'Host');
    otherHost = await signup(app, 'otherhost', 'Host');
    tenant = await signup(app, 'tenant');
    stranger = await signup(app, 'stranger');
    listing = await createListing(app, host.auth);
});

const get = (url, who) => request(app).get(url).set(who.auth);

describe('visit requests', () => {
    let visit;
    const body = {
        requesterName: '', requesterEmail: 'tenant@example.com', preferredDate: '2030-01-15',
        timeSlot: '', note: '', hostName: 'Host',
    };
    beforeEach(async () => {
        const res = await request(app).post(`/api/listings/${listing._id}/visits`).set(tenant.auth).send(body);
        expect(res.status).toBe(201);
        visit = res.body;
    });

    test('creating one needs a token and a valid body', async () => {
        const url = `/api/listings/${listing._id}/visits`;
        expect((await request(app).post(url).send(body)).status).toBe(401);
        expect((await request(app).post(url).set(tenant.auth).send({ ...body, preferredDate: 'soon' })).status).toBe(400);
    });

    test('only the requester and the listing owner can read it', async () => {
        for (const who of [tenant, host]) {
            expect((await get(`/api/visits/${visit._id}`, who)).status).toBe(200);
            expect((await get('/api/visits', who)).body).toMatchObject({ page: 1, limit: 20, total: 1, pages: 1 });
        }
        for (const who of [stranger, otherHost]) {
            expect((await get(`/api/visits/${visit._id}`, who)).status).toBe(403);
            expect((await get('/api/visits', who)).body.total).toBe(0);
            expect((await get(`/api/visits?listingId=${listing._id}`, who)).body.total).toBe(0);
            expect((await get(`/api/listings/${listing._id}/visits`, who)).status).toBe(403);
        }
        expect((await get(`/api/listings/${listing._id}/visits`, host)).body).toHaveLength(1);
        expect((await request(app).get('/api/visits')).status).toBe(401);
    });

    test('only the listing owner can change the status', async () => {
        const patch = (who, status) => request(app).patch(`/api/visits/${visit._id}/status`).set(who.auth).send({ status });
        expect((await patch(tenant, 'confirmed')).status).toBe(403);
        expect((await patch(otherHost, 'confirmed')).status).toBe(403);
        expect((await patch(host, 'bogus')).status).toBe(400);
        expect((await patch(host, 'confirmed')).body.status).toBe('confirmed');
    });

    test('only the requester can delete it', async () => {
        const remove = (who) => request(app).delete(`/api/visits/${visit._id}`).set(who.auth);
        expect((await remove(stranger)).status).toBe(403);
        expect((await remove(host)).status).toBe(403);
        expect((await remove(tenant)).status).toBe(200);
        expect((await remove(tenant)).status).toBe(404);
    });
});

describe('messages', () => {
    let message;
    beforeEach(async () => {
        // hostEmail is chosen by the sender, so it must not give access to anyone
        const res = await request(app).post('/api/messages').set(tenant.auth).send({
            email: 'tenant@example.com', message: 'Is it still available?', listingId: listing._id,
            listingTitle: listing.title, hostName: 'Host', hostEmail: 'stranger@example.com',
        });
        expect(res.status).toBe(201);
        message = res.body;
    });

    test('users see only the messages they sent or received', async () => {
        expect((await get('/api/messages', tenant)).body).toHaveLength(1);
        expect((await get('/api/messages', host)).body).toHaveLength(1);
        expect((await get('/api/messages', stranger)).body).toHaveLength(0);
        expect((await get(`/api/messages/listing/${listing._id}`, host)).body).toHaveLength(1);
        expect((await get(`/api/messages/listing/${listing._id}`, otherHost)).status).toBe(403);
        expect((await get('/api/messages/host/host@example.com', host)).body).toHaveLength(1);
        expect((await get('/api/messages/host/host@example.com', stranger)).status).toBe(403);
        expect((await get('/api/messages/host/stranger@example.com', stranger)).body).toHaveLength(0);
    });

    test('only the listing owner can change the status', async () => {
        const patch = (who) => request(app).patch(`/api/messages/${message._id}/status`).set(who.auth).send({ status: 'read' });
        expect((await patch(tenant)).status).toBe(403);
        expect((await patch(host)).body.status).toBe('read');
    });
});
