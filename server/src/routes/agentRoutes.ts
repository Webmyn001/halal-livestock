import { Router } from 'express';
import { requireApprovedAgent, requireSessionRole, verifyToken } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { documentUpload } from '../services/documentStore';
import { imageUpload, MAX_IMAGE_FILES } from '../services/imageStore';
import {
  createSupplierDraft,
  createSupplierProduct,
  getAgentMe,
  getMySupplier,
  listAgentAvailabilityRequests,
  listMyCommissions,
  listMySuppliers,
  listSupplierDocuments,
  respondAvailabilityRequest,
  submitSupplierForReview,
  updateMySupplier,
  updateSupplierProduct,
  deleteSupplierProductImage,
  uploadSupplierDocument,
  uploadSupplierProductImages,
  upsertSupplierBank,
} from '../controllers/supplierController';
import { createSupplierProductSchema, createSupplierSchema, supplierBankSchema, updateSupplierProductSchema, updateSupplierSchema } from '../validation/supplierSchemas';

export const agentRouter = Router();

agentRouter.use(verifyToken, requireSessionRole('agent'));

agentRouter.get('/me', getAgentMe);
agentRouter.use(requireApprovedAgent);
agentRouter.get('/suppliers', listMySuppliers);
agentRouter.post('/suppliers', validateBody(createSupplierSchema), createSupplierDraft);
agentRouter.get('/suppliers/:id', getMySupplier);
agentRouter.patch('/suppliers/:id', validateBody(updateSupplierSchema), updateMySupplier);
agentRouter.post('/suppliers/:id/products', validateBody(createSupplierProductSchema), createSupplierProduct);
agentRouter.patch('/suppliers/:id/products/:productId', validateBody(updateSupplierProductSchema), updateSupplierProduct);
agentRouter.post('/suppliers/:id/products/:productId/images', imageUpload.array('images', MAX_IMAGE_FILES), uploadSupplierProductImages);
agentRouter.delete('/suppliers/:id/products/:productId/images', deleteSupplierProductImage);
agentRouter.get('/suppliers/:id/documents', listSupplierDocuments);
agentRouter.post('/suppliers/:id/documents', documentUpload.single('document'), uploadSupplierDocument);
agentRouter.post('/suppliers/:id/bank', validateBody(supplierBankSchema), upsertSupplierBank);
agentRouter.post('/suppliers/:id/submit', submitSupplierForReview);
agentRouter.get('/commissions', listMyCommissions);
agentRouter.get('/availability-requests', listAgentAvailabilityRequests);
agentRouter.patch('/availability-requests/:id/respond', respondAvailabilityRequest);
