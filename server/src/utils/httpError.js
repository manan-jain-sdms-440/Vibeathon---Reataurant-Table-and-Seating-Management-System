export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message human-readable message, sent as { error }
   * @param {string} [code]  optional machine-readable code, sent as { code }
   * @param {Record<string,string>} [fields] optional per-field messages, sent as { fields }
   */
  constructor(status, message, code, fields) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    if (code) this.code = code;
    if (fields) this.fields = fields;
  }
}

export const httpError = (status, message, code, fields) => new HttpError(status, message, code, fields);

/** 400 with a single field error. */
export const fieldError = (field, message) => new HttpError(400, message, undefined, { [field]: message });

export default HttpError;
