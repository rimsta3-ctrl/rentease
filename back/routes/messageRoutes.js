const express = require('express');
const ContactMessage = require('../models/ContactMessage');
const Listing = require('../models/Listing');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(requireAuth);

// ContactMessage.listingId is stored as a string. Access is based on who owns the
// listing, not on hostEmail, because hostEmail is supplied by the sender.
const getOwnListingIds = async (userId) =>
    (await Listing.distinct('_id', { owner: userId })).map(String);

// Enregistrer un nouveau message pour un hôte
router.post('/', validate(schemas.createMessage), async (req, res) => {
    const message = await ContactMessage.create({ ...req.body, sender: req.user._id });
    res.status(201).json(message);
});

// Messages envoyés par l'utilisateur + messages reçus sur ses annonces
router.get('/', async (req, res) => {
    const ownListingIds = await getOwnListingIds(req.user._id);
    const messages = await ContactMessage.find({
        $or: [{ sender: req.user._id }, { listingId: { $in: ownListingIds } }],
    }).sort({ createdAt: -1 });
    res.status(200).json(messages);
});

// Messages d'une annonce (propriétaire de l'annonce)
router.get('/listing/:listingId', async (req, res) => {
    const { listingId } = req.params;
    if (!(await getOwnListingIds(req.user._id)).includes(listingId)) {
        throw new HttpError(403, 'Only the owner of this listing can see its messages.');
    }
    const messages = await ContactMessage.find({ listingId }).sort({ createdAt: -1 });
    res.status(200).json(messages);
});

// Messages reçus par un hôte sur ses annonces (uniquement son propre email)
router.get('/host/:hostEmail', async (req, res) => {
    if (req.params.hostEmail.toLowerCase() !== req.user.email) {
        throw new HttpError(403, 'You can only see your own messages.');
    }
    const ownListingIds = await getOwnListingIds(req.user._id);
    const messages = await ContactMessage.find({ listingId: { $in: ownListingIds } }).sort({ createdAt: -1 });
    res.status(200).json(messages);
});

// Mettre à jour le statut d'un message (propriétaire de l'annonce)
router.patch('/:id/status', validate(schemas.messageStatus), async (req, res) => {
    const message = await ContactMessage.findById(req.params.id);
    if (!message) throw new HttpError(404, 'Message non trouvé.');
    if (!(await getOwnListingIds(req.user._id)).includes(message.listingId)) {
        throw new HttpError(403, 'Only the owner of the listing can change the status of a message.');
    }
    message.status = req.body.status;
    await message.save();
    res.status(200).json(message);
});

module.exports = router;
