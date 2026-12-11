import { verifyAccessToken } from '../services/token.service.js';
import { HttpError } from '../utils/httpError.js';

/** Verifies the Bearer ACCESS token and sets req.restaurantId. */
export function requireAuth(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  if (!match) return next(new HttpError(401, 'Authentication required'));

  try {
    req.restaurantId = verifyAccessToken(match[1]);
    return next();
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      return next(new HttpError(401, 'Access token expired', 'TOKEN_EXPIRED'));
    }
    return next(new HttpError(401, 'Authentication required'));
  }
}

export default requireAuth;
