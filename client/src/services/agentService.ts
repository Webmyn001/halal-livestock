import { request } from './apiClient';

export function getAgentMe() {
  return request<any>({ method: 'GET', url: '/agent/me' });
}

export function listMySuppliers() {
  return request<{ items: any[] }>({ method: 'GET', url: '/agent/suppliers' });
}

export function createSupplierDraft(payload: any) {
  return request<any>({ method: 'POST', url: '/agent/suppliers', data: payload });
}

export function getMySupplier(id: string) {
  return request<any>({ method: 'GET', url: `/agent/suppliers/${id}` });
}

export function updateMySupplier(id: string, payload: any) {
  return request<any>({ method: 'PATCH', url: `/agent/suppliers/${id}`, data: payload });
}

export function createSupplierProduct(supplierId: string, payload: any) {
  return request<any>({ method: 'POST', url: `/agent/suppliers/${supplierId}/products`, data: payload });
}

export function updateSupplierProduct(supplierId: string, productId: string, payload: any) {
  return request<any>({ method: 'PATCH', url: `/agent/suppliers/${supplierId}/products/${productId}`, data: payload });
}

export function uploadSupplierProductImages(supplierId: string, productId: string, formData: FormData) {
  return request<any>({ method: 'POST', url: `/agent/suppliers/${supplierId}/products/${productId}/images`, data: formData });
}

export function deleteSupplierProductImage(supplierId: string, productId: string, publicId: string) {
  return request<any>({ method: 'DELETE', url: `/agent/suppliers/${supplierId}/products/${productId}/images`, params: { publicId } });
}

export function uploadSupplierDocument(supplierId: string, formData: FormData) {
  return request<any>({ method: 'POST', url: `/agent/suppliers/${supplierId}/documents`, data: formData });
}

export function submitSupplierForReview(supplierId: string) {
  return request<any>({ method: 'POST', url: `/agent/suppliers/${supplierId}/submit` });
}

export function upsertSupplierBank(supplierId: string, payload: any) {
  return request<any>({ method: 'POST', url: `/agent/suppliers/${supplierId}/bank`, data: payload });
}

export function listMyCommissions() {
  return request<{ items: any[] }>({ method: 'GET', url: '/agent/commissions' });
}

export function listAgentAvailabilityRequests() {
  return request<{ items: any[] }>({ method: 'GET', url: '/agent/availability-requests' });
}

export function respondAvailabilityRequest(id: string, payload: { status: string; note?: string }) {
  return request<any>({ method: 'PATCH', url: `/agent/availability-requests/${id}/respond`, data: payload });
}
