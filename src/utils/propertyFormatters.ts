import { AdvertisementPropertyType, AdvertisementPurpose, getPropertyTypeLabel, getPurposeForDisplay } from '@/models/advertisementEnums';
import type { AdvertisementDetailDTO, AdvertisementImage } from '@/models/advertisement';
import type { PurposeBudgetConfig, AreaUnitSliderConfig } from '@/models/propertyOptions';

const formatLandAreaLabel = (sqFt?: number | null): string => {
  if (!sqFt || sqFt <= 0) return '';
  const decomposed = decomposeAreaFromSqFt(sqFt);
  if (!decomposed) return `${sqFt.toLocaleString('en-IN')} Sq. Ft.`;
  const unitLabelMap: Record<number, string> = {
    43560: 'Acre',
    14400: 'Bigha',
    720: 'Katha',
    1: 'Sq. Ft.'
  };
  const unitLabel = unitLabelMap[decomposed.unit] || 'Sq. Ft.';
  return `${decomposed.value.toLocaleString('en-IN')} ${unitLabel}`;
};

export const formatPropertyHeadline = (ad: AdvertisementDetailDTO): string => {
  const typeLabel = getPropertyTypeLabel(ad.propertyType);
  const purposeLabel = getPurposeForDisplay(ad.purpose);
  const type = Number(ad.propertyType);

  let prefix = '';

  if (type === AdvertisementPropertyType.FLAT && ad.flatDetail?.flatType) {
    prefix = ad.flatDetail.flatType.trim();
  } else if (type === AdvertisementPropertyType.HOUSE && ad.houseDetail) {
    const bhk = ad.houseDetail.bedrooms ? `${ad.houseDetail.bedrooms} BHK` : '';
    const structure = ad.houseDetail.houseStructure?.trim() || '';
    prefix = [bhk, structure].filter(Boolean).join(' ');
  } else if (
    (type === AdvertisementPropertyType.PRIVATE_LAND ||
      type === AdvertisementPropertyType.COMMERCIAL_LAND) &&
    ad.landDetail?.landArea
  ) {
    prefix = formatLandAreaLabel(ad.landDetail.landArea);
  } else if (type === AdvertisementPropertyType.OFFICE && ad.officeDetail?.area) {
    prefix = `${ad.officeDetail.area.toLocaleString('en-IN')} Sq. Ft.`;
  } else if (type === AdvertisementPropertyType.SHOP && ad.shopDetail?.area) {
    prefix = `${ad.shopDetail.area.toLocaleString('en-IN')} Sq. Ft.`;
  } else if (type === AdvertisementPropertyType.WAREHOUSE && ad.warehouseDetail?.area) {
    prefix = `${ad.warehouseDetail.area.toLocaleString('en-IN')} Sq. Ft.`;
  }

  return [prefix, typeLabel, purposeLabel].filter(Boolean).join(' ');
};

// --- Currency Formatters ---
export const formatCompactRupees = (val: number, lakhLabel: 'L' | 'Lakh' = 'Lakh'): string => {
  const amount = Number(val || 0);
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} ${lakhLabel}`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
};

export const formatIndianPrice = (price: number, purpose: AdvertisementPurpose): string => {
  const formatted = formatCompactRupees(price, 'Lakh');
  return Number(purpose) !== AdvertisementPurpose.SALE ? `${formatted} / mo` : formatted;
};

export const formatExactRupees = (price: number, emptyFallback = 'Price not set'): string => {
  const amount = Number(price || 0);
  if (amount <= 0) return emptyFallback;
  return `₹ ${amount.toLocaleString('en-IN')}`;
};

export const formatPurposePrice = (val: number, isMonthly: boolean): string => {
  if (!isMonthly) {
    if (val >= 10000000) {
      return `₹${(val / 10000000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} Cr`;
    }
    return `₹${Math.round(val / 100000)} L`;
  }
  if (val >= 100000) {
    return `₹${(val / 100000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} L/mo`;
  }
  return `₹${val.toLocaleString('en-IN')}/mo`;
};

// --- Area & Unit Conversion Helpers ---
export const toSqFt = (value: number | null | undefined, multiplier: number): number => {
  if (!value || value <= 0) return 0;
  return Math.round(value * multiplier);
};

export const formatSqFt = (sqFt: number): string => {
  if (!sqFt || sqFt <= 0) return '';
  return `${sqFt.toLocaleString('en-IN')} Sq. Ft.`;
};

export const decomposeAreaFromSqFt = (
  totalSqFt: number,
  unitMultipliers: number[] = [43560, 14400, 720, 1]
): { value: number; unit: number } | null => {
  if (!totalSqFt || totalSqFt <= 0) return null;
  const sorted = [...unitMultipliers].sort((a, b) => b - a);
  for (const mult of sorted) {
    if (mult > 1 && totalSqFt % mult === 0) {
      return { value: totalSqFt / mult, unit: mult };
    }
  }
  return { value: totalSqFt, unit: 1 };
};

export const getPrimaryAreaSqFt = (ad: AdvertisementDetailDTO): number | null => {
  const type = Number(ad.propertyType);
  if (type === AdvertisementPropertyType.FLAT && ad.flatDetail?.carpetArea) {
    return Number(ad.flatDetail.carpetArea);
  }
  if (type === AdvertisementPropertyType.HOUSE) {
    return Number(ad.houseDetail?.carpetArea || ad.houseDetail?.landArea || 0) || null;
  }
  if (
    (type === AdvertisementPropertyType.PRIVATE_LAND ||
      type === AdvertisementPropertyType.COMMERCIAL_LAND) &&
    ad.landDetail?.landArea
  ) {
    return Number(ad.landDetail.landArea);
  }
  if (type === AdvertisementPropertyType.OFFICE && ad.officeDetail?.area) {
    return Number(ad.officeDetail.area);
  }
  if (type === AdvertisementPropertyType.SHOP && ad.shopDetail?.area) {
    return Number(ad.shopDetail.area);
  }
  if (type === AdvertisementPropertyType.WAREHOUSE && ad.warehouseDetail?.area) {
    return Number(ad.warehouseDetail.area);
  }
  return null;
};

// --- Media & Date Formatters ---
export const buildImageSrc = (img?: AdvertisementImage | null): string => {
  if (!img) return '';
  const raw = img.base64Data || img.file || '';
  if (!raw) return '';
  if (raw.startsWith('data:')) return raw;
  return `data:${img.type || 'image/jpeg'};base64,${raw}`;
};

export const formatDateLabel = (rawDate?: string): string => {
  if (!rawDate) return '—';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

// --- Dual-Range Slider Math ---
export const calculateSliderPercent = (value: number, min: number, max: number): number =>
  ((value - min) / (max - min)) * 100;

export const formatAreaRangeLabel = (
  minVal: number,
  maxVal: number,
  cfg: AreaUnitSliderConfig
): string => {
  if (minVal <= cfg.min && maxVal >= cfg.max) return 'Any Area';
  const maxText = maxVal >= cfg.max ? `${cfg.max}+ ${cfg.label}` : `${maxVal} ${cfg.label}`;
  return `${minVal} – ${maxText}`;
};

export const formatBudgetRangeLabel = (
  range: { min: number; max: number } | undefined,
  cfg: PurposeBudgetConfig
): string => {
  if (!range || (range.min <= cfg.min && range.max >= cfg.max)) return 'Any Budget';
  const minText = formatPurposePrice(range.min, cfg.isMonthly);
  const maxText =
    range.max >= cfg.max
      ? `${formatPurposePrice(cfg.max, cfg.isMonthly)}+`
      : formatPurposePrice(range.max, cfg.isMonthly);
  return `${minText} – ${maxText}`;
};