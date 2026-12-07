import type {
  AdvertisementPremiumStatus,
  AdvertisementVerificationStatus
} from './advertisementEnums';

export type PropertySearchScope = 'all' | 'premium' | 'verified';

export interface PropertySearchFilters {
  purpose?: number;
  purposes?: number[];
  types?: number[];
  budget?: string;
  minBudget?: number;
  maxBudget?: number;
  saleMin?: number;
  saleMax?: number;
  rentMin?: number;
  rentMax?: number;
  leaseMin?: number;
  leaseMax?: number;
  pincode?: string;
  pincodes?: string[];
  q?: string;
  isPremium?: number;
  isVerified?: number;
  // Common refinements
  advertiserName?: string;
  advertiserTypes?: number[];
  minArea?: number;
  maxArea?: number;
  // Flat sub-filters
  flatTypes?: string[];
  flatFurnishings?: string[];
  flatFacings?: string[];
  flatCommunity?: boolean;
  flatLift?: boolean;
  // House sub-filters
  houseBedrooms?: number[];
  houseRoadFacings?: string[];
  houseFurnishings?: string[];
  // Land sub-filters
  landRoadFacings?: string[];
  landTypes?: string[];
  landBoundaryWall?: boolean;
  landCornerPlot?: boolean;
  // Office sub-filters
  officeFurnishedTypes?: string[];
  officeWashroom?: boolean;
  officeParking?: boolean;
  // Shop sub-filters
  shopFloors?: number[];
  shopMainRoadFacing?: boolean;
  // Warehouse sub-filters
  warehouseUpgradeable?: boolean;
  warehouseRoofTypes?: string[];
  warehouseLoadingDock?: boolean;
  page?: number;
  size?: number;
}
