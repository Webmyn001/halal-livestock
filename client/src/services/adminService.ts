import { request } from './apiClient';
import type {
  AdminCounts,
  AdminUserPage,
  Complaint,
  Dispute,
  FarmerProfile,
  Order,
  PlatformInfo,
  Settlement,
  User,
  VisitorAnalytics,
} from '../types';

export interface KycQueueEntry {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  isEmailVerified: boolean;
  profile: (FarmerProfile & { documentPublicId?: string }) | null;
}

export interface ComplaintWithContact extends Complaint {
  reporterName: string;
  reporterEmail: string;
  reporterPhone?: string;
}

export type SettingsPatch = Omit<PlatformInfo, 'maintenanceNote'> & { maintenanceNote?: string };

export const adminService = {
  async counts(): Promise<AdminCounts> {
    const data = await request<{ counts: AdminCounts }>({ method: 'GET', url: '/admin/counts' });
    return data.counts;
  },

  async complaints(status?: string): Promise<ComplaintWithContact[]> {
    const data = await request<{ complaints: ComplaintWithContact[] }>({
      method: 'GET',
      url: '/admin/complaints',
      params: status ? { status } : {},
    });
    return data.complaints;
  },

  async reviewComplaint(id: string, status: string, response: string): Promise<Complaint> {
    const data = await request<{ complaint: Complaint }>({
      method: 'PATCH',
      url: `/admin/complaints/${id}`,
      data: { status, response },
    });
    return data.complaint;
  },

  async kycQueue(status: string): Promise<KycQueueEntry[]> {
    const data = await request<{ farmers: KycQueueEntry[] }>({ method: 'GET', url: '/admin/kyc', params: { status } });
    return data.farmers;
  },

  async reviewKyc(userId: string, decision: 'approved' | 'rejected', note: string): Promise<User> {
    const data = await request<{ farmer: User }>({ method: 'POST', url: `/admin/kyc/${userId}`, data: { decision, note } });
    return data.farmer;
  },

  async orders(params?: string | { status?: string; q?: string; payoutStatus?: string; dispute?: string }): Promise<Order[]> {
    const query: Record<string, string> = {};
    if (typeof params === 'string') {
      if (params) query.status = params;
    } else if (params) {
      if (params.status) query.status = params.status;
      if (params.q) query.q = params.q;
      if (params.payoutStatus) query.payoutStatus = params.payoutStatus;
      if (params.dispute) query.dispute = params.dispute;
    }
    const data = await request<{ orders: Order[] }>({ method: 'GET', url: '/admin/orders', params: query });
    return data.orders;
  },

  async settlements(status?: string): Promise<Settlement[]> {
    const data = await request<{ settlements: Settlement[] }>({ method: 'GET', url: '/admin/settlements', params: status ? { status } : {} });
    return data.settlements;
  },

  async releaseSettlement(id: string, payload: { reference: string; note?: string; payoutEvidence?: string }): Promise<Settlement> {
    const data = await request<{ settlement: Settlement }>({
      method: 'POST',
      url: `/admin/settlements/${id}/release`,
      data: payload,
    });
    return data.settlement;
  },

  async disputes(status?: string): Promise<Dispute[]> {
    const data = await request<{ disputes: Dispute[] }>({ method: 'GET', url: '/admin/disputes', params: status ? { status } : {} });
    return data.disputes;
  },

  async ruleDispute(id: string, outcome: 'refund' | 'release', note: string): Promise<Dispute> {
    const data = await request<{ dispute: Dispute }>({ method: 'POST', url: `/admin/disputes/${id}/rule`, data: { outcome, note } });
    return data.dispute;
  },

  async moderateListing(id: string, action: 'restore' | 'remove', reason?: string): Promise<void> {
    await request<{ listing: unknown }>({ method: 'POST', url: `/admin/listings/${id}/moderate`, data: { action, reason } });
  },

  async deleteListing(id: string): Promise<void> {
    await request<{ success: boolean }>({ method: 'DELETE', url: `/admin/listings/${id}` });
  },

  async users(params: {
    role?: string;
    verification?: string;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<AdminUserPage> {
    const data = await request<AdminUserPage>({ method: 'GET', url: '/admin/users', params });
    return data;
  },

  async deleteUser(id: string, reason?: string): Promise<void> {
    await request<{ deleted: boolean }>({ method: 'DELETE', url: `/admin/users/${id}`, data: { reason } });
  },

  async visitorAnalytics(days = 14): Promise<VisitorAnalytics> {
    const data = await request<{ analytics: VisitorAnalytics }>({
      method: 'GET',
      url: '/admin/analytics/visitors',
      params: { days },
    });
    return data.analytics;
  },

  async settings(): Promise<PlatformInfo> {
    const data = await request<{ settings: PlatformInfo }>({ method: 'GET', url: '/admin/settings' });
    return data.settings;
  },

  async saveSettings(patch: SettingsPatch): Promise<PlatformInfo> {
    const data = await request<{ settings: PlatformInfo }>({ method: 'PUT', url: '/admin/settings', data: patch });
    return data.settings;
  },

  async listAgents(): Promise<any[]> {
    const data = await request<{ items: any[] }>({ method: 'GET', url: '/admin/agents' });
    return data.items;
  },
  async reviewAgent(userId: string, status: string, note?: string): Promise<any> {
    const data = await request<{ agent: any; profile: any }>({ method: 'PATCH', url: `/admin/agents/${userId}/review`, data: { status, note } });
    return data;
  },
  async listSuppliers(): Promise<any[]> {
    const data = await request<{ items: any[] }>({ method: 'GET', url: '/admin/suppliers' });
    return data.items;
  },
  async getSupplier(id: string): Promise<any> {
    const data = await request<any>({ method: 'GET', url: `/admin/suppliers/${id}` });
    return data;
  },
  async reviewSupplier(id: string, status: string, note?: string): Promise<any> {
    const data = await request<{ supplier: any }>({ method: 'PATCH', url: `/admin/suppliers/${id}/review`, data: { status, note } });
    return data.supplier;
  },
  async assignSupplier(id: string, agentId: string, reason?: string): Promise<any> {
    const data = await request<{ supplier: any }>({ method: 'POST', url: `/admin/suppliers/${id}/assign`, data: { agentId, reason } });
    return data.supplier;
  },
  async reviewSupplierDocument(docId: string, status: string, note?: string): Promise<any> {
    const data = await request<{ document: any }>({ method: 'PATCH', url: `/admin/supplier-documents/${docId}/review`, data: { status, note } });
    return data.document;
  },
  async reviewSupplierBank(bankId: string, status: string, note?: string): Promise<any> {
    const data = await request<{ bank: any }>({ method: 'PATCH', url: `/admin/supplier-bank/${bankId}/review`, data: { status, note } });
    return data.bank;
  },
  async listCommissions(): Promise<any[]> {
    const data = await request<{ items: any[] }>({ method: 'GET', url: '/admin/commissions' });
    return data.items;
  },
  async updateCommissionStatus(id: string, status: string, note?: string): Promise<any> {
    const data = await request<{ commission: any }>({ method: 'PATCH', url: `/admin/commissions/${id}/status`, data: { status, note } });
    return data.commission;
  },
  async listAuditLogs(params?: Record<string, string>): Promise<any[]> {
    const data = await request<{ items: any[] }>({ method: 'GET', url: '/admin/audit-logs', params });
    return data.items;
  },
  supplierDocumentDownloadUrl(docId: string): string {
    // Use direct URL with auth handled by browser? No, needs token. We'll use fetch in UI.
    return `/api/v1/admin/supplier-documents/${docId}/download`;
  },
};
