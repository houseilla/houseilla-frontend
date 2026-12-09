import {
  AdvertisementPremiumStatus,
  AdvertisementVerificationStatus
} from './advertisementEnums';

export type PropertySearchScope = 'all' | 'premium' | 'verified';

export const parseNumberList = (raw: unknown): number[] => {
  const str = String(raw ?? '').trim();
  if (!str) return [];
  return str.split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n));
};

export const parseStringList = (raw: unknown): string[] => {
  const str = String(raw ?? '').trim();
  if (!str) return [];
  return str.split(',').map((s) => s.trim()).filter(Boolean);
};

export class LandSearch {
  roadFacings: string[] = [];
  landTypes: string[] = [];
  minRoadWidth?: number;
  boundaryWall?: boolean;
  cornerPlot?: boolean;

  constructor(init?: Partial<LandSearch>) {
    if (init) {
      this.roadFacings = init.roadFacings ?? [];
      this.landTypes = init.landTypes ?? [];
      this.minRoadWidth = init.minRoadWidth;
      this.boundaryWall = init.boundaryWall;
      this.cornerPlot = init.cornerPlot;
    }
  }

  hasActiveFilters(): boolean {
    return (
      this.roadFacings.length > 0 ||
      this.landTypes.length > 0 ||
      this.minRoadWidth != null ||
      this.boundaryWall === true ||
      this.cornerPlot === true
    );
  }

  toRouteQuery(target: Record<string, string>): void {
    if (this.landTypes.length) target.landTypes = this.landTypes.join(',');
    if (this.roadFacings.length) target.landRoadFacings = this.roadFacings.join(',');
    if (this.minRoadWidth != null) target.minLandRoadWidth = String(this.minRoadWidth);
    if (this.boundaryWall) target.landBoundaryWall = 'true';
    if (this.cornerPlot) target.landCornerPlot = 'true';
  }

  static fromRouteQuery(q: Record<string, any>): LandSearch {
    return new LandSearch({
      landTypes: parseStringList(q.landTypes),
      roadFacings: parseStringList(q.landRoadFacings),
      minRoadWidth: q.minLandRoadWidth ? Number(q.minLandRoadWidth) : undefined,
      boundaryWall: String(q.landBoundaryWall || '') === 'true' ? true : undefined,
      cornerPlot: String(q.landCornerPlot || '') === 'true' ? true : undefined
    });
  }
}

export class PropertySearch {
  purposes?: number[];
  types?: number[];
  minBudget?: number;
  maxBudget?: number;
  saleMin?: number;
  saleMax?: number;
  rentMin?: number;
  rentMax?: number;
  leaseMin?: number;
  leaseMax?: number;
  pincodes?: string[];
  q?: string;
  isPremium?: number;
  isVerified?: number;

  // Common refinements
  advertiserName?: string;
  advertiserTypes?: number[];
  minArea?: number;
  maxArea?: number;

  // Polymorphic property-type search object
  landSearch?: LandSearch;

  page?: number;
  size?: number;

  constructor(init?: Partial<PropertySearch>) {
    Object.assign(this, init);
    if (init?.landSearch && !(init.landSearch instanceof LandSearch)) {
      this.landSearch = new LandSearch(init.landSearch);
    }
  }

  static fromRouteQuery(q: Record<string, any>, pageSize: number): PropertySearch {
    const params = new PropertySearch({
      page: q.page ? Math.max(0, Number(q.page) || 0) : 0,
      size: pageSize
    });

    const parsedPurposes = parseNumberList(q.purposes ?? q.purpose);
    if (parsedPurposes.length) params.purposes = parsedPurposes;

    if (q.types) params.types = parseNumberList(q.types);
    if (q.minBudget) params.minBudget = Number(q.minBudget);
    if (q.maxBudget) params.maxBudget = Number(q.maxBudget);
    if (q.saleMin) params.saleMin = Number(q.saleMin);
    if (q.saleMax) params.saleMax = Number(q.saleMax);
    if (q.rentMin) params.rentMin = Number(q.rentMin);
    if (q.rentMax) params.rentMax = Number(q.rentMax);
    if (q.leaseMin) params.leaseMin = Number(q.leaseMin);
    if (q.leaseMax) params.leaseMax = Number(q.leaseMax);

    const parsedPincodes = q.pincodes
      ? parseStringList(q.pincodes)
      : q.pincode
        ? [String(q.pincode).trim()]
        : [];
    if (parsedPincodes.length) params.pincodes = parsedPincodes;

    if (q.q) params.q = String(q.q);
    if (String(q.isPremium || '') === String(AdvertisementPremiumStatus.PREMIUM)) {
      params.isPremium = AdvertisementPremiumStatus.PREMIUM;
    }
    if (String(q.isVerified || '') === String(AdvertisementVerificationStatus.VERIFIED)) {
      params.isVerified = AdvertisementVerificationStatus.VERIFIED;
    }

    if (q.advertiserName) params.advertiserName = String(q.advertiserName);
    if (q.advertiserTypes) params.advertiserTypes = parseNumberList(q.advertiserTypes);
    if (q.minArea) params.minArea = Number(q.minArea);
    if (q.maxArea) params.maxArea = Number(q.maxArea);

    const landSearch = LandSearch.fromRouteQuery(q);
    if (landSearch.hasActiveFilters()) {
      params.landSearch = landSearch;
    }

    return params;
  }
}

export type PropertySearchFilters = PropertySearch;