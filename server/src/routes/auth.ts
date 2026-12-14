import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { getMe, patchProfile, postLogin, postPassword } from '../controllers/authController.js';
import { authenticate } from '../middleware/authenticate.js';

/**
 * Rate limit login per IP: maksimal 10 percobaan gagal per 15 menit.
 * Login sukses tidak dihitung agar pengguna sah tidak terkunci.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_request, response) => {
    response.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan login. Silakan coba lagi nanti.',
      },
    });
  },
});

export const passwordChangeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_request, response) => {
    response.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan ubah kata sandi gagal. Silakan coba lagi nanti.',
      },
    });
  },
});

export const authRouter = Router();

authRouter.post('/login', loginRateLimiter, postLogin);
authRouter.get('/me', authenticate, getMe);
authRouter.patch('/me', authenticate, patchProfile);
authRouter.post('/password', authenticate, passwordChangeRateLimiter, postPassword);
