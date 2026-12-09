import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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
    BUILDING_AREA_UNIT_OPTIONS,
    PURPOSE_BUDGET_CONFIGS,
    AREA_SLIDER_LIMITS,
    SHAKE_FEEDBACK_DURATION_MS,
    type PurposeBudgetConfig,
    type AreaUnitSliderConfig
} from '@/models/propertyOptions';
import {
    PropertySearch,
    LandSearch,
    parseNumberList,
    parseStringList,
    type PropertySearchScope
} from '@/models/propertySearch';
import {
    calculateSliderPercent,
    formatAreaRangeLabel,
    formatPurposePrice,
    formatBudgetRangeLabel
} from '@/utils/propertyFormatters';
import { resolveWestBengalPincodes } from '@/services/locationService';

export { parseNumberList, parseStringList };

export const createEmptySearchQuery = () => ({
    category: null as number | null,
    purposes: [] as number[],
    propertyTypes: [] as number[],
    budgets: {
        [AdvertisementPurpose.SALE]: { min: PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.SALE]!.min, max: PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.SALE]!.max },
        [AdvertisementPurpose.RENT]: { min: PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.RENT]!.min, max: PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.RENT]!.max },
        [AdvertisementPurpose.LEASE]: { min: PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.LEASE]!.min, max: PURPOSE_BUDGET_CONFIGS[AdvertisementPurpose.LEASE]!.max }
    } as Record<number, { min: number; max: number }>,
    locationText: '',
    advertiserName: '',
    advertiserTypes: [] as number[],
    verifiedOnly: false,
    areaUnit: 1,
    areaSliderMin: AREA_SLIDER_LIMITS[1]!.min,
    areaSliderMax: AREA_SLIDER_LIMITS[1]!.max,
    landSearch: new LandSearch(),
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

    const dynamicPropertyTypes = computed(() =>
        searchQuery.value.category === AdvertisementCategory.PRIVATE ? PRIVATE_SUBTYPE_OPTIONS :
            searchQuery.value.category === AdvertisementCategory.COMMERCIAL ? COMMERCIAL_SUBTYPE_OPTIONS : []
    );

    const hasLandSelected = computed<boolean>(() =>
        searchQuery.value.propertyTypes.includes(AdvertisementPropertyType.PRIVATE_LAND) ||
        searchQuery.value.propertyTypes.includes(AdvertisementPropertyType.COMMERCIAL_LAND)
    );

    const availableAreaUnits = computed(() => hasLandSelected.value ? LAND_AREA_UNIT_OPTIONS : BUILDING_AREA_UNIT_OPTIONS);

    const activeAreaSliderConfig = computed<AreaUnitSliderConfig>(() => {
        const unitObj = availableAreaUnits.value.find((u) => u.multiplier === searchQuery.value.areaUnit) || availableAreaUnits.value[0]!;
        return { multiplier: unitObj.multiplier, label: unitObj.label, ...(AREA_SLIDER_LIMITS[unitObj.multiplier] || AREA_SLIDER_LIMITS[1]!) };
    });

    const areaRangeLabel = computed(() => formatAreaRangeLabel(searchQuery.value.areaSliderMin, searchQuery.value.areaSliderMax, activeAreaSliderConfig.value));
    const areaMinPercent = computed(() => calculateSliderPercent(searchQuery.value.areaSliderMin, activeAreaSliderConfig.value.min, activeAreaSliderConfig.value.max));
    const areaMaxPercent = computed(() => calculateSliderPercent(searchQuery.value.areaSliderMax, activeAreaSliderConfig.value.min, activeAreaSliderConfig.value.max));

    const handleAreaUnitChange = () => {
        const cfg = activeAreaSliderConfig.value;
        searchQuery.value.areaSliderMin = cfg.min;
        searchQuery.value.areaSliderMax = cfg.max;
    };

    const handleAreaMinSliderInput = () => {
        const cfg = activeAreaSliderConfig.value;
        if (searchQuery.value.areaSliderMin > searchQuery.value.areaSliderMax - cfg.step) searchQuery.value.areaSliderMin = searchQuery.value.areaSliderMax - cfg.step;
    };

    const handleAreaMaxSliderInput = () => {
        const cfg = activeAreaSliderConfig.value;
        if (searchQuery.value.areaSliderMax < searchQuery.value.areaSliderMin + cfg.step) searchQuery.value.areaSliderMax = searchQuery.value.areaSliderMin + cfg.step;
    };

    const activeBudgetConfigs = computed<PurposeBudgetConfig[]>(() =>
        [...searchQuery.value.purposes].sort((a, b) => a - b).map((p) => PURPOSE_BUDGET_CONFIGS[p]).filter((cfg): cfg is PurposeBudgetConfig => Boolean(cfg))
    );

    const getBudgetRange = (cfg: PurposeBudgetConfig) =>
        (searchQuery.value.budgets[cfg.purpose] ??= { min: cfg.min, max: cfg.max });

    const resetAllBudgets = () => Object.values(PURPOSE_BUDGET_CONFIGS).forEach((cfg) => { searchQuery.value.budgets[cfg.purpose] = { min: cfg.min, max: cfg.max }; });
    const getRangeLabel = (cfg: PurposeBudgetConfig) => formatBudgetRangeLabel(searchQuery.value.budgets[cfg.purpose], cfg);
    const getMinPercent = (cfg: PurposeBudgetConfig) => { const c = searchQuery.value.budgets[cfg.purpose]; return c ? calculateSliderPercent(c.min, cfg.min, cfg.max) : 0; };
    const getMaxPercent = (cfg: PurposeBudgetConfig) => { const c = searchQuery.value.budgets[cfg.purpose]; return c ? calculateSliderPercent(c.max, cfg.min, cfg.max) : 100; };
    const handleMinSliderInput = (cfg: PurposeBudgetConfig) => { const c = searchQuery.value.budgets[cfg.purpose]; if (c && c.min > c.max - cfg.step) c.min = c.max - cfg.step; };
    const handleMaxSliderInput = (cfg: PurposeBudgetConfig) => { const c = searchQuery.value.budgets[cfg.purpose]; if (c && c.max < c.min + cfg.step) c.max = c.min + cfg.step; };

    const handleCategoryChange = () => {
        searchQuery.value.propertyTypes = [];
        searchQuery.value.areaUnit = 1;
        searchQuery.value.landSearch = new LandSearch();
        handleAreaUnitChange();
        resetAllBudgets();
        validationError.value = false;
        triggerShake.value = false;
    };

    const handlePurposeChange = () => { validationError.value = false; triggerShake.value = false; };

    const handleTypeChange = () => {
        if (!availableAreaUnits.value.some((u) => u.multiplier === searchQuery.value.areaUnit)) {
            searchQuery.value.areaUnit = 1;
            handleAreaUnitChange();
        }
        if (searchQuery.value.propertyTypes.length === 0) resetAllBudgets();
        else validationError.value = false;
        if (!hasLandSelected.value) searchQuery.value.landSearch = new LandSearch();
    };

    const syncFromRoute = () => {
        const q = route.query;
        const next = createEmptySearchQuery();
        if (q.category !== undefined && String(q.category).trim() !== '') next.category = Number(q.category);
        next.purposes = parseNumberList(q.purposes ?? q.purpose);
        next.propertyTypes = parseNumberList(q.types);
        next.locationText = String(q.q || parseStringList(q.pincodes)[0] || q.pincode || '').trim();
        next.landSearch = LandSearch.fromRouteQuery(q);

        if (q.purpose && next.purposes.length === 1) {
            const p = Number(q.purpose);
            const cfg = PURPOSE_BUDGET_CONFIGS[p];
            if (cfg) next.budgets[p] = { min: q.minBudget ? Number(q.minBudget) : cfg.min, max: q.maxBudget ? Number(q.maxBudget) : cfg.max };
        } else {
            ([AdvertisementPurpose.SALE, AdvertisementPurpose.RENT, AdvertisementPurpose.LEASE] as const).forEach((p) => {
                const cfg = PURPOSE_BUDGET_CONFIGS[p]!;
                const prefix = p === AdvertisementPurpose.SALE ? 'sale' : p === AdvertisementPurpose.RENT ? 'rent' : 'lease';
                next.budgets[p] = { min: q[`${prefix}Min`] ? Number(q[`${prefix}Min`]) : cfg.min, max: q[`${prefix}Max`] ? Number(q[`${prefix}Max`]) : cfg.max };
            });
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

    const buildApiParamsFromRoute = (pageSize: number): PropertySearch =>
        PropertySearch.fromRouteQuery(route.query, pageSize);

    const triggerErrorFeedback = (message: string) => {
        validationError.value = true;
        errorMessage.value = message;
        triggerShake.value = true;
        setTimeout(() => { triggerShake.value = false; }, SHAKE_FEEDBACK_DURATION_MS);
    };

    const executePropertySearch = async () => {
        if (isResolvingLocation.value) return;
        validationError.value = false;
        triggerShake.value = false;
        errorMessage.value = '';

        const d = searchQuery.value;
        if (d.category === null) return triggerErrorFeedback('Please select a property category (Private or Commercial) to proceed.');
        if (d.purposes.length === 0) return triggerErrorFeedback('Please select at least one transaction purpose (For Sale, For Rent, or For Lease).');
        if (d.propertyTypes.length === 0) return triggerErrorFeedback('Please select at least one property type to filter your search.');
        const sortedPurposes = [...d.purposes].sort((a, b) => a - b);
        const query: Record<string, string> = { scope, category: String(d.category), purposes: sortedPurposes.join(','), types: d.propertyTypes.join(',') };
        if (scope === 'premium') query.isPremium = String(AdvertisementPremiumStatus.PREMIUM);
        else if (scope === 'verified' || d.verifiedOnly) query.isVerified = String(AdvertisementVerificationStatus.VERIFIED);
        if (sortedPurposes.length === 1) {
            const p = sortedPurposes[0]!;
            const cfg = PURPOSE_BUDGET_CONFIGS[p];
            const range = d.budgets[p];
            if (cfg && range) {
                if (range.min > cfg.min) query.minBudget = String(range.min);
                if (range.max < cfg.max) query.maxBudget = String(range.max);
            }
        } else {
            sortedPurposes.forEach((p) => {
                const cfg = PURPOSE_BUDGET_CONFIGS[p];
                const range = d.budgets[p];
                if (!cfg || !range) return;
                const prefix = p === AdvertisementPurpose.SALE ? 'sale' : p === AdvertisementPurpose.RENT ? 'rent' : 'lease';
                if (range.min > cfg.min) query[`${prefix}Min`] = String(range.min);
                if (range.max < cfg.max) query[`${prefix}Max`] = String(range.max);

            });
        }
        if (d.advertiserName.trim()) query.advertiserName = d.advertiserName.trim();
        if (d.advertiserTypes.length > 0) query.advertiserTypes = d.advertiserTypes.join(',');
        const areaCfg = activeAreaSliderConfig.value;
        if (d.areaSliderMin > areaCfg.min) query.minArea = String(Math.round(d.areaSliderMin * areaCfg.multiplier));
        if (d.areaSliderMax < areaCfg.max) query.maxArea = String(Math.round(d.areaSliderMax * areaCfg.multiplier));
        if (hasLandSelected.value && d.landSearch) d.landSearch.toRouteQuery(query);
        if (d.propertyTypes.includes(AdvertisementPropertyType.FLAT)) {
            if (d.flatTypes.length) query.flatTypes = d.flatTypes.join(',');
            if (d.flatCommunity) query.flatCommunity = 'true';
            if (d.flatLift) query.flatLift = 'true';
        }
        if (d.propertyTypes.includes(AdvertisementPropertyType.HOUSE) && d.houseRoadFacings.length) query.houseRoadFacings = d.houseRoadFacings.join(',');
        if (d.propertyTypes.includes(AdvertisementPropertyType.OFFICE) && d.officeFurnishedTypes.length) query.officeFurnishedTypes = d.officeFurnishedTypes.join(',');
        const trimmedLocation = d.locationText.trim();
        if (trimmedLocation) {
            if (/^\d{6}$/.test(trimmedLocation)) {
                query.pincodes = trimmedLocation;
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
        searchQuery, validationError, triggerShake, errorMessage, isResolvingLocation,
        dynamicPropertyTypes, hasLandSelected, availableAreaUnits, activeAreaSliderConfig,
        areaRangeLabel, areaMinPercent, areaMaxPercent, handleAreaUnitChange,
        handleAreaMinSliderInput, handleAreaMaxSliderInput, activeBudgetConfigs, getBudgetRange,
        formatPurposePrice, getRangeLabel, getMinPercent, getMaxPercent, handleMinSliderInput,
        handleMaxSliderInput, handleCategoryChange, handlePurposeChange, handleTypeChange,
        syncFromRoute, buildApiParamsFromRoute, executePropertySearch, resetSearch
    };
}