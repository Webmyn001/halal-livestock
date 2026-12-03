import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { recordVisit } from '../controllers/analyticsController';
import { validateBody } from '../middleware/validate';
import { recordVisitSchema } from '../validation/analyticsSchemas';

export const analyticsRouter = Router();

// The browser sends this at most once per load; the ledger also dedupes by browser/day.
const visitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

analyticsRouter.post('/visit', visitLimiter, validateBody(recordVisitSchema), recordVisit);
