const bcrypt = require('bcryptjs');
const { useDatabase } = require('./helpers');
const User = require('../models/User');

useDatabase();

const create = () => User.create({ username: 'alice', email: 'alice@example.com', password: 'Passw0rd!' });
const reload = (id) => User.findById(id).select('+password');

describe('User pre-save hook', () => {
    test('hashes the password when a user is created', async () => {
        const { _id } = await create();
        const user = await reload(_id);
        expect(user.password).not.toBe('Passw0rd!');
        expect(await user.matchPassword('Passw0rd!')).toBe(true);
    });

    // Regression: without "return", the hook called next() and then went on to hash
    // the stored hash again. The first save looked fine, but the document in memory
    // was left with a wrong password, and the next save wrote it to the database.
    test('keeps the hash when another field changes', async () => {
        const { _id } = await create();
        const user = await reload(_id);
        const hashBefore = user.password;
        const genSalt = jest.spyOn(bcrypt, 'genSalt');

        user.username = 'alice2';
        await user.save();
        // Let any wrongly started hash finish before saving again
        await Promise.all(genSalt.mock.results.map((result) => result.value));
        await new Promise((resolve) => { setTimeout(resolve, 500); });
        user.username = 'alice3';
        await user.save();

        expect(genSalt).not.toHaveBeenCalled();
        genSalt.mockRestore();
        const saved = await reload(_id);
        expect(saved.username).toBe('alice3');
        expect(saved.password).toBe(hashBefore);
        expect(await saved.matchPassword('Passw0rd!')).toBe(true);
    });

    test('re-hashes when the password changes', async () => {
        const { _id } = await create();
        const user = await reload(_id);
        user.password = 'NewPassw0rd!';
        await user.save();
        expect(await (await reload(_id)).matchPassword('NewPassw0rd!')).toBe(true);
    });
});

test('the password hash is not loaded by default and never serialised', async () => {
    const created = await create();
    expect((await User.findById(created._id)).password).toBeUndefined();
    expect(JSON.parse(JSON.stringify(created))).not.toHaveProperty('password');
});
