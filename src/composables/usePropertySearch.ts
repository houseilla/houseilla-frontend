import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import {
    AdvertisementCategory,
    AdvertisementPropertyType,
    AdvertisementPurpose,
    AdvertisementPremiumStatus,
    AdvertisementVerificationStatus
} from '@/models/advertisementEnums';
import {
    PRIVATE_SUBTYPE_OPTIONS,
    COMMERCIAL_SUBTYPE_OPTIONS,
    LAND_AREA_UNIT_OPTIONS,
    BUILDING_AREA_UNIT_OPTIONS
} from '@/models/sellWizardEnums';
import type { PropertySearchFilters, PropertySearchScope } from '@/models/propertySearch';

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

const AREA_SLIDER_LIMITS: Record<number, { min: number; max: number; step: number }> = {
    1: { min: 0, max: 10000, step: 100 },      // Sq. Ft.
    9: { min: 0, max: 1200, step: 25 },        // Sq. Yard
    10.7639: { min: 0, max: 1000, step: 25 },  // Sq. Meter
    720: { min: 0, max: 20, step: 0.5 },       // Katha
    14400: { min: 0, max: 10, step: 0.5 },     // Bigha
    43560: { min: 0, max: 5, step: 0.25 }      // Acres
};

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

export const createEmptySearchQuery = () => ({
    category: null as number | null,
    purposes: [] as number[],
    propertyTypes: [] as number[],
    budgets: {
        [AdvertisementPurpose.SALE]: { min: 500000, max: 50000000 },
        [AdvertisementPurpose.RENT]: { min: 5000, max: 150000 },
        [AdvertisementPurpose.LEASE]: { min: 25000, max: 1000000 }
    } as Record<number, { min: number; max: number }>,
    locationText: '',
    advertiserName: '',
    advertiserTypes: [] as number[],
    verifiedOnly: false,
    areaUnit: 1,
    areaSliderMin: 0,
    areaSliderMax: 10000,
    landTypes: [] as string[],
    flatTypes: [] as string[],
    flatCommunity: false,
    flatLift: false,
    houseRoadFacings: [] as string[],
    officeFurnishedTypes: [] as string[]
});
export function usePropertySearch(scope: PropertySearchScope = 'all') {
    const route = useRoute();
    const router = useRouter();

    const validationError = ref(false);
    const triggerShake = ref(false);
    const errorMessage = ref('');
    const isResolvingLocation = ref(false);

    const searchQuery = ref(createEmptySearchQuery());

    const dynamicPropertyTypes = computed(() => {
        if (searchQuery.value.category === AdvertisementCategory.PRIVATE) return PRIVATE_SUBTYPE_OPTIONS;
        if (searchQuery.value.category === AdvertisementCategory.COMMERCIAL) return COMMERCIAL_SUBTYPE_OPTIONS;
        return [];
    });

    const hasLandSelected = computed<boolean>(
        () =>
            searchQuery.value.propertyTypes.includes(AdvertisementPropertyType.PRIVATE_LAND) ||
            searchQuery.value.propertyTypes.includes(AdvertisementPropertyType.COMMERCIAL_LAND)
    );

    const availableAreaUnits = computed(() =>
        hasLandSelected.value ? LAND_AREA_UNIT_OPTIONS : BUILDING_AREA_UNIT_OPTIONS
    );

    const activeAreaSliderConfig = computed<AreaUnitSliderConfig>(() => {
        const unitObj =
            availableAreaUnits.value.find((u) => u.multiplier === searchQuery.value.areaUnit) ||
            availableAreaUnits.value[0]!;
        const limits = AREA_SLIDER_LIMITS[unitObj.multiplier] || { min: 0, max: 10000, step: 100 };
        return {
            multiplier: unitObj.multiplier,
            label: unitObj.label,
            ...limits
        };
    });

    const areaRangeLabel = computed<string>(() => {
        const cfg = activeAreaSliderConfig.value;
        const { areaSliderMin, areaSliderMax } = searchQuery.value;
        if (areaSliderMin <= cfg.min && areaSliderMax >= cfg.max) return 'Any Area';
        const maxText = areaSliderMax >= cfg.max ? `${cfg.max}+ ${cfg.label}` : `${areaSliderMax} ${cfg.label}`;
        return `${areaSliderMin} – ${maxText}`;
    });

    const areaMinPercent = computed<number>(() => {
        const cfg = activeAreaSliderConfig.value;
        return ((searchQuery.value.areaSliderMin - cfg.min) / (cfg.max - cfg.min)) * 100;
    });

    const areaMaxPercent = computed<number>(() => {
        const cfg = activeAreaSliderConfig.value;
        return ((searchQuery.value.areaSliderMax - cfg.min) / (cfg.max - cfg.min)) * 100;
    });

    const handleAreaUnitChange = () => {
        const cfg = activeAreaSliderConfig.value;
        searchQuery.value.areaSliderMin = cfg.min;
        searchQuery.value.areaSliderMax = cfg.max;
    };

    const handleAreaMinSliderInput = () => {
        const cfg = activeAreaSliderConfig.value;
        if (searchQuery.value.areaSliderMin > searchQuery.value.areaSliderMax - cfg.step) {
            searchQuery.value.areaSliderMin = searchQuery.value.areaSliderMax - cfg.step;
        }
    };

    const handleAreaMaxSliderInput = () => {
        const cfg = activeAreaSliderConfig.value;
        if (searchQuery.value.areaSliderMax < searchQuery.value.areaSliderMin + cfg.step) {
            searchQuery.value.areaSliderMax = searchQuery.value.areaSliderMin + cfg.step;
        }
    };

    const activeBudgetConfigs = computed<PurposeBudgetConfig[]>(() => {
        const sorted = [...searchQuery.value.purposes].sort((a, b) => a - b);
        return sorted
            .map((p) => PURPOSE_BUDGET_CONFIGS[p])
            .filter((cfg): cfg is PurposeBudgetConfig => Boolean(cfg));
    });

    const getBudgetRange = (cfg: PurposeBudgetConfig): { min: number; max: number } => {
        if (!searchQuery.value.budgets[cfg.purpose]) {
            searchQuery.value.budgets[cfg.purpose] = { min: cfg.min, max: cfg.max };
        }
        return searchQuery.value.budgets[cfg.purpose]!;
    };

    const resetAllBudgets = () => {
        Object.values(PURPOSE_BUDGET_CONFIGS).forEach((cfg) => {
            searchQuery.value.budgets[cfg.purpose] = { min: cfg.min, max: cfg.max };
        });
    };

    const formatPurposePrice = (val: number, isMonthly: boolean): string => {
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

    const getRangeLabel = (cfg: PurposeBudgetConfig): string => {
        const current = searchQuery.value.budgets[cfg.purpose];
        if (!current) return 'Any Budget';
        if (current.min <= cfg.min && current.max >= cfg.max) return 'Any Budget';
        const minText = formatPurposePrice(current.min, cfg.isMonthly);
        const maxText = current.max >= cfg.max
            ? `${formatPurposePrice(cfg.max, cfg.isMonthly)}+`
            : formatPurposePrice(current.max, cfg.isMonthly);
        return `${minText} – ${maxText}`;
    };

    const getMinPercent = (cfg: PurposeBudgetConfig): number => {
        const current = searchQuery.value.budgets[cfg.purpose];
        return current ? ((current.min - cfg.min) / (cfg.max - cfg.min)) * 100 : 0;
    };

    const getMaxPercent = (cfg: PurposeBudgetConfig): number => {
        const current = searchQuery.value.budgets[cfg.purpose];
        return current ? ((current.max - cfg.min) / (cfg.max - cfg.min)) * 100 : 100;
    };

    const handleMinSliderInput = (cfg: PurposeBudgetConfig) => {
        const current = searchQuery.value.budgets[cfg.purpose];
        if (current && current.min > current.max - cfg.step) current.min = current.max - cfg.step;
    };

    const handleMaxSliderInput = (cfg: PurposeBudgetConfig) => {
        const current = searchQuery.value.budgets[cfg.purpose];
        if (current && current.max < current.min + cfg.step) current.max = current.min + cfg.step;
    };
    const handleCategoryChange = () => {
        searchQuery.value.propertyTypes = [];
        searchQuery.value.areaUnit = 1;
        searchQuery.value.landTypes = [];

        handleAreaUnitChange();
        resetAllBudgets();
        validationError.value = false;
        triggerShake.value = false;
    };

    const handlePurposeChange = () => {
        validationError.value = false;
        triggerShake.value = false;
    };

    const handleTypeChange = () => {
        const validUnits = availableAreaUnits.value.map((u) => u.multiplier);
        if (!validUnits.includes(searchQuery.value.areaUnit)) {
            searchQuery.value.areaUnit = 1;
            handleAreaUnitChange();
        }
        if (searchQuery.value.propertyTypes.length === 0) resetAllBudgets();
        else validationError.value = false;
        if (!hasLandSelected.value) {
            searchQuery.value.landTypes = [];
        }

    };

    const syncFromRoute = () => {
        const q = route.query;
        const next = createEmptySearchQuery();

        if (q.category !== undefined && String(q.category).trim() !== '') {
            next.category = Number(q.category);
        }
        next.purposes = parseNumberList(q.purposes ?? q.purpose);
        next.propertyTypes = parseNumberList(q.types);
        next.locationText = String(q.pincode || q.q || '').trim();
        next.landTypes = parseStringList(q.landTypes);


        if (q.purpose && next.purposes.length === 1) {
            const p = Number(q.purpose);
            const cfg = PURPOSE_BUDGET_CONFIGS[p];
            if (cfg) {
                next.budgets[p] = {
                    min: q.minBudget ? Number(q.minBudget) : cfg.min,
                    max: q.maxBudget ? Number(q.maxBudget) : cfg.max
                };
            }
        } else {
            const sCfg = PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.SALE]!;
            next.budgets[AdvertisementPurpose.SALE] = {
                min: q.saleMin ? Number(q.saleMin) : sCfg.min,
                max: q.saleMax ? Number(q.saleMax) : sCfg.max
            };
            const rCfg = PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.RENT]!;
            next.budgets[AdvertisementPurpose.RENT] = {
                min: q.rentMin ? Number(q.rentMin) : rCfg.min,
                max: q.rentMax ? Number(q.rentMax) : rCfg.max
            };
            const lCfg = PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.LEASE]!;
            next.budgets[AdvertisementPurpose.LEASE] = {
                min: q.leaseMin ? Number(q.leaseMin) : lCfg.min,
                max: q.leaseMax ? Number(q.leaseMax) : lCfg.max
            };
        }

        next.advertiserName = String(q.advertiserName || '').trim();
        next.advertiserTypes = parseNumberList(q.advertiserTypes);
        next.verifiedOnly = String(q.isVerified || '') === String(AdvertisementVerificationStatus.VERIFIED);

        const defaultSqFt = AREA_SLIDER_LIMITS[1]!;
        next.areaUnit = 1;
        next.areaSliderMin = q.minArea ? Math.min(Number(q.minArea), defaultSqFt.max) : defaultSqFt.min;
        next.areaSliderMax = q.maxArea ? Math.min(Number(q.maxArea), defaultSqFt.max) : defaultSqFt.max;

        next.flatTypes = parseStringList(q.flatTypes);
        next.flatCommunity = String(q.flatCommunity || '') === 'true';
        next.flatLift = String(q.flatLift || '') === 'true';
        next.houseRoadFacings = parseStringList(q.houseRoadFacings);
        next.officeFurnishedTypes = parseStringList(q.officeFurnishedTypes);

        searchQuery.value = next;
    };

    const buildApiParamsFromRoute = (pageSize: number): PropertySearchFilters => {
        const q = route.query;
        const params: PropertySearchFilters = {
            page: q.page ? Math.max(0, Number(q.page) || 0) : 0,
            size: pageSize
        };

        if (q.purpose) params.purpose = Number(q.purpose);
        if (q.purposes) params.purposes = parseNumberList(q.purposes);
        if (q.types) params.types = parseNumberList(q.types);
        if (q.minBudget) params.minBudget = Number(q.minBudget);
        if (q.maxBudget) params.maxBudget = Number(q.maxBudget);
        if (q.saleMin) params.saleMin = Number(q.saleMin);
        if (q.saleMax) params.saleMax = Number(q.saleMax);
        if (q.rentMin) params.rentMin = Number(q.rentMin);
        if (q.rentMax) params.rentMax = Number(q.rentMax);
        if (q.leaseMin) params.leaseMin = Number(q.leaseMin);
        if (q.leaseMax) params.leaseMax = Number(q.leaseMax);
        if (q.pincode) params.pincode = String(q.pincode);
        if (q.pincodes) params.pincodes = parseStringList(q.pincodes);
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
        if (q.landTypes) params.landTypes = parseStringList(q.landTypes);

        if (q.flatTypes) params.flatTypes = parseStringList(q.flatTypes);
        if (q.flatCommunity === 'true') params.flatCommunity = true;
        if (q.flatLift === 'true') params.flatLift = true;
        if (q.houseRoadFacings) params.houseRoadFacings = parseStringList(q.houseRoadFacings);
        if (q.officeFurnishedTypes) params.officeFurnishedTypes = parseStringList(q.officeFurnishedTypes);

        return params;
    };
    const triggerErrorFeedback = (message: string) => {
        validationError.value = true;
        errorMessage.value = message;
        triggerShake.value = true;
        setTimeout(() => { triggerShake.value = false; }, 450);
    };

    const resolveWestBengalPincodes = async (areaQuery: string): Promise<string[]> => {
        try {
            const response = await axios.get(
                `https://postalpincode.in{encodeURIComponent(areaQuery)}`,
                { timeout: 2000 }
            );
            const entry = Array.isArray(response.data) ? response.data[0] : null;
            if (entry?.Status === 'Success' && Array.isArray(entry.PostOffice)) {
                const wbPincodes = entry.PostOffice
                    .filter((po: any) => po.State?.toLowerCase() === 'west bengal' && po.Pincode)
                    .map((po: any) => String(po.Pincode).trim());
                return Array.from(new Set(wbPincodes));
            }
        } catch {
            // Silently fall back to DB text search
        }
        return [];
    };

    const executePropertySearch = async () => {
        if (isResolvingLocation.value) return;
        validationError.value = false;
        triggerShake.value = false;
        errorMessage.value = '';

        const d = searchQuery.value;
        if (d.category === null) {
            triggerErrorFeedback('Please select a property category (Private or Commercial) to proceed.');
            return;
        }
        if (d.purposes.length === 0) {
            triggerErrorFeedback('Please select at least one transaction purpose (For Sale, For Rent, or For Lease).');
            return;
        }
        if (d.propertyTypes.length === 0) {
            triggerErrorFeedback('Please select at least one property type to filter your search.');
            return;
        }

        const sortedPurposes = [...d.purposes].sort((a, b) => a - b);
        const query: Record<string, string> = {
            scope,
            category: String(d.category),
            purposes: sortedPurposes.join(','),
            types: d.propertyTypes.join(',')
        };

        if (scope === 'premium') query.isPremium = String(AdvertisementPremiumStatus.PREMIUM);
        else if (scope === 'verified' || d.verifiedOnly) query.isVerified = String(AdvertisementVerificationStatus.VERIFIED);

        if (sortedPurposes.length === 1) {
            const p = sortedPurposes.at(0);
            if (p !== undefined) {
                query.purpose = String(p);
                const cfg = PURPOSE_BUDGET_CONFIGS[p];
                const range = d.budgets[p];
                if (cfg && range) {
                    if (range.min > cfg.min) query.minBudget = String(range.min);
                    if (range.max < cfg.max) query.maxBudget = String(range.max);
                }
            }
        } else {
            sortedPurposes.forEach((p) => {
                const cfg = PURPOSE_BUDGET_CONFIGS[p];
                const range = d.budgets[p];
                if (!cfg || !range) return;
                const prefix = p === AdvertisementPurpose.SALE ? 'sale' : p === AdvertisementPurpose.RENT ? 'rent' : 'lease';
                if (range.min > cfg.min) query[prefix + 'Min'] = String(range.min);
                if (range.max < cfg.max) query[prefix + 'Max'] = String(range.max);
            });
        }

        if (d.advertiserName.trim()) query.advertiserName = d.advertiserName.trim();
        if (d.advertiserTypes.length > 0) query.advertiserTypes = d.advertiserTypes.join(',');

        const areaCfg = activeAreaSliderConfig.value;
        if (d.areaSliderMin > areaCfg.min) {
            query.minArea = String(Math.round(d.areaSliderMin * areaCfg.multiplier));
        }
        if (d.areaSliderMax < areaCfg.max) {
            query.maxArea = String(Math.round(d.areaSliderMax * areaCfg.multiplier));
        }
        if (hasLandSelected.value && d.landTypes.length) {
            query.landTypes = d.landTypes.join(',');
        }


        if (d.propertyTypes.includes(AdvertisementPropertyType.FLAT)) {
            if (d.flatTypes.length) query.flatTypes = d.flatTypes.join(',');
            if (d.flatCommunity) query.flatCommunity = 'true';
            if (d.flatLift) query.flatLift = 'true';
        }
        if (d.propertyTypes.includes(AdvertisementPropertyType.HOUSE)) {
            if (d.houseRoadFacings.length) query.houseRoadFacings = d.houseRoadFacings.join(',');
        }
        if (d.propertyTypes.includes(AdvertisementPropertyType.OFFICE)) {
            if (d.officeFurnishedTypes.length) query.officeFurnishedTypes = d.officeFurnishedTypes.join(',');
        }

        const trimmedLocation = d.locationText.trim();
        if (trimmedLocation) {
            if (/^\d{6}$/.test(trimmedLocation)) {
                query.pincode = trimmedLocation;
            } else {
                query.q = trimmedLocation;
                isResolvingLocation.value = true;
                try {
                    const matchedPincodes = await resolveWestBengalPincodes(trimmedLocation);
                    if (matchedPincodes.length > 0) query.pincodes = matchedPincodes.join(',');
                } finally {
                    isResolvingLocation.value = false;
                }
            }
        }
        router.push({ path: '/listings', query });
    };

    const resetSearch = () => {
        searchQuery.value = createEmptySearchQuery();
        validationError.value = false;
        errorMessage.value = '';
    };

    return {
        searchQuery,
        validationError,
        triggerShake,
        errorMessage,
        isResolvingLocation,
        dynamicPropertyTypes,
        hasLandSelected,
        availableAreaUnits,
        activeAreaSliderConfig,
        areaRangeLabel,
        areaMinPercent,
        areaMaxPercent,
        handleAreaUnitChange,
        handleAreaMinSliderInput,
        handleAreaMaxSliderInput,
        activeBudgetConfigs,
        getBudgetRange,
        formatPurposePrice,
        getRangeLabel,
        getMinPercent,
        getMaxPercent,
        handleMinSliderInput,
        handleMaxSliderInput,
        handleCategoryChange,
        handlePurposeChange,
        handleTypeChange,
        syncFromRoute,
        buildApiParamsFromRoute,
        executePropertySearch,
        resetSearch
    };
}
