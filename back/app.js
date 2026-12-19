const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');

const listingRoutes = require('./routes/listingRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const createUserRoutes = require('./routes/userRoutes');
const messageRoutes = require('./routes/messageRoutes');
const visitRoutes = require('./routes/visitRoutes');
const allVisitRoutes = require('./routes/allVisitRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Builds the Express app without connecting to MongoDB or opening a port,
// so the tests can use it directly.
const createApp = () => {
    const app = express();

    // Number of trusted reverse proxies in front of the API (0 = none).
    // The rate limiter needs this to see the real client address.
    app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

    const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
        .split(',')
        .map((origin) => origin.trim());

    app.use(helmet());
    app.use(cors({ origin: allowedOrigins }));
    app.use(express.json());

    app.get('/', (_req, res) => {
        res.json({ status: 'ok', service: 'RentEase API', env: process.env.NODE_ENV || 'development' });
    });

    // Used by the Docker healthcheck: healthy only when MongoDB is connected
    app.get('/health', (_req, res) => {
        const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
        res.status(connected ? 200 : 503).json({
            status: connected ? 'ok' : 'unavailable',
            database: connected ? 'connected' : 'disconnected',
        });
    });

    // API routes (normalized to lowercase plural nouns)
    app.use('/api/listings', listingRoutes);
    app.use('/api/listings/:listingId/reviews', reviewRoutes);
    app.use('/api/listings/:listingId/visits', visitRoutes);
    app.use('/api/users', createUserRoutes());
    app.use('/api/messages', messageRoutes);
    app.use('/api/visits', allVisitRoutes);

    app.use(notFound);
    app.use(errorHandler);

    return app;
};

module.exports = createApp;
