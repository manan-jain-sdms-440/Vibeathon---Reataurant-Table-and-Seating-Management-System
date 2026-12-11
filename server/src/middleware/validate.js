import { HttpError } from '../utils/httpError.js';
import { FieldError } from '../validation/validators.js';

/**
 * validate(schema, source = 'body'): runs the schema against req[source] (body | query | params).
 * Unknown fields are ignored. Cleaned values are merged onto req.valid.
 * On failure: 400 { error: <first problem>, fields: { <field>: <message> } }.
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const input = req[source] && typeof req[source] === 'object' ? req[source] : {};
    const values = {};
    const fields = {};

    for (const [key, rule] of Object.entries(schema.fields)) {
      try {
        const value = rule(input[key]);
        if (value !== undefined) values[key] = value;
      } catch (err) {
        if (!(err instanceof FieldError)) throw err;
        fields[key] = err.message;
      }
    }

    for (const [key, message] of schema.check?.(values) ?? []) {
      if (!fields[key]) fields[key] = message;
    }

    const messages = Object.values(fields);
    if (messages.length) return next(new HttpError(400, messages[0], undefined, fields));

    req.valid = { ...(req.valid || {}), ...values };
    return next();
  };
}

export default validate;
