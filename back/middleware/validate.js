// Validates req.body against a zod schema and replaces it with the parsed value.
// Fields that are not in the schema are dropped, so clients cannot set things
// like "owner" or "rating" themselves.
const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
        }));
        const summary = errors.map((e) => (e.field ? `${e.field}: ${e.message}` : e.message)).join('; ');
        return res.status(400).json({ message: `Validation failed. ${summary}`, errors });
    }
    req.body = result.data;
    return next();
};

module.exports = validate;
