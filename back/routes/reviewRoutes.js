const express = require('express');
const Listing = require('../models/Listing');
const Review = require('../models/Review');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validation/schemas');
const HttpError = require('../utils/httpError');

const router = express.Router({ mergeParams: true }); // mergeParams est essentiel !

// GET /api/listings/:listingId/reviews (public)
router.get('/', async (req, res) => {
    const reviews = await Review.find({ listing: req.params.listingId }).sort({ createdAt: -1 });
    res.status(200).json(reviews);
});

// POST /api/listings/:listingId/reviews (connecté)
router.post('/', requireAuth, validate(schemas.createReview), async (req, res) => {
    const { listingId } = req.params;
    if (!(await Listing.exists({ _id: listingId }))) throw new HttpError(404, 'Annonce introuvable');

    const review = await Review.create({ ...req.body, listing: listingId, user: req.user._id });
    res.status(201).json(review);
});

module.exports = router;
