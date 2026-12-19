const request = require('supertest');
const { createApp, createListing, listingBody, signup, useDatabase } = require('./helpers');
const Listing = require('../models/Listing');

useDatabase();
const app = createApp();

test('listing and search stay public', async () => {
    const { auth } = await signup(app, 'host', 'Host');
    const listing = await createListing(app, auth);
    await createListing(app, auth, { title: 'Villa', description: 'Sea view', city: 'Sousse', address: 'Corniche' });

    expect((await request(app).get('/api/listings')).body).toHaveLength(2);
    expect((await request(app).get('/api/listings?location=tunis')).body).toHaveLength(1);
    expect((await request(app).get('/api/listings').query({ location: '(' })).status).toBe(200);
    expect((await request(app).get(`/api/listings/${listing._id}`)).body.title).toBe(listing.title);
    expect((await request(app).get(`/api/listings/${listing._id}/reviews`)).status).toBe(200);
});

test('creating a listing needs a token and the Host role', async () => {
    const tenant = await signup(app, 'tenant');
    expect((await request(app).post('/api/listings').send(listingBody())).status).toBe(401);
    expect((await request(app).post('/api/listings').set(tenant.auth).send(listingBody())).status).toBe(403);
});

test('the owner comes from the token, and protected fields are ignored', async () => {
    const host = await signup(app, 'host', 'Host');
    const other = await signup(app, 'other', 'Host');
    const listing = await createListing(app, host.auth, { owner: other.user._id, rating: 5, reviewCount: 99 });
    expect(listing).toMatchObject({ owner: host.user._id, rating: 0, reviewCount: 0 });

    const res = await request(app).patch(`/api/listings/${listing._id}`).set(host.auth)
        .send({ price: 900, owner: other.user._id });
    expect(res.body).toMatchObject({ price: 900, owner: host.user._id });
});

// Same body as front/frontend/src/pages/HostListingForm.jsx
test('accepts the body sent by the frontend form', async () => {
    const { auth } = await signup(app, 'host', 'Host');
    const listing = await createListing(app, auth, {
        bedrooms: 1, bathrooms: 1, highlights: [], notes: [], amenities: ['Wifi'], image: '', images: [],
        availability: { status: 'available', availableFrom: new Date(), availableTo: null },
        contact: { phone: '', email: '', officeHours: '' },
        rating: 0, reviewCount: 0, reviews: [],
    });
    expect(listing.availability.availableTo).toBeNull();
});

test('rejects an invalid listing', async () => {
    const { auth } = await signup(app, 'host', 'Host');
    const res = await request(app).post('/api/listings').set(auth)
        .send(listingBody({ price: -1, location: { latitude: null, longitude: 10 } }));
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(['price', 'location.latitude']);
});

describe('ownership', () => {
    test('user A cannot edit or delete the listing of user B', async () => {
        const a = await signup(app, 'a', 'Host');
        const b = await signup(app, 'b', 'Host');
        const { _id } = await createListing(app, b.auth);

        expect((await request(app).patch(`/api/listings/${_id}`).set(a.auth).send({ price: 1 })).status).toBe(403);
        expect((await request(app).delete(`/api/listings/${_id}`).set(a.auth)).status).toBe(403);
        expect((await request(app).delete(`/api/listings/${_id}`)).status).toBe(401);
        expect((await Listing.findById(_id)).price).toBe(800);
    });

    test('the owner can edit and delete', async () => {
        const { auth } = await signup(app, 'host', 'Host');
        const { _id } = await createListing(app, auth);
        expect((await request(app).patch(`/api/listings/${_id}`).set(auth).send({ price: 950 })).body.price).toBe(950);
        expect((await request(app).patch(`/api/listings/${_id}`).set(auth).send({})).status).toBe(400);
        expect((await request(app).delete(`/api/listings/${_id}`).set(auth)).status).toBe(200);
        expect((await request(app).get(`/api/listings/${_id}`)).status).toBe(404);
    });

    test('nobody can edit a listing without an owner (demo data)', async () => {
        const { auth } = await signup(app, 'host', 'Host');
        const { _id } = await Listing.create(listingBody());
        expect((await request(app).patch(`/api/listings/${_id}`).set(auth).send({ price: 1 })).status).toBe(403);
    });
});

test('posting a review needs a token and records its author', async () => {
    const host = await signup(app, 'host', 'Host');
    const tenant = await signup(app, 'tenant');
    const { _id } = await createListing(app, host.auth);
    const url = `/api/listings/${_id}/reviews`;
    const body = { rating: 5, comment: 'Great', userName: 'Anonyme', stayDuration: null };

    expect((await request(app).post(url).send(body)).status).toBe(401);
    expect((await request(app).post(url).set(tenant.auth).send({ ...body, rating: 9 })).status).toBe(400);
    const res = await request(app).post(url).set(tenant.auth).send(body);
    expect(res.status).toBe(201);
    expect(res.body.user).toBe(tenant.user._id);
});
