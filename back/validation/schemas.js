const { z } = require('zod');

const text = (max) => z.string().trim().min(1, 'is required').max(max);
const optionalText = (max) => z.string().trim().max(max).nullish();
const email = z.string().trim().toLowerCase().pipe(z.email('must be a valid email address'));
// null is checked first: coercing it to a date would give 1970-01-01.
const optionalDate = z.union([z.null(), z.coerce.date()]).optional();
const textList = (max) => z.array(z.string().trim().min(1).max(max)).max(50);

// bcrypt only uses the first 72 bytes of a password
const newPassword = z.string()
    .min(8, 'must be at least 8 characters')
    .refine((value) => Buffer.byteLength(value) <= 72, 'must be at most 72 bytes');

const signup = z.object({
    username: text(80),
    email,
    password: newPassword,
    role: z.enum(['Tenant', 'Host']).optional(),
});

// No length rule on login, so accounts created before the rule can still sign in.
const login = z.object({
    email,
    password: z.string().min(1, 'is required').max(1000),
});

// "owner", "rating", "reviewCount" and "reviews" are left out on purpose.
const createListing = z.object({
    title: text(200),
    description: text(5000),
    price: z.number().min(0),
    currency: text(10).optional(),
    type: z.enum(['Home', 'Apartment', 'House', 'Room', 'Studio', 'Loft', 'Villa', 'Maison']).optional(),
    bedrooms: z.number().int().min(0).optional(),
    bathrooms: z.number().int().min(0).optional(),
    surface: z.number().min(0),
    image: z.string().trim().max(2000).optional(),
    images: textList(2000).optional(),
    address: text(300),
    city: text(100),
    host: text(80).optional(),
    location: z.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
    }),
    highlights: textList(300).optional(),
    notes: textList(300).optional(),
    amenities: textList(300).optional(),
    availability: z.object({
        status: z.enum(['available', 'booked', 'unavailable', 'coming_soon']).optional(),
        availableFrom: optionalDate,
        availableTo: optionalDate,
        nextVisitSlots: textList(100).optional(),
    }).optional(),
    contact: z.object({
        phone: optionalText(40),
        email: z.union([z.literal(''), email]).nullish(),
        officeHours: optionalText(100),
    }).optional(),
});

const updateListing = createListing.partial()
    .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update.');

const createReview = z.object({
    rating: z.number().min(1).max(5),
    comment: text(2000),
    userName: z.string().trim().max(80).optional(),
    stayDuration: optionalText(100),
});

const createVisit = z.object({
    requesterName: z.string().trim().max(80).optional(),
    requesterEmail: email,
    preferredDate: z.string().min(1, 'is required').pipe(z.coerce.date()),
    timeSlot: optionalText(100),
    note: optionalText(500),
    hostName: z.string().trim().max(80).optional(),
});

const createMessage = z.object({
    email,
    message: z.string().trim().min(10, 'must be at least 10 characters').max(5000),
    listingId: text(100),
    listingTitle: text(200),
    hostName: z.string().trim().max(80).optional(),
    hostEmail: z.union([z.literal(''), email]).nullish(),
});

const visitStatus = z.object({ status: z.enum(['new', 'confirmed', 'declined', 'completed']) });
const messageStatus = z.object({ status: z.enum(['new', 'read', 'archived']) });

module.exports = {
    signup,
    login,
    createListing,
    updateListing,
    createReview,
    createVisit,
    createMessage,
    visitStatus,
    messageStatus,
};
