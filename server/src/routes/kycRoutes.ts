import { Router } from 'express';
import { requireEmailVerified, requireSessionRole, verifyToken } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { submitKyc } from '../controllers/kycController';
import { submitKycSchema } from '../validation/kycSchemas';

export const kycRouter = Router();

kycRouter.use(verifyToken, requireSessionRole('farmer'), requireEmailVerified);

kycRouter.post('/', validateBody(submitKycSchema), submitKyc);
