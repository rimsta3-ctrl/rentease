const express = require('express');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const createAuthLimiter = require('../middleware/rateLimit');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');

const authResponse = (user) => ({
    _id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    token: generateToken(user._id),
});

// A function, so that each app instance gets its own rate limit counters
const createUserRoutes = () => {
    const router = express.Router();
    const authLimiter = createAuthLimiter();

    // @route   POST /api/users/signup
    // @desc    Register a new user
    router.post('/signup', authLimiter, validate(schemas.signup), async (req, res) => {
        const { username, email, password, role } = req.body;

        if (await User.exists({ email })) {
            return res.status(400).json({ message: 'A user with this email already exists.' });
        }

        const user = await User.create({ username, email, password, role });
        return res.status(201).json(authResponse(user));
    });

    // @route   POST /api/users/login
    // @desc    Authenticate user and get token
    router.post('/login', authLimiter, validate(schemas.login), async (req, res) => {
        const { email, password } = req.body;
        const user = await User.findOne({ email }).select('+password');

        if (!user || !(await user.matchPassword(password))) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }
        return res.json(authResponse(user));
    });

    return router;
};

module.exports = createUserRoutes;
