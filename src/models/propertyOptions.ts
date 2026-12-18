import {
  AdvertisementPurpose,
  AdvertisementPurposeLabels,
  AdvertisementCategory,
  AdvertisementCategoryLabels,
  AdvertisementPropertyType,
  AdvertisementPropertyTypeLabels
} from './advertisementEnums';

// --- Session & Wizard Constants ---
export enum SessionKey {
  OTP_VERIFIED = 'otp_verified',
  AUTH_TOKEN = 'auth_token',
  ADVERTISER = 'advertiser',
  CURRENT_STEP = 'current_step',
  MAX_STEP = 'max_step',
  ADVERTISEMENT = 'advertisement',
  PROPERTY_TYPE = 'property_type',
  PROPERTY_DETAILS = 'property_details',
  ADVERTISEMENT_OPERATION = 'advertisement_operation'
}

export enum WizardStep {
  IDENTIFICATION = 1,
  PROFILE = 2,
  SELECT_ACTION = 3,
  PROPERTY_LOCATION = 4,
  PROPERTY_TYPE_PURPOSE = 5,
  PROPERTY_DETAILS = 6,
  PHOTOS_MEDIA = 7
}

export interface StepMetadata {
  id: WizardStep;
  label: string;
  colorClass: string;
}

export const WIZARD_STEP_LIST: StepMetadata[] = [
  { id: WizardStep.IDENTIFICATION, label: 'Advertiser Identification', colorClass: 'dot-brand-blue' },
  { id: WizardStep.PROFILE, label: 'Advertiser Profile', colorClass: 'dot-brand-orange' },
  { id: WizardStep.SELECT_ACTION, label: 'Add/Update Advertisements', colorClass: 'dot-brand-gold' },
  { id: WizardStep.PROPERTY_LOCATION, label: 'Property Location', colorClass: 'dot-brand-green' },
  { id: WizardStep.PROPERTY_TYPE_PURPOSE, label: 'Property Type & Purpose', colorClass: 'dot-brand-purple' },
  { id: WizardStep.PROPERTY_DETAILS, label: 'Property Details', colorClass: 'dot-brand-teal' },
  { id: WizardStep.PHOTOS_MEDIA, label: 'Photos & Media', colorClass: 'dot-brand-red' }
];

// --- Shared Core Radio & Dropdown Options ---
export interface RadioOption {
  value: number;
  label: string;
}

export const PURPOSE_OPTIONS: RadioOption[] = [
  { value: AdvertisementPurpose.SALE, label: AdvertisementPurposeLabels[AdvertisementPurpose.SALE] },
  { value: AdvertisementPurpose.RENT, label: AdvertisementPurposeLabels[AdvertisementPurpose.RENT] },
  { value: AdvertisementPurpose.LEASE, label: AdvertisementPurposeLabels[AdvertisementPurpose.LEASE] }
];

export const CATEGORY_OPTIONS: RadioOption[] = [
  { value: AdvertisementCategory.PRIVATE, label: AdvertisementCategoryLabels[AdvertisementCategory.PRIVATE] },
  { value: AdvertisementCategory.COMMERCIAL, label: AdvertisementCategoryLabels[AdvertisementCategory.COMMERCIAL] }
];

export const PRIVATE_SUBTYPE_OPTIONS: RadioOption[] = [
  { value: AdvertisementPropertyType.PRIVATE_LAND, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.PRIVATE_LAND] },
  { value: AdvertisementPropertyType.FLAT, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.FLAT] },
  { value: AdvertisementPropertyType.HOUSE, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.HOUSE] }
];

export const COMMERCIAL_SUBTYPE_OPTIONS: RadioOption[] = [
  { value: AdvertisementPropertyType.OFFICE, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.OFFICE] },
  { value: AdvertisementPropertyType.SHOP, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.SHOP] },
  { value: AdvertisementPropertyType.COMMERCIAL_LAND, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.COMMERCIAL_LAND] },
  { value: AdvertisementPropertyType.WAREHOUSE, label: AdvertisementPropertyTypeLabels[AdvertisementPropertyType.WAREHOUSE] }
];

export const PRICING_UNIT_OPTIONS = [
  { label: 'Thousand', multiplier: 1000 },
  { label: 'Lakh', multiplier: 100000 },
  { label: 'Crore', multiplier: 10000000 }
];

export const LAND_AREA_UNIT_OPTIONS = [
  { label: 'Sq. Ft.', multiplier: 1 },
  { label: 'Katha', multiplier: 720 },
  { label: 'Bigha', multiplier: 14400 },
  { label: 'Acres', multiplier: 43560 }
];

export const HOUSE_STRUCTURE_OPTIONS: string[] = [
  'Simplex',
  'Half-Duplex',
  'Duplex',
  'Triplex',
  'Multi-Floor'
];

export const BUILDING_AREA_UNIT_OPTIONS = [
  { label: 'Sq. Ft.', multiplier: 1 },
  { label: 'Sq. Meter', multiplier: 10.7639 },
  { label: 'Sq. Yard', multiplier: 9 }
];

export const FLAT_BHK_OPTIONS: string[] = [
  '1 RK',
  '1 BHK',
  '2 BHK',
  '3 BHK',
  '4 BHK',
  '4+ BHK'
];

export const FLAT_AMENITY_OPTIONS: string[] = [
  'Power Backup',
  '24x7 Security',
  'Gymnasium',
  'Swimming Pool',
  'Clubhouse',
  'Visitor Parking',
  'Water Storage',
  'Intercom',
  'Children Play Area',
  'Fire Safety'
];

export const ROAD_FACING_OPTIONS: string[] = [
  'North',
  'South',
  'East',
  'West',
  'North-East',
  'North-West',
  'South-East',
  'South-West'
];

export const OFFICE_FURNISHED_OPTIONS: string[] = [
  'Bare Shell',
  'Unfurnished',
  'Semi-Furnished',
  'Fully Furnished'
];

export const RESIDENTIAL_FURNISHED_OPTIONS: string[] = [
  'Unfurnished',
  'Semi-Furnished',
  'Fully Furnished'
];


export const PRIVATE_LAND_TYPE_OPTIONS: string[] = [
  'Vastu / Bastu',
  'Sali / Agricultural'
];

export const COMMERCIAL_LAND_TYPE_OPTIONS: string[] = [
  'Commercial / Non-Agricultural',
  'Industrial'
];

export const ROAD_WIDTH_UNIT_OPTIONS = [
  { label: 'ft', multiplierToFt: 1, min: 0, max: 100, step: 2 },
  { label: 'meter', multiplierToFt: 3.28084, min: 0, max: 30, step: 0.5 }
];

export const LAND_ROAD_WIDTH_FILTER_OPTIONS = [
  { value: 10, label: '10 ft & above' },
  { value: 12, label: '12 ft & above' },
  { value: 16, label: '16 ft & above' },
  { value: 20, label: '20 ft & above' },
  { value: 30, label: '30 ft & above' }
];

export const LAND_OWNERSHIP_OPTIONS: string[] = [
  'Freehold',
  'Leasehold (KMDA / HIDCO / Govt. / Other Authorities)',
  'Co-operative'
];

export const SHOP_SUITABLE_FOR_OPTIONS: string[] = [
  'Retail / Showroom',
  'Clinic / Pharmacy',
  'Cafe / Cloud Kitchen',
  'Bank / ATM',
  'Salon / Spa',
  'Office / Coaching'
];


// --- Search Slider Configs & UI Timing ---
export interface PurposeBudgetConfig {
  purpose: number;
  title: string;
  min: number;
  max: number;
  step: number;
  isMonthly: boolean;
}

export const PURPOSE_BUDGET_CONFIGS: Record<number, PurposeBudgetConfig> = {
  [AdvertisementPurpose.SALE]: {
    purpose: AdvertisementPurpose.SALE,
    title: 'Sale Budget Range',
    min: 500000,
    max: 50000000,
    step: 500000,
    isMonthly: false
  },
  [AdvertisementPurpose.RENT]: {
    purpose: AdvertisementPurpose.RENT,
    title: 'Monthly Rent Budget Range',
    min: 5000,
    max: 150000,
    step: 2500,
    isMonthly: true
  },
  [AdvertisementPurpose.LEASE]: {
    purpose: AdvertisementPurpose.LEASE,
    title: 'Lease Budget Range',
    min: 25000,
    max: 1000000,
    step: 25000,
    isMonthly: true
  }
};

export interface AreaUnitSliderConfig {
  multiplier: number;
  label: string;
  min: number;
  max: number;
  step: number;
}

export const AREA_SLIDER_LIMITS: Record<number, { min: number; max: number; step: number }> = {
  1: { min: 0, max: 10000, step: 100 },
  9: { min: 0, max: 1200, step: 25 },
  10.7639: { min: 0, max: 1000, step: 25 },
  720: { min: 0, max: 20, step: 0.5 },
  14400: { min: 0, max: 10, step: 0.5 },
  43560: { min: 0, max: 5, step: 0.25 }
};

export const PINCODE_LOOKUP_TIMEOUT_MS = 2500;
export const SHAKE_FEEDBACK_DURATION_MS = 450;
