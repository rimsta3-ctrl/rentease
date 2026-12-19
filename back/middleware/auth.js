const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const HttpError = require('../utils/httpError');

const unauthorized = () => new HttpError(401, 'Authentication required. Please sign in again.');

// Verifies "Authorization: Bearer <token>" and loads the user into req.user.
// Missing, malformed, forged and expired tokens all get the same 401.
const requireAuth = async (req, _res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || '');
    if (!match) return next(unauthorized());

    let payload;
    try {
        payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return next(unauthorized());
    }
    if (!mongoose.isValidObjectId(payload.id)) return next(unauthorized());

    const user = await User.findById(payload.id); // the password hash is not selected
    if (!user) return next(unauthorized()); // account deleted since the token was issued

    req.user = user;
    return next();
};

// Use after requireAuth.
const requireRole = (...roles) => (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
        return next(new HttpError(403, `This action requires the role: ${roles.join(' or ')}.`));
    }
    return next();
};

module.exports = { requireAuth, requireRole };
