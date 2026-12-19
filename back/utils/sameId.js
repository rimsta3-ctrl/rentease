// Compare two ObjectIds (or id strings). A missing id never matches.
const sameId = (a, b) => Boolean(a && b) && String(a) === String(b);

module.exports = sameId;
