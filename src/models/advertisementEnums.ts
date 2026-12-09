// 1. Advertisement Category
export enum AdvertisementCategory {
  PRIVATE = 0,
  COMMERCIAL = 1
}

export const AdvertisementCategoryLabels: Record<AdvertisementCategory, string> = {
  [AdvertisementCategory.PRIVATE]: 'Private',
  [AdvertisementCategory.COMMERCIAL]: 'Commercial'
};

// 2. Advertiser Type
export enum AdvertiserType {
  BROKER = 0,
  BUILDER = 1,
  INDIVIDUAL = 2
}

export const AdvertiserTypeLabels: Record<AdvertiserType, string> = {
  [AdvertiserType.BROKER]: 'Broker / Agent',
  [AdvertiserType.BUILDER]: 'Builder / Promoter',
  [AdvertiserType.INDIVIDUAL]: 'Individual / Owner'
};

export function getAdvertiserTypeLabel(value: number): string {
  return AdvertiserTypeLabels[Number(value) as AdvertiserType] || 'UNKNOWN';
}

// 3. Advertisement Property Type (Master Discriminator)
export enum AdvertisementPropertyType {
  PRIVATE_LAND = 0,
  HOUSE = 1,
  FLAT = 2,
  COMMERCIAL_LAND = 3,
  SHOP = 4,
  OFFICE = 5,
  WAREHOUSE = 6
}

export const AdvertisementPropertyTypeLabels: Record<AdvertisementPropertyType, string> = {
  [AdvertisementPropertyType.PRIVATE_LAND]: 'Private Land',
  [AdvertisementPropertyType.HOUSE]: 'House',
  [AdvertisementPropertyType.FLAT]: 'Flat',
  [AdvertisementPropertyType.COMMERCIAL_LAND]: 'Commercial Land',
  [AdvertisementPropertyType.SHOP]: 'Shop',
  [AdvertisementPropertyType.OFFICE]: 'Office',
  [AdvertisementPropertyType.WAREHOUSE]: 'Warehouse'
};

export function getPropertyTypeLabel(value: number, fallback = 'Property'): string {
  return AdvertisementPropertyTypeLabels[Number(value) as AdvertisementPropertyType] || fallback;
}

// 4. Advertisement Purpose
export enum AdvertisementPurpose {
  SALE = 0,
  RENT = 1,
  LEASE = 2
}

export const AdvertisementPurposeLabels: Record<AdvertisementPurpose, string> = {
  [AdvertisementPurpose.SALE]: 'Sale',
  [AdvertisementPurpose.RENT]: 'Rent',
  [AdvertisementPurpose.LEASE]: 'Lease'
};

export function getPurposeShortLabel(value: number): string {
  return AdvertisementPurposeLabels[Number(value) as AdvertisementPurpose] || '';
}

export function getPurposeForDisplay(value: number, fallback = ''): string {
  const short = getPurposeShortLabel(value);
  return short ? `For ${short}` : fallback;
}

// 5. Advertiser Contractual
export enum AdvertiserContractual {
  FREE = 0,
  PREMIUM = 1
}

// 6. Advertisement Status
export enum AdvertisementStatus {
  DRAFT = 0,
  ACTIVE = 1,
  ARCHIVED = 2
}

export const AdvertisementStatusLabels: Record<AdvertisementStatus, string> = {
  [AdvertisementStatus.DRAFT]: 'Draft',
  [AdvertisementStatus.ACTIVE]: 'Active',
  [AdvertisementStatus.ARCHIVED]: 'Archived'
};

export function getAdvertisementStatusLabel(value: number): string {
  return AdvertisementStatusLabels[Number(value) as AdvertisementStatus] || 'UNKNOWN';
}

// 7. Advertisement Premium Status
export enum AdvertisementPremiumStatus {
  STANDARD = 0,
  PREMIUM = 1
}

export const AdvertisementPremiumStatusLabels: Record<AdvertisementPremiumStatus, string> = {
  [AdvertisementPremiumStatus.STANDARD]: 'Standard',
  [AdvertisementPremiumStatus.PREMIUM]: 'Premium'
};

export function getAdvertisementPremiumLabel(value: number | string): string {
  if (value === AdvertisementPremiumStatus.PREMIUM || value === 'PREMIUM') return 'Premium';
  return 'Standard';
}

// 8. Advertisement Verification Status
export enum AdvertisementVerificationStatus {
  UNVERIFIED = 0,
  VERIFIED = 1
}

export const AdvertisementVerificationStatusLabels: Record<AdvertisementVerificationStatus, string> = {
  [AdvertisementVerificationStatus.UNVERIFIED]: 'Unverified',
  [AdvertisementVerificationStatus.VERIFIED]: 'Verified'
};

export function getAdvertisementVerificationLabel(value: number | string): string {
  if (value === AdvertisementVerificationStatus.VERIFIED || value === 'VERIFIED') return 'Verified';
  return 'Unverified';
}