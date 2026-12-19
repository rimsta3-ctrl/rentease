const jwt = require('jsonwebtoken');

// Lifetime is configurable (e.g. "15m", "1h", "7d"). Always give a unit:
// jsonwebtoken reads a bare numeric string as milliseconds.
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    });
};

module.exports = generateToken;
