import { request } from './apiClient';
import type { FarmerProfile, IdType } from '../types';

export interface KycPayload {
  farmName: string;
  businessName?: string;
  address: string;
  town: string;
  state: string;
  idType?: IdType;
  idNumber?: string;
  cacNumber?: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export const kycService = {
  async submit(payload: KycPayload): Promise<{ farmerProfile: FarmerProfile }> {
    return request<{ farmerProfile: FarmerProfile }>({ method: 'POST', url: '/kyc', data: payload });
  },
};
