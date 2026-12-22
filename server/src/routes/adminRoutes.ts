import { Router } from 'express';
import { requireSessionRole, verifyToken } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { getVisitorAnalytics } from '../controllers/analyticsController';
import {
  dashboardCounts,
  deleteUser,
  listAllDisputes,
  listAllOrders,
  listComplaints,
  listKycQueue,
  listSettlements,
  listUsers,
  moderateListing,
  readSettings,
  releaseSettlementById,
  reviewComplaint,
  reviewKyc,
  ruleDispute,
  writeSettings,
} from '../controllers/adminController';
import { deleteListing } from '../controllers/listingController';
import {
  deleteUserSchema,
  releaseSettlementSchema,
  reviewComplaintSchema,
  reviewKycSchema,
  settingsSchema,
} from '../validation/adminSchemas';
import {
  adminAssignSupplier,
  adminDownloadSupplierDocument,
  adminGetSupplier,
  adminListAgents,
  adminListAuditLogs,
  adminListCommissions,
  adminListSuppliers,
  adminReviewAgent,
  adminReviewSupplier,
  adminReviewSupplierBank,
  adminReviewSupplierDocument,
  adminUpdateCommissionStatus,
} from '../controllers/supplierController';
import { agentReviewSchema, assignSupplierSchema, bankReviewSchema, documentReviewSchema, supplierReviewSchema } from '../validation/supplierSchemas';
import {
  moderateListingSchema,
} from '../validation/listingSchemas';
import { resolveDisputeSchema } from '../validation/disputeSchemas';

export const adminRouter = Router();

adminRouter.use(verifyToken, requireSessionRole('admin'));

adminRouter.get('/counts', dashboardCounts);
adminRouter.get('/analytics/visitors', getVisitorAnalytics);
adminRouter.get('/users', listUsers);
adminRouter.delete('/users/:id', validateBody(deleteUserSchema), deleteUser);

adminRouter.get('/complaints', listComplaints);
adminRouter.patch('/complaints/:id', validateBody(reviewComplaintSchema), reviewComplaint);

adminRouter.get('/kyc', listKycQueue);
adminRouter.post('/kyc/:userId', validateBody(reviewKycSchema), reviewKyc);

adminRouter.get('/orders', listAllOrders);
adminRouter.get('/settlements', listSettlements);
adminRouter.post('/settlements/:id/release', validateBody(releaseSettlementSchema), releaseSettlementById);

adminRouter.get('/disputes', listAllDisputes);
adminRouter.post('/disputes/:id/rule', validateBody(resolveDisputeSchema), ruleDispute);

adminRouter.post('/listings/:id/moderate', validateBody(moderateListingSchema), moderateListing);
adminRouter.delete('/listings/:id', deleteListing);

adminRouter.get('/settings', readSettings);
adminRouter.put('/settings', validateBody(settingsSchema), writeSettings);

// Agent / supplier / audit (additive; no supplier login)
adminRouter.get('/agents', adminListAgents);
adminRouter.patch('/agents/:userId/review', validateBody(agentReviewSchema), adminReviewAgent);
adminRouter.get('/suppliers', adminListSuppliers);
adminRouter.get('/suppliers/:id', adminGetSupplier);
adminRouter.patch('/suppliers/:id/review', validateBody(supplierReviewSchema), adminReviewSupplier);
adminRouter.post('/suppliers/:id/assign', validateBody(assignSupplierSchema), adminAssignSupplier);
adminRouter.get('/supplier-documents/:docId/download', adminDownloadSupplierDocument);
adminRouter.patch('/supplier-documents/:docId/review', validateBody(documentReviewSchema), adminReviewSupplierDocument);
adminRouter.patch('/supplier-bank/:bankId/review', validateBody(bankReviewSchema), adminReviewSupplierBank);
adminRouter.get('/commissions', adminListCommissions);
adminRouter.patch('/commissions/:id/status', adminUpdateCommissionStatus);
adminRouter.get('/audit-logs', adminListAuditLogs);
