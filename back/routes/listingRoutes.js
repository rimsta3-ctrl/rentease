const express = require('express');
const Listing = require('../models/Listing');
const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');
const HttpError = require('../utils/httpError');
const sameId = require('../utils/sameId');
const router = express.Router();

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Loads the listing into req.listing, or fails with 404 / 403
const requireListingOwner = async (req, _res, next) => {
    const listing = await Listing.findById(req.params.id);
    if (!listing) throw new HttpError(404, 'Annonce introuvable');
    if (!sameId(listing.owner, req.user._id)) {
        throw new HttpError(403, 'You can only modify your own listings.');
    }
    req.listing = listing;
    next();
};

// Créer une nouvelle annonce (POST /api/listings)
router.post('/', requireAuth, requireRole('Host'), validate(schemas.createListing), async (req, res) => {
    const listing = await Listing.create({ ...req.body, owner: req.user._id });
    res.status(201).json(listing);
});

// Récupérer toutes les annonces (GET /api/listings)
router.get('/', async (req, res) => {
    const { location, city, minPrice, maxPrice, type, checkIn, checkOut } = req.query;
    const filter = {};
    const andFilters = [];

    const textQuery = location || city;
    if (textQuery) {
        const regex = new RegExp(escapeRegex(textQuery), 'i');
        andFilters.push({
            $or: [
                { city: regex },
                { address: regex },
                { title: regex },
                { description: regex },
            ],
        });
    }

    if (minPrice || maxPrice) {
        const priceFilter = {};
        if (minPrice) {
            priceFilter.$gte = Number(minPrice);
        }
        if (maxPrice) {
            priceFilter.$lte = Number(maxPrice);
        }
        filter.price = priceFilter;
    }

    if (type) {
        filter.type = { $in: type.split(',').map((value) => value.trim()) };
    }

    if (checkIn || checkOut) {
        filter['availability.status'] = { $ne: 'unavailable' };
        const dateFilters = [];

        if (checkIn) {
            const start = new Date(checkIn);
            dateFilters.push({
                $or: [
                    { 'availability.availableFrom': { $lte: start } },
                    { 'availability.availableFrom': { $exists: false } },
                    { 'availability.availableFrom': null },
                ],
            });
        }

        if (checkOut) {
            const end = new Date(checkOut);
            dateFilters.push({
                $or: [
                    { 'availability.availableTo': { $gte: end } },
                    { 'availability.availableTo': { $exists: false } },
                    { 'availability.availableTo': null },
                ],
            });
        }

        if (dateFilters.length) {
            andFilters.push(...dateFilters);
        }
    }

    if (andFilters.length) {
        filter.$and = andFilters;
    }

    const listings = await Listing.find(filter).sort({ createdAt: -1 }).limit(50);
    res.status(200).json(listings);
});

// Récupérer une annonce par son ID (GET /api/listings/:id)
router.get('/:id', async (req, res) => {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
        return res.status(404).json({ message: "Annonce introuvable" });
    }
    res.status(200).json(listing);
});

// Modifier une annonce (PATCH /api/listings/:id) - propriétaire uniquement
router.patch('/:id', requireAuth, requireRole('Host'), requireListingOwner, validate(schemas.updateListing), async (req, res) => {
    req.listing.set(req.body);
    await req.listing.save();
    res.status(200).json(req.listing);
});

// Supprimer une annonce (DELETE /api/listings/:id) - propriétaire uniquement
router.delete('/:id', requireAuth, requireRole('Host'), requireListingOwner, async (req, res) => {
    await req.listing.deleteOne();
    res.status(200).json({ message: 'Annonce supprimée.' });
});

module.exports = router;
