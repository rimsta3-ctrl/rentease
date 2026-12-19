const express = require('express');
const VisitRequest = require('../models/VisitRequest');
const Listing = require('../models/Listing');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');
const HttpError = require('../utils/httpError');
const sameId = require('../utils/sameId');

// mergeParams pour accéder à :listingId défini dans le chemin parent
const router = express.Router({ mergeParams: true });

const findListing = async (id) => {
    const listing = await Listing.findById(id);
    if (!listing) throw new HttpError(404, 'Annonce introuvable');
    return listing;
};

// GET /api/listings/:listingId/visits (propriétaire de l'annonce)
router.get('/', requireAuth, async (req, res) => {
    const listing = await findListing(req.params.listingId);
    if (!sameId(listing.owner, req.user._id)) {
        throw new HttpError(403, 'Only the owner of this listing can see its visit requests.');
    }
    const visits = await VisitRequest.find({ listing: listing._id }).sort({ createdAt: -1 });
    res.status(200).json(visits);
});

// POST /api/listings/:listingId/visits (connecté)
router.post('/', requireAuth, validate(schemas.createVisit), async (req, res) => {
    const listing = await findListing(req.params.listingId);
    const visit = await VisitRequest.create({
        ...req.body,
        listing: listing._id,
        requester: req.user._id,
    });
    res.status(201).json(visit);
});

module.exports = router;
