const mongoose = require('mongoose');

const notFound = (_req, res) => {
    res.status(404).json({ message: 'Route not found.' });
};

// Central error handler: logs unexpected errors on the server and never sends
// stack traces or internal messages to the client.
// Express recognises error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
    if (err instanceof mongoose.Error.ValidationError) {
        return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join('; ') });
    }
    if (err instanceof mongoose.Error.CastError) {
        return res.status(400).json({ message: `Invalid value for "${err.path}".` });
    }
    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || 'value';
        return res.status(400).json({ message: `This ${field} is already in use.` });
    }
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ message: 'Request body is not valid JSON.' });
    }
    // HttpError, and client errors raised by Express itself (e.g. body too large)
    if (err.expose && err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({ message: err.message });
    }

    console.error(err);
    return res.status(500).json({ message: 'Internal server error.' });
};

module.exports = { notFound, errorHandler };
