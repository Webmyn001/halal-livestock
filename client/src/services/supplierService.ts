import { request } from './apiClient';

export interface PublicSupplier {
  id: string;
  businessName: string;
  category: string;
  state: string;
  town: string;
  community?: string;
  address?: string;
  landmark?: string;
  shopPhotoUrl?: string;
  description?: string;
  operatingDays?: string;
  operatingHours?: string;
  verificationStatus: string;
  isActive: boolean;
}

export interface PublicSupplierProduct {
  id: string;
  name: string;
  category: string;
  description?: string;
  images?: Array<{ url: string; publicId?: string }>;
  priceKobo: number;
  unit: string;
  quantityAvailable?: number;
  availabilityStatus: string;
  lastStockUpdateAt?: string;
  lastConfirmedAt?: string;
  supplier: PublicSupplier;
}

export function listPublicSuppliers(params?: Record<string, string>) {
  return request<{ items: PublicSupplier[] }>({ method: 'GET', url: '/public/suppliers', params });
}

export function getPublicSupplier(id: string) {
  return request<{ supplier: PublicSupplier; products: PublicSupplierProduct[] }>({ method: 'GET', url: `/public/suppliers/${id}` });
}

export function listPublicProducts(params?: Record<string, string>) {
  return request<{ items: PublicSupplierProduct[] }>({ method: 'GET', url: '/public/products', params });
}

export function createAvailabilityRequest(payload: { supplierProductId: string; quantity?: number; note?: string }) {
  return request<any>({ method: 'POST', url: '/availability-requests', data: payload });
}

export function listMyAvailabilityRequests() {
  return request<{ items: any[] }>({ method: 'GET', url: '/availability-requests/mine' });
}
