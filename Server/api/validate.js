/**
 * Tiny zod-based request validation helper.
 *
 *   router.post("/", validate(schema), handler)
 *
 * On success the parsed body is reassigned to req.body so handlers can rely
 * on coerced/normalised values. On failure, returns 400 with a flat list of
 * issues - no stack traces, no internal field names that don't exist on the
 * schema.
 */

function validate(schema, source = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
      return res.status(400).json({ error: "Invalid request.", issues });
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = { validate };
