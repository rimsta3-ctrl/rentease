// Load environment variables
require('dotenv').config();

const connectDB = require('./config/db');
const createApp = require('./app');

for (const name of ['MONGODB_URI', 'JWT_SECRET']) {
    if (!process.env[name]) {
        console.error(`Missing ${name} in environment variables`);
        process.exit(1);
    }
}

if (process.env.JWT_SECRET.startsWith('replace-me')) {
    console.error('JWT_SECRET still has the placeholder value from .env.example');
    process.exit(1);
}

const port = process.env.PORT || 5000;

const start = async () => {
    await connectDB();
    createApp().listen(port, () => {
        console.log(`🚀 RentEase API listening on port ${port}`);
    });
};

start();
