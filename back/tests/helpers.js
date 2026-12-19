const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret-not-used-anywhere-else';
process.env.JWT_EXPIRES_IN = '1h';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.AUTH_RATE_LIMIT_MAX = '1000';

const createApp = require('../app');

const PASSWORD = 'Passw0rd!';

// Starts an in-memory MongoDB for the test file and empties it after each test
const useDatabase = () => {
    let mongo;

    beforeAll(async () => {
        mongo = await MongoMemoryServer.create();
        await mongoose.connect(mongo.getUri());
        await Promise.all(Object.values(mongoose.models).map((model) => model.init())); // unique indexes
    }, 180000);

    afterEach(async () => {
        await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
    });

    afterAll(async () => {
        await mongoose.disconnect();
        if (mongo) await mongo.stop();
    });
};

// Signs a user up through the API and returns { user, auth }
const signup = async (app, name, role = 'Tenant') => {
    const res = await request(app)
        .post('/api/users/signup')
        .send({ username: name, email: `${name}@example.com`, password: PASSWORD, role });
    expect(res.status).toBe(201);
    return { user: res.body, auth: { Authorization: `Bearer ${res.body.token}` } };
};

const listingBody = (overrides = {}) => ({
    title: 'Studio in Tunis',
    description: 'Bright studio close to the centre',
    price: 800,
    type: 'Studio',
    surface: 45,
    address: '1 Avenue Bourguiba',
    city: 'Tunis',
    location: { latitude: 36.8, longitude: 10.18 },
    ...overrides,
});

const createListing = async (app, auth, overrides) => {
    const res = await request(app).post('/api/listings').set(auth).send(listingBody(overrides));
    expect(res.status).toBe(201);
    return res.body;
};

module.exports = { PASSWORD, createApp, createListing, listingBody, signup, useDatabase };
