import type {
  AdvertisementPremiumStatus,
  AdvertisementVerificationStatus
} from './advertisementEnums';

export type PropertySearchScope = 'all' | 'premium' | 'verified';

export interface PropertySearchFilters {
  purpose?: string;
  purposes?: string;
  types?: string;
  budget?: string;
  minBudget?: string;
  maxBudget?: string;
  saleMin?: string;
  saleMax?: string;
  rentMin?: string;
  rentMax?: string;
  leaseMin?: string;
  leaseMax?: string;
  pincode?: string;
  pincodes?: string;
  q?: string;
  isPremium?: AdvertisementPremiumStatus;
  isVerified?: AdvertisementVerificationStatus;
  page?: number;
  size?: number;
}
