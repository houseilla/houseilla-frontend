import apiClient from './apiClient';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

export interface EnquiryBatchPayload {
  name: string;
  email: string;
  phone: string;
  preferredCallTime: string;
  message: string;
  advertisementIds: number[];
}

export const enquiryService = {
  async submitEnquiry(payload: EnquiryBatchPayload): Promise<{ message: string; count: number }> {
    const response = await apiClient.post(API_ENDPOINTS.ENQUIRIES, payload);
    return response.data;
  }
};
