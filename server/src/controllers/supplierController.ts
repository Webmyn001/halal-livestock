import type { Request, RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError';
import { recordAudit } from '../services/auditService';
import { openPrivateDocument, storePrivateDocument, supplierDocumentFolder } from '../services/documentStore';
import { deleteImage, MAX_IMAGE_FILES, storeImage, supplierProductFolder } from '../services/imageStore';
import { logger } from '../utils/logger';
import { AgentProfile } from '../models/AgentProfile';
import { AuditLog } from '../models/AuditLog';
import { CommissionLedger } from '../models/CommissionLedger';
import { Supplier } from '../models/Supplier';
import { SupplierAssignmentHistory } from '../models/SupplierAssignmentHistory';
import { SupplierBankAccount } from '../models/SupplierBankAccount';
import { SupplierDocument } from '../models/SupplierDocument';
import { SupplierProduct } from '../models/SupplierProduct';
import { AvailabilityRequest } from '../models/AvailabilityRequest';
import { User } from '../models/User';

function actor(req: Request) {
  return { actorId: req.user?.userId, actorRole: req.user?.role, ip: req.ip, userAgent: req.get('user-agent') };
}

function maskAccount(accountNumber: string) {
  const digits = (accountNumber || '').replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `****${digits.slice(-4)}`;
}

function canAgentAccessSupplier(supplier: { originalRecruitingAgentId?: unknown; currentAssignedAgentId?: unknown }, userId: string) {
  const current = String((supplier.currentAssignedAgentId as any)?._id ?? supplier.currentAssignedAgentId ?? '');
  const original = String((supplier.originalRecruitingAgentId as any)?._id ?? supplier.originalRecruitingAgentId ?? '');
  return current === userId || original === userId;
}

function canAgentManageSupplier(supplier: { currentAssignedAgentId?: unknown }, userId: string) {
  const current = String((supplier.currentAssignedAgentId as any)?._id ?? supplier.currentAssignedAgentId ?? '');
  return current === userId;
}

function assertAgentAccess(supplier: any, userId: string) {
  if (!canAgentAccessSupplier(supplier, userId)) throw ApiError.forbidden('You do not have access to this supplier');
}

function assertAgentManageAccess(supplier: any, userId: string) {
  if (!canAgentManageSupplier(supplier, userId)) throw ApiError.forbidden('Only the currently assigned agent can modify this supplier');
}

function supplierPublicShape(s: any) {
  return {
    id: s.id,
    businessName: s.businessName,
    category: s.category,
    state: s.state,
    town: s.town,
    community: s.community,
    address: s.address,
    landmark: s.landmark,
    shopPhotoUrl: s.shopPhotoUrl,
    description: s.description,
    operatingDays: s.operatingDays,
    operatingHours: s.operatingHours,
    verificationStatus: s.verificationStatus,
    isActive: s.isActive,
    createdAt: s.createdAt,
  };
}

function supplierAgentShape(s: any) {
  return {
    id: s.id,
    businessName: s.businessName,
    ownerName: s.ownerName,
    phoneNumber: s.phoneNumber,
    alternatePhone: s.alternatePhone,
    category: s.category,
    state: s.state,
    town: s.town,
    community: s.community,
    address: s.address,
    landmark: s.landmark,
    shopPhotoUrl: s.shopPhotoUrl,
    description: s.description,
    operatingDays: s.operatingDays,
    operatingHours: s.operatingHours,
    verificationStatus: s.verificationStatus,
    verificationNote: s.verificationNote,
    verifiedAt: s.verifiedAt,
    originalRecruitingAgentId: String((s.originalRecruitingAgentId as any)?._id ?? s.originalRecruitingAgentId ?? '') || undefined,
    currentAssignedAgentId: String((s.currentAssignedAgentId as any)?._id ?? s.currentAssignedAgentId ?? '') || undefined,
    isActive: s.isActive,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

function bankAgentShape(b: any) {
  return {
    id: b.id,
    supplierId: String((b.supplierId as any)?._id ?? b.supplierId),
    bankName: b.bankName,
    accountName: b.accountName,
    accountNumberMasked: maskAccount(b.accountNumber),
    accountLast4: b.accountLast4,
    preferredSettlementMethod: b.preferredSettlementMethod,
    verificationStatus: b.verificationStatus,
    isActive: b.isActive,
    updatedAt: b.updatedAt,
  };
}

export function bankAdminShape(b: any) {
  return {
    ...bankAgentShape(b),
    accountNumber: b.accountNumber,
    verifiedBy: b.verifiedBy,
    verifiedAt: b.verifiedAt,
    verificationNote: b.verificationNote,
    createdBy: b.createdBy,
    updatedBy: b.updatedBy,
  };
}

export const getAgentMe: RequestHandler = async (req, res) => {
  const user = await User.findById(req.user!.userId).select('fullName email phoneNumber role isActive');
  if (!user) throw ApiError.notFound('Account not found');
  const profile = await AgentProfile.findOne({ userId: user.id });
  const [supplierCount, commissionAgg] = await Promise.all([
    Supplier.countDocuments({ $or: [{ currentAssignedAgentId: user.id }, { originalRecruitingAgentId: user.id }] }),
    CommissionLedger.find({ $or: [{ originalRecruitingAgentId: user.id }, { currentAssignedAgentId: user.id }] }).select('status recruitingShareKobo assignedShareKobo originalRecruitingAgentId currentAssignedAgentId'),
  ]);
  const commissions = { payableKobo: 0, paidKobo: 0, pendingKobo: 0 };
  for (const c of commissionAgg) {
    const mine = (String(c.originalRecruitingAgentId) === user.id ? c.recruitingShareKobo : 0) + (String(c.currentAssignedAgentId) === user.id ? c.assignedShareKobo : 0);
    if (c.status === 'paid') commissions.paidKobo += mine;
    else if (c.status === 'payable') commissions.payableKobo += mine;
    else if (c.status === 'pending') commissions.pendingKobo += mine;
  }
  res.json({ data: { user: { id: user.id, fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber, role: user.role }, profile, summary: { suppliers: supplierCount, commissions } } });
};

export const createSupplierDraft: RequestHandler = async (req, res) => {
  const userId = req.user!.userId;
  const body = req.body as any;
  const supplier = await Supplier.create({
    ...body,
    alternatePhone: body.alternatePhone || undefined,
    community: body.community || undefined,
    landmark: body.landmark || undefined,
    description: body.description || undefined,
    operatingDays: body.operatingDays || undefined,
    operatingHours: body.operatingHours || undefined,
    verificationStatus: 'draft',
    originalRecruitingAgentId: userId,
    currentAssignedAgentId: userId,
    createdBy: userId,
    updatedBy: userId,
    isActive: true,
  });
  await SupplierAssignmentHistory.create({ supplierId: supplier._id, fromAgentId: undefined, toAgentId: userId, reason: 'Initial recruiting agent assignment', changedBy: userId });
  await recordAudit({ ...actor(req), action: 'supplier.created', entityType: 'Supplier', entityId: supplier.id, summary: `Supplier draft created: ${supplier.businessName}`, after: { businessName: supplier.businessName, status: supplier.verificationStatus } });
  res.status(201).json({ data: { supplier: supplierAgentShape(supplier) } });
};

export const listMySuppliers: RequestHandler = async (req, res) => {
  const userId = req.user!.userId;
  const suppliers = await Supplier.find({ $or: [{ currentAssignedAgentId: userId }, { originalRecruitingAgentId: userId }] }).sort({ updatedAt: -1 }).limit(200);
  res.json({ data: { items: suppliers.map(supplierAgentShape) } });
};

export const getMySupplier: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentAccess(supplier, req.user!.userId);
  const [products, documents, bank] = await Promise.all([
    SupplierProduct.find({ supplierId: supplier._id }).sort({ updatedAt: -1 }),
    SupplierDocument.find({ supplierId: supplier._id }).sort({ createdAt: -1 }).select('-storageKey'),
    SupplierBankAccount.findOne({ supplierId: supplier._id, isActive: true }).sort({ createdAt: -1 }),
  ]);
  res.json({ data: { supplier: supplierAgentShape(supplier), products, documents, bank: bank ? bankAgentShape(bank) : null } });
};

export const updateMySupplier: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  if (supplier.verificationStatus === 'suspended') throw ApiError.conflict('Suspended suppliers cannot be edited by an agent');
  const before = { businessName: supplier.businessName, phoneNumber: supplier.phoneNumber, address: supplier.address, category: supplier.category };
  Object.assign(supplier, req.body, { updatedBy: req.user!.userId });
  await supplier.save();
  await recordAudit({ ...actor(req), action: 'supplier.updated', entityType: 'Supplier', entityId: supplier.id, summary: `Supplier updated: ${supplier.businessName}`, before, after: { businessName: supplier.businessName, phoneNumber: supplier.phoneNumber, address: supplier.address, category: supplier.category } });
  res.json({ data: { supplier: supplierAgentShape(supplier) } });
};

export const createSupplierProduct: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  const body = req.body as any;
  const product = await SupplierProduct.create({
    supplierId: supplier._id,
    ...body,
    description: body.description || undefined,
    lastStockUpdateAt: new Date(),
    lastConfirmedAt: body.availabilityStatus === 'available' ? new Date() : undefined,
    updatedBy: req.user!.userId,
    isActive: true,
  });
  await recordAudit({ ...actor(req), action: 'supplier_product.created', entityType: 'SupplierProduct', entityId: product.id, summary: `Product added for ${supplier.businessName}: ${product.name}`, after: { name: product.name, priceKobo: product.priceKobo, unit: product.unit } });
  res.status(201).json({ data: { product } });
};

export const updateSupplierProduct: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  const product = await SupplierProduct.findOne({ _id: req.params.productId, supplierId: supplier._id });
  if (!product) throw ApiError.notFound('Product not found');
  const before = { name: product.name, priceKobo: product.priceKobo, quantityAvailable: product.quantityAvailable, availabilityStatus: product.availabilityStatus };
  Object.assign(product, req.body);
  if (req.body.description === '') product.description = undefined;
  product.lastStockUpdateAt = new Date();
  if (product.availabilityStatus === 'available') product.lastConfirmedAt = new Date();
  product.updatedBy = req.user!.userId;
  await product.save();
  await recordAudit({ ...actor(req), action: 'supplier_product.updated', entityType: 'SupplierProduct', entityId: product.id, summary: `Product updated for ${supplier.businessName}: ${product.name}`, before, after: { name: product.name, priceKobo: product.priceKobo, quantityAvailable: product.quantityAvailable, availabilityStatus: product.availabilityStatus } });
  res.json({ data: { product } });
};

function asImageFiles(files: Request['files']): Express.Multer.File[] {
  if (!files || Array.isArray(files)) return Array.isArray(files) ? files : [];
  return Object.values(files).flat();
}

async function findManagedProduct(req: Request) {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  const product = await SupplierProduct.findOne({ _id: req.params.productId, supplierId: supplier._id });
  if (!product) throw ApiError.notFound('Product not found');
  return { supplier, product };
}

/**
 * Public product photos use the platform's normal public image store. They must never be placed in
 * the private signed-document store, and signed documents must never be placed here.
 */
export const uploadSupplierProductImages: RequestHandler = async (req, res) => {
  const { supplier, product } = await findManagedProduct(req);
  const files = asImageFiles(req.files);
  if (!files.length) throw ApiError.badRequest('Select at least one JPEG, PNG or WebP image');
  if (product.images.length + files.length > MAX_IMAGE_FILES) {
    throw ApiError.badRequest(`A product can hold at most ${MAX_IMAGE_FILES} images`);
  }

  const folder = supplierProductFolder(supplier.id);
  const stored = [];
  try {
    for (const file of files) stored.push(await storeImage(file, folder));
  } catch (err) {
    await Promise.allSettled(stored.map((image) => deleteImage(image.publicId, folder)));
    logger.error('Image storage rejected the supplier product upload', err instanceof Error ? err.message : err);
    throw new ApiError(502, 'UPLOAD_FAILED', 'The image service refused that upload. Try again in a moment.');
  }

  product.images.push(...stored);
  product.updatedBy = req.user!.userId;
  await product.save();
  await recordAudit({
    ...actor(req),
    action: 'supplier_product.images_uploaded',
    entityType: 'SupplierProduct',
    entityId: product.id,
    summary: `Product images uploaded for ${supplier.businessName}: ${product.name}`,
    after: { count: files.length, publicIds: stored.map((i) => i.publicId) },
  });
  res.status(201).json({ data: { product } });
};

export const deleteSupplierProductImage: RequestHandler = async (req, res) => {
  const { supplier, product } = await findManagedProduct(req);
  const publicId = String(req.query.publicId ?? '');
  if (!publicId || !product.images.some((image) => image.publicId === publicId)) {
    throw ApiError.notFound('Product image not found');
  }
  const folder = supplierProductFolder(supplier.id);
  await deleteImage(publicId, folder);
  product.images = product.images.filter((image) => image.publicId !== publicId);
  product.updatedBy = req.user!.userId;
  await product.save();
  await recordAudit({
    ...actor(req),
    action: 'supplier_product.image_deleted',
    entityType: 'SupplierProduct',
    entityId: product.id,
    summary: `Product image removed for ${supplier.businessName}: ${product.name}`,
    after: { publicId },
  });
  res.json({ data: { product } });
};

export const uploadSupplierDocument: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  const file = req.file;
  if (!file) throw ApiError.badRequest('A PDF, JPG, or PNG document is required');
  const type = String(req.body?.type || 'signed_registration_form') as 'signed_registration_form' | 'identity' | 'business_proof' | 'other';
  const allowed = ['signed_registration_form', 'identity', 'business_proof', 'other'] as const;
  if (!allowed.includes(type)) throw ApiError.badRequest('Invalid document type');
  const stored = await storePrivateDocument(file, supplierDocumentFolder(supplier.id));
  const doc = await SupplierDocument.create({
    supplierId: supplier._id,
    type,
    fileName: stored.fileName,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    storageKey: stored.storageKey,
    checksum: stored.checksum,
    uploadedBy: req.user!.userId,
    reviewStatus: 'pending_review',
  });
  await recordAudit({ ...actor(req), action: 'supplier_document.uploaded', entityType: 'SupplierDocument', entityId: doc.id, summary: `Document uploaded for ${supplier.businessName}`, after: { type: doc.type, fileName: doc.fileName, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes } });
  res.status(201).json({ data: { document: { id: doc.id, type: doc.type, fileName: doc.fileName, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes, reviewStatus: doc.reviewStatus, createdAt: doc.createdAt } } });
};

export const listSupplierDocuments: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentAccess(supplier, req.user!.userId);
  const docs = await SupplierDocument.find({ supplierId: supplier._id }).sort({ createdAt: -1 }).select('-storageKey');
  res.json({ data: { items: docs } });
};

export const upsertSupplierBank: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  const body = req.body as any;
  const accountNumber = String(body.accountNumber || '').replace(/\D/g, '');
  const existing = await SupplierBankAccount.find({ supplierId: supplier._id, isActive: true });
  for (const b of existing) {
    b.isActive = false;
    b.updatedBy = req.user!.userId;
    await b.save();
  }
  const bank = await SupplierBankAccount.create({
    supplierId: supplier._id,
    bankName: body.bankName,
    accountName: body.accountName,
    accountNumber,
    accountLast4: accountNumber.slice(-4),
    preferredSettlementMethod: body.preferredSettlementMethod || undefined,
    verificationStatus: 'pending_review',
    isActive: true,
    createdBy: req.user!.userId,
  });
  await recordAudit({ ...actor(req), action: 'supplier_bank.submitted', entityType: 'SupplierBankAccount', entityId: bank.id, summary: `Bank details submitted for ${supplier.businessName}`, after: { bankName: bank.bankName, accountName: bank.accountName, accountLast4: bank.accountLast4, verificationStatus: bank.verificationStatus } });
  res.status(201).json({ data: { bank: bankAgentShape(bank) } });
};

export const submitSupplierForReview: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  assertAgentManageAccess(supplier, req.user!.userId);
  if (!['draft', 'rejected'].includes(supplier.verificationStatus)) {
    throw ApiError.conflict('Only draft or rejected suppliers can be submitted for review');
  }
  const signedForm = await SupplierDocument.findOne({ supplierId: supplier._id, type: 'signed_registration_form' }).sort({ createdAt: -1 });
  if (!signedForm) throw ApiError.badRequest('A signed physical registration form must be uploaded before submission');
  const bank = await SupplierBankAccount.findOne({ supplierId: supplier._id, isActive: true }).sort({ createdAt: -1 });
  if (!bank) throw ApiError.badRequest('Supplier bank/payment details are required before submission');
  const before = { verificationStatus: supplier.verificationStatus };
  supplier.verificationStatus = 'pending_review';
  supplier.verificationNote = undefined;
  supplier.updatedBy = req.user!.userId;
  await supplier.save();
  await recordAudit({ ...actor(req), action: 'supplier.submitted_for_review', entityType: 'Supplier', entityId: supplier.id, summary: `Supplier submitted for review: ${supplier.businessName}`, before, after: { verificationStatus: supplier.verificationStatus } });
  res.json({ data: { supplier: supplierAgentShape(supplier) } });
};

export const listMyCommissions: RequestHandler = async (req, res) => {
  const userId = req.user!.userId;
  const items = await CommissionLedger.find({ $or: [{ originalRecruitingAgentId: userId }, { currentAssignedAgentId: userId }] }).sort({ createdAt: -1 }).limit(200);
  res.json({ data: { items } });
};

export const listPublicSuppliers: RequestHandler = async (req, res) => {
  const q: any = { verificationStatus: 'approved', isActive: true };
  if (req.query.category) q.category = String(req.query.category);
  if (req.query.state) q.state = String(req.query.state);
  if (req.query.town) q.town = String(req.query.town);
  if (req.query.community) q.community = String(req.query.community);
  const items = await Supplier.find(q).sort({ updatedAt: -1 }).limit(200);
  res.json({ data: { items: items.map(supplierPublicShape) } });
};

export const getPublicSupplier: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findOne({ _id: req.params.id, verificationStatus: 'approved', isActive: true });
  if (!supplier) throw ApiError.notFound('Supplier not found');
  const products = await SupplierProduct.find({ supplierId: supplier._id, isActive: true, availabilityStatus: { $ne: 'inactive' } }).sort({ updatedAt: -1 }).limit(200);
  res.json({ data: { supplier: supplierPublicShape(supplier), products } });
};

export const listPublicProducts: RequestHandler = async (req, res) => {
  const q: any = { isActive: true, availabilityStatus: { $ne: 'inactive' } };
  if (req.query.category) q.category = String(req.query.category);
  if (req.query.availability) q.availabilityStatus = String(req.query.availability);
  if (req.query.q) {
    const text = String(req.query.q).trim();
    if (text) q.$or = [{ name: new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { description: new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
  }
  const supplierFilter: any = { verificationStatus: 'approved', isActive: true };
  if (req.query.supplierId) supplierFilter._id = String(req.query.supplierId);
  if (req.query.state) supplierFilter.state = String(req.query.state);
  if (req.query.town) supplierFilter.town = String(req.query.town);
  const products = await SupplierProduct.find(q).sort({ updatedAt: -1 }).limit(300).populate({ path: 'supplierId', match: supplierFilter });
  const items = products
    .filter((p: any) => p.supplierId && p.supplierId.verificationStatus === 'approved' && p.supplierId.isActive)
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      images: p.images,
      priceKobo: p.priceKobo,
      unit: p.unit,
      quantityAvailable: p.quantityAvailable,
      availabilityStatus: p.availabilityStatus,
      lastStockUpdateAt: p.lastStockUpdateAt,
      lastConfirmedAt: p.lastConfirmedAt,
      supplier: supplierPublicShape(p.supplierId),
    }));
  res.json({ data: { items } });
};

// Admin handlers
export const adminListSuppliers: RequestHandler = async (_req, res) => {
  const items = await Supplier.find().sort({ updatedAt: -1 }).limit(500).populate('originalRecruitingAgentId', 'fullName email').populate('currentAssignedAgentId', 'fullName email');
  res.json({ data: { items } });
};

export const adminGetSupplier: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id).populate('originalRecruitingAgentId', 'fullName email').populate('currentAssignedAgentId', 'fullName email');
  if (!supplier) throw ApiError.notFound('Supplier not found');
  const [products, documents, bankAccounts, assignmentHistory] = await Promise.all([
    SupplierProduct.find({ supplierId: supplier._id }).sort({ updatedAt: -1 }),
    SupplierDocument.find({ supplierId: supplier._id }).sort({ createdAt: -1 }),
    SupplierBankAccount.find({ supplierId: supplier._id }).sort({ createdAt: -1 }),
    SupplierAssignmentHistory.find({ supplierId: supplier._id }).sort({ createdAt: -1 }).populate('fromAgentId', 'fullName email').populate('toAgentId', 'fullName email'),
  ]);
  res.json({ data: { supplier, products, documents, bankAccounts: bankAccounts.map(bankAdminShape), assignmentHistory } });
};

export const adminReviewSupplier: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  const status = String(req.body.status);
  if (!['approved', 'rejected', 'suspended', 'pending_review'].includes(status)) throw ApiError.badRequest('Invalid status');
  // no self-approval: admin only route already enforced; also block approving if actor is the recruiting agent (defensive)
  if (status === 'approved' && req.user!.userId === String(supplier.originalRecruitingAgentId)) {
    throw ApiError.forbidden('Recruiting agent cannot approve their own supplier registration');
  }
  const before = { verificationStatus: supplier.verificationStatus, verificationNote: supplier.verificationNote };
  supplier.verificationStatus = status as any;
  supplier.verificationNote = req.body.note?.trim() || undefined;
  if (status === 'approved') { supplier.verifiedAt = new Date(); supplier.verifiedBy = req.user!.userId; }
  supplier.updatedBy = req.user!.userId;
  await supplier.save();
  await recordAudit({ ...actor(req), action: 'supplier.reviewed', entityType: 'Supplier', entityId: supplier.id, summary: `Supplier ${status}: ${supplier.businessName}`, before, after: { verificationStatus: supplier.verificationStatus, verificationNote: supplier.verificationNote } });
  res.json({ data: { supplier } });
};

export const adminAssignSupplier: RequestHandler = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw ApiError.notFound('Supplier not found');
  const agent = await User.findById(req.body.agentId);
  if (!agent || agent.role !== 'agent' || !agent.isActive) throw ApiError.badRequest('Agent not found or inactive');
  const profile = await AgentProfile.findOne({ userId: agent.id });
  if (!profile || profile.approvalStatus !== 'approved') throw ApiError.badRequest('Agent must be approved before assignment');
  const from = supplier.currentAssignedAgentId ? String(supplier.currentAssignedAgentId) : undefined;
  const to = agent.id;
  if (from === to) return res.json({ data: { supplier } });
  supplier.currentAssignedAgentId = agent._id as any;
  supplier.updatedBy = req.user!.userId;
  await supplier.save();
  await SupplierAssignmentHistory.create({ supplierId: supplier._id, fromAgentId: from as any, toAgentId: agent._id as any, reason: req.body.reason || undefined, changedBy: req.user!.userId });
  await recordAudit({ ...actor(req), action: 'supplier.assigned', entityType: 'Supplier', entityId: supplier.id, summary: `Supplier assigned: ${supplier.businessName}`, before: { currentAssignedAgentId: from }, after: { currentAssignedAgentId: to } });
  res.json({ data: { supplier } });
};

export const adminListAgents: RequestHandler = async (_req, res) => {
  const agents = await User.find({ role: 'agent' }).select('fullName email phoneNumber role isActive createdAt').sort({ createdAt: -1 }).limit(500);
  const profiles = await AgentProfile.find({ userId: { $in: agents.map((a) => a._id) } });
  const byUser = new Map(profiles.map((p) => [String(p.userId), p]));
  res.json({ data: { items: agents.map((a) => ({ ...a.toJSON(), agentProfile: byUser.get(a.id) ?? null })) } });
};

export const adminReviewAgent: RequestHandler = async (req, res) => {
  const user = await User.findById(req.params.userId);
  if (!user || user.role !== 'agent') throw ApiError.notFound('Agent not found');
  const status = String(req.body.status);
  if (!['pending', 'approved', 'rejected', 'suspended'].includes(status)) throw ApiError.badRequest('Invalid status');
  let profile = await AgentProfile.findOne({ userId: user._id });
  if (!profile) profile = await AgentProfile.create({ userId: user._id, approvalStatus: 'pending' });
  const before = { approvalStatus: profile.approvalStatus };
  profile.approvalStatus = status as any;
  profile.reviewNote = req.body.note?.trim() || undefined;
  if (status === 'approved') { profile.approvedBy = req.user!.userId; profile.approvedAt = new Date(); }
  await profile.save();
  await recordAudit({ ...actor(req), action: 'agent.reviewed', entityType: 'AgentProfile', entityId: profile.id, summary: `Agent ${status}: ${user.fullName}`, before, after: { approvalStatus: profile.approvalStatus } });
  res.json({ data: { agent: { id: user.id, fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber }, profile } });
};

export const adminDownloadSupplierDocument: RequestHandler = async (req, res) => {
  const doc = await SupplierDocument.findById(req.params.docId);
  if (!doc) throw ApiError.notFound('Document not found');
  // admin only via route guard; stream private file
  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${doc.fileName.replace(/"/g, '')}"`);
  const stream = openPrivateDocument(doc.storageKey);
  stream.on('error', () => {
    if (!res.headersSent) res.status(404).end();
  });
  stream.pipe(res);
};

export const adminReviewSupplierDocument: RequestHandler = async (req, res) => {
  const doc = await SupplierDocument.findById(req.params.docId);
  if (!doc) throw ApiError.notFound('Document not found');
  const status = String(req.body.status);
  if (!['pending_review', 'approved', 'rejected'].includes(status)) throw ApiError.badRequest('Invalid status');
  const before = { reviewStatus: doc.reviewStatus };
  doc.reviewStatus = status as any;
  doc.reviewNote = req.body.note?.trim() || undefined;
  doc.reviewedBy = req.user!.userId;
  doc.reviewedAt = new Date();
  await doc.save();
  await recordAudit({ ...actor(req), action: 'supplier_document.reviewed', entityType: 'SupplierDocument', entityId: doc.id, before, after: { reviewStatus: doc.reviewStatus } });
  res.json({ data: { document: doc } });
};

export const adminReviewSupplierBank: RequestHandler = async (req, res) => {
  const bank = await SupplierBankAccount.findById(req.params.bankId);
  if (!bank) throw ApiError.notFound('Bank record not found');
  const status = String(req.body.status);
  if (!['unverified', 'pending_review', 'verified', 'rejected'].includes(status)) throw ApiError.badRequest('Invalid status');
  const before = { verificationStatus: bank.verificationStatus, isActive: bank.isActive };
  bank.verificationStatus = status as any;
  bank.verificationNote = req.body.note?.trim() || undefined;
  bank.verifiedBy = req.user!.userId;
  bank.verifiedAt = new Date();
  bank.updatedBy = req.user!.userId;
  await bank.save();
  await recordAudit({ ...actor(req), action: 'supplier_bank.reviewed', entityType: 'SupplierBankAccount', entityId: bank.id, before, after: { verificationStatus: bank.verificationStatus }, metadata: { accountLast4: bank.accountLast4 } });
  res.json({ data: { bank: bankAdminShape(bank) } });
};

export const adminListCommissions: RequestHandler = async (_req, res) => {
  const items = await CommissionLedger.find().sort({ createdAt: -1 }).limit(500);
  res.json({ data: { items } });
};

export const adminListAuditLogs: RequestHandler = async (req, res) => {
  const q: any = {};
  if (req.query.entityType) q.entityType = String(req.query.entityType);
  if (req.query.entityId) q.entityId = String(req.query.entityId);
  const items = await AuditLog.find(q).sort({ createdAt: -1 }).limit(200);
  res.json({ data: { items } });
};

export const adminUpdateCommissionStatus: RequestHandler = async (req, res) => {
  const { status, note } = req.body as { status: string; note?: string };
  if (!['pending', 'payable', 'paid', 'cancelled'].includes(status)) throw ApiError.badRequest('Invalid commission status');
  const item = await CommissionLedger.findById(req.params.id);
  if (!item) throw ApiError.notFound('Commission record not found');
  if (item.status === 'reversed') throw ApiError.conflict('Reversed commissions cannot be changed');
  const before = item.toObject();
  item.status = status as any;
  if (note?.trim()) item.note = note.trim();
  await item.save();
  await recordAudit({ ...actor(req), action: 'commission.status_updated', entityType: 'CommissionLedger', entityId: item.id, before: { ...before }, after: { ...item.toObject() }, summary: `Commission marked ${status}` });
  res.json({ data: { commission: item } });
};

export const createAvailabilityRequest: RequestHandler = async (req, res) => {
  const buyerId = req.user!.userId;
  const { supplierProductId, quantity, note } = req.body as any;
  const product = await SupplierProduct.findById(supplierProductId);
  if (!product || !product.isActive) throw ApiError.notFound('Product not found');
  const supplier = await Supplier.findById(product.supplierId);
  if (!supplier || !supplier.isActive || supplier.verificationStatus !== 'approved') throw ApiError.notFound('Supplier not found');
  const requestDoc = await AvailabilityRequest.create({
    buyerId,
    supplierId: supplier._id,
    supplierProductId: product._id,
    assignedAgentId: supplier.currentAssignedAgentId,
    quantity,
    note,
    status: 'pending',
  });
  await recordAudit({ ...actor(req), action: 'availability_request.created', entityType: 'AvailabilityRequest', entityId: requestDoc.id, summary: `Availability request for ${product.name}` });
  res.status(201).json({ data: { request: requestDoc } });
};

export const listMyAvailabilityRequests: RequestHandler = async (req, res) => {
  const items = await AvailabilityRequest.find({ buyerId: req.user!.userId }).sort({ createdAt: -1 }).limit(100).populate('supplierProductId').populate('supplierId');
  res.json({ data: { items } });
};

export const listAgentAvailabilityRequests: RequestHandler = async (req, res) => {
  const items = await AvailabilityRequest.find({ assignedAgentId: req.user!.userId }).sort({ createdAt: -1 }).limit(200).populate('supplierProductId').populate('supplierId');
  res.json({ data: { items } });
};

export const respondAvailabilityRequest: RequestHandler = async (req, res) => {
  const item = await AvailabilityRequest.findById(req.params.id);
  if (!item) throw ApiError.notFound('Request not found');
  const isAdmin = req.user!.role === 'admin';
  const isAssignedAgent = req.user!.role === 'agent' && String(item.assignedAgentId ?? '') === req.user!.userId;
  if (!isAdmin && !isAssignedAgent) throw ApiError.forbidden('You cannot respond to this request');
  const status = String(req.body?.status);
  if (!['confirmed', 'unavailable', 'cancelled'].includes(status)) throw ApiError.badRequest('Invalid status');
  item.status = status as any;
  item.responseNote = req.body?.note?.trim() || undefined;
  item.respondedBy = req.user!.userId;
  item.respondedAt = new Date();
  await item.save();
  if (status === 'confirmed') {
    await SupplierProduct.updateOne({ _id: item.supplierProductId }, { $set: { lastConfirmedAt: new Date(), availabilityStatus: 'available' } });
  }
  await recordAudit({ ...actor(req), action: 'availability_request.responded', entityType: 'AvailabilityRequest', entityId: item.id, before: undefined, after: { status: item.status } });
  res.json({ data: { request: item } });
};
