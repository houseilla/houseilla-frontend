import apiClient from './apiClient';
import { API_ENDPOINTS } from '../constants/apiEndpoints';
import type { AdvertisementDetailDTO } from '../models/advertisement';
import {
  AdvertisementPremiumStatus,
  AdvertisementVerificationStatus
} from '../models/advertisementEnums';

const normalizeWishlistItem = (payload: any): AdvertisementDetailDTO => {
  const base = payload && payload.advertisement ? payload.advertisement : payload;
  const normalizedBase = base
    ? {
        ...base,
        isPremium:
          base.isPremium === 1 || base.isPremium === '1' || base.isPremium === 'PREMIUM'
            ? AdvertisementPremiumStatus.PREMIUM
            : AdvertisementPremiumStatus.STANDARD,
        isVerified:
          base.isVerified === 1 || base.isVerified === '1' || base.isVerified === 'VERIFIED'
            ? AdvertisementVerificationStatus.VERIFIED
            : AdvertisementVerificationStatus.UNVERIFIED
      }
    : base;

  if (payload && payload.advertisement) {
    return {
      ...normalizedBase,
      flatDetail: payload.flatDetail ?? null,
      houseDetail: payload.houseDetail ?? null,
      landDetail: payload.landDetail ?? null,
      officeDetail: payload.officeDetail ?? null,
      shopDetail: payload.shopDetail ?? null,
      warehouseDetail: payload.warehouseDetail ?? null,
      coverImage: payload.coverImage ?? null,
      advertiserName: payload.advertiserName ?? null,
      advertiserType: payload.advertiserType ?? null
    };
  }
  return normalizedBase;
};

export const wishlistService = {
  async getMyWishlist(): Promise<AdvertisementDetailDTO[]> {
    const response = await apiClient.get<any[]>(API_ENDPOINTS.BASE_WISHLIST);
    return Array.isArray(response.data) ? response.data.map(normalizeWishlistItem) : [];
  },

  async getMyWishlistIds(): Promise<number[]> {
    const response = await apiClient.get<number[]>(API_ENDPOINTS.WISHLIST_IDS);
    return Array.isArray(response.data) ? response.data.map(Number) : [];
  },

  async toggleWishlistItem(
    advertisementId: number
  ): Promise<{ advertisementId: number; wishlisted: boolean }> {
    const response = await apiClient.post<{ advertisementId: number; wishlisted: boolean }>(
      API_ENDPOINTS.WISHLIST_TOGGLE(advertisementId)
    );
    return response.data;
  },

  async removeWishlistItem(advertisementId: number): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.WISHLIST_ITEM(advertisementId));
  }
};
