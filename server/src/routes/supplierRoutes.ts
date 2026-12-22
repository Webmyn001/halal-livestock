import { Router } from 'express';
import { requireSessionRole, verifyToken } from '../middleware/auth';
import { createAvailabilityRequest, getPublicSupplier, listMyAvailabilityRequests, listPublicProducts, listPublicSuppliers } from '../controllers/supplierController';

export const supplierRouter = Router();

supplierRouter.get('/public/suppliers', listPublicSuppliers);
supplierRouter.get('/public/suppliers/:id', getPublicSupplier);
supplierRouter.get('/public/products', listPublicProducts);

supplierRouter.post('/availability-requests', verifyToken, requireSessionRole('buyer'), createAvailabilityRequest);
supplierRouter.get('/availability-requests/mine', verifyToken, requireSessionRole('buyer'), listMyAvailabilityRequests);
