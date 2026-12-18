import {
  AdvertisementPropertyType,
  AdvertisementPurpose,
  AdvertisementStatus,
  AdvertisementPremiumStatus,
  AdvertisementVerificationStatus
} from './advertisementEnums';

export interface Advertiser {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  location: string;
  advertiserType: number;
  contractualStatus: number;
}

export interface AdvertisementImage {
  fileId?: number;
  advertisementId: number;
  name: string;
  type: string;
  file?: string;
  base64Data?: string;
}

export interface FlatDetail {
  id: number;
  advertisementId: number;
  isCommunity: boolean;
  buildingRising: string;
  floorNumber: number;
  carpetArea: number;
  flatType: string;
  bathrooms?: number;
  balconies?: number;
  furnishingStatus?: string;
  facing?: string;
  liftAvailable: boolean;
  parkings: number;
  possessionBy: string;
  propertyAge: number;
  amenities: string;
}

export interface LandDetail {
  id: number;
  advertisementId: number;
  landArea: number;
  ownershipType?: string;
  roadFacing?: string;
  landType?: string;
  roadWidth?: number;
  boundaryWall?: boolean;
  cornerPlot?: boolean;
  description: string;
}

export interface HouseDetail {
  id: number;
  advertisementId: number;
  landArea: number;
  carpetArea: number;
  bedrooms?: number;
  bathrooms?: number;
  balconies?: number;
  houseStructure: string;
  noOfParking: number;
  roadFacing: string;
  roadWidth: number;
  propertyAge?: number;
  furnishingStatus?: string;
  boundaryWall?: boolean;
}

export interface OfficeDetail {
  id: number;
  advertisementId: number;
  floorNo: number;
  area: number;
  furnishedType: string;
  cabins?: number;
  workstations?: number;
  washroomAvailable?: boolean;
  pantryAvailable?: boolean;
  centralAc?: boolean;
  powerBackup?: boolean;
  parkings?: number;
}

export interface ShopDetail {
  id: number;
  advertisementId: number;
  floorNo: number;
  area: number;
  mainRoadFacing?: boolean;
  frontageWidth?: number;
  washroomAvailable?: boolean;
  powerBackup?: boolean;
  suitableFor?: string;
}

export interface WarehouseDetail {
  id: number;
  advertisementId: number;
  area: number;
  upgradeable?: boolean;
  roofType?: string;
  ceilingHeight?: number;
  approachRoadWidth?: number;
  loadingDock?: boolean;
  threePhasePower?: boolean;
  fireSafetyNoc?: boolean;
}

export interface Advertisement {
  id: number;
  advertiserId: number;
  propertyType: AdvertisementPropertyType;
  purpose: AdvertisementPurpose;
  listingStatus: AdvertisementStatus;
  price: number;
  description: string;
  propertyNumber?: string;
  areaName: string;
  addressLine1: string;
  addressLine2?: string;
  district?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  isPremium: AdvertisementPremiumStatus;
  isVerified: AdvertisementVerificationStatus;
  updateDate?: string;
  createDate?: string;
}

export interface AdvertisementDetailDTO extends Advertisement {
  flatDetail?: FlatDetail | null;
  houseDetail?: HouseDetail | null;
  landDetail?: LandDetail | null;
  officeDetail?: OfficeDetail | null;
  shopDetail?: ShopDetail | null;
  warehouseDetail?: WarehouseDetail | null;
  coverImage?: AdvertisementImage | null;
  advertiserName?: string | null;
  advertiserType?: number;
}
