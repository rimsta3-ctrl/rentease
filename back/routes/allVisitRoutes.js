const express = require('express');
const Listing = require('../models/Listing');
const VisitRequest = require('../models/VisitRequest');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');
const HttpError = require('../utils/httpError');
const sameId = require('../utils/sameId');

const router = express.Router();
router.use(requireAuth);

const ownsListing = (userId, listingId) => Listing.exists({ _id: listingId, owner: userId });

const findVisit = async (id) => {
    const visit = await VisitRequest.findById(id);
    if (!visit) throw new HttpError(404, 'Demande non trouvée.');
    return visit;
};

// Reads a positive integer from the query string
const toPositiveInt = (value, fallback, max = Infinity) => {
    const number = Number.parseInt(value, 10);
    return number > 0 ? Math.min(number, max) : fallback;
};

// GET /api/visits
// Demandes envoyées par l'utilisateur + demandes reçues sur ses annonces.
// Filtres supportés: listingId, status, hostName, email
router.get('/', async (req, res) => {
    const { listingId, status, hostName, email } = req.query;
    const page = toPositiveInt(req.query.page, 1);
    const limit = toPositiveInt(req.query.limit, 20, 100);

    const ownListingIds = await Listing.distinct('_id', { owner: req.user._id });
    const query = { $or: [{ requester: req.user._id }, { listing: { $in: ownListingIds } }] };
    if (listingId) query.listing = listingId;
    if (status) query.status = status;
    if (hostName) query.hostName = hostName;
    if (email) query.requesterEmail = String(email).toLowerCase();

    const [items, total] = await Promise.all([
        VisitRequest.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        VisitRequest.countDocuments(query),
    ]);

    res.status(200).json({ page, limit, total, pages: Math.ceil(total / limit) || 1, items });
});

// GET /api/visits/:id (demandeur ou propriétaire de l'annonce)
router.get('/:id', async (req, res) => {
    const visit = await findVisit(req.params.id);
    if (!sameId(visit.requester, req.user._id) && !(await ownsListing(req.user._id, visit.listing))) {
        throw new HttpError(403, 'You do not have access to this visit request.');
    }
    res.status(200).json(visit);
});

// PATCH /api/visits/:id/status (propriétaire de l'annonce)
router.patch('/:id/status', validate(schemas.visitStatus), async (req, res) => {
    const visit = await findVisit(req.params.id);
    if (!(await ownsListing(req.user._id, visit.listing))) {
        throw new HttpError(403, 'Only the owner of the listing can change the status of a visit request.');
    }
    visit.status = req.body.status;
    await visit.save();
    res.status(200).json(visit);
});

// DELETE /api/visits/:id (demandeur)
router.delete('/:id', async (req, res) => {
    const visit = await findVisit(req.params.id);
    if (!sameId(visit.requester, req.user._id)) {
        throw new HttpError(403, 'You can only delete your own visit requests.');
    }
    await visit.deleteOne();
    res.status(200).json({ message: 'Demande supprimée.' });
});

module.exports = router;
