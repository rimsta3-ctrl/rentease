const { rateLimit } = require('express-rate-limit');

// Per-IP limit for login and signup. Counters are kept in memory, so they
// reset on restart and are not shared between several API instances.
const createAuthLimiter = () => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

module.exports = createAuthLimiter;
