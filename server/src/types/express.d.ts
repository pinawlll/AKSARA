import type { PublicUser } from '../models/user.js';

declare global {
  namespace Express {
    interface Request {
      /** Diisi oleh middleware `authenticate` setelah token & role diverifikasi. */
      user?: PublicUser;
    }
  }
}

export {};
