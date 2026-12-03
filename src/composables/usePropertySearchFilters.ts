import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import {
  AdvertisementCategory,
  AdvertisementPurpose,
  AdvertisementPremiumStatus,
  AdvertisementVerificationStatus
} from '@/models/advertisementEnums';
import {
  PRIVATE_SUBTYPE_OPTIONS,
  COMMERCIAL_SUBTYPE_OPTIONS
} from '@/models/sellWizardEnums';
import type { PropertySearchScope } from '@/models/propertySearch';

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

export function usePropertySearchFilters(scope: PropertySearchScope = 'all') {
  const router = useRouter();

  const validationError = ref(false);
  const triggerShake = ref(false);
  const errorMessage = ref('');
  const isResolvingLocation = ref(false);

  const searchQuery = ref({
    category: null as number | null,
    purposes: [] as number[],
    propertyTypes: [] as number[],
    budgets: {
      [AdvertisementPurpose.SALE]: { min: 500000, max: 50000000 },
      [AdvertisementPurpose.RENT]: { min: 5000, max: 150000 },
      [AdvertisementPurpose.LEASE]: { min: 25000, max: 1000000 }
    } as Record<number, { min: number; max: number }>,
    locationText: ''
  });

  const dynamicPropertyTypes = computed(() => {
    if (searchQuery.value.category === AdvertisementCategory.PRIVATE) {
      return PRIVATE_SUBTYPE_OPTIONS;
    }
    if (searchQuery.value.category === AdvertisementCategory.COMMERCIAL) {
      return COMMERCIAL_SUBTYPE_OPTIONS;
    }
    return [];
  });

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
    const isMinAtStart = current.min <= cfg.min;
    const isMaxAtEnd = current.max >= cfg.max;
    if (isMinAtStart && isMaxAtEnd) return 'Any Budget';

    const minText = formatPurposePrice(current.min, cfg.isMonthly);
    const maxText = isMaxAtEnd
      ? `${formatPurposePrice(cfg.max, cfg.isMonthly)}+`
      : formatPurposePrice(current.max, cfg.isMonthly);
    return `${minText} – ${maxText}`;
  };

  const getMinPercent = (cfg: PurposeBudgetConfig): number => {
    const current = searchQuery.value.budgets[cfg.purpose];
    if (!current) return 0;
    return ((current.min - cfg.min) / (cfg.max - cfg.min)) * 100;
  };

  const getMaxPercent = (cfg: PurposeBudgetConfig): number => {
    const current = searchQuery.value.budgets[cfg.purpose];
    if (!current) return 100;
    return ((current.max - cfg.min) / (cfg.max - cfg.min)) * 100;
  };

  const handleMinSliderInput = (cfg: PurposeBudgetConfig) => {
    const current = searchQuery.value.budgets[cfg.purpose];
    if (!current) return;
    if (current.min > current.max - cfg.step) {
      current.min = current.max - cfg.step;
    }
  };

  const handleMaxSliderInput = (cfg: PurposeBudgetConfig) => {
    const current = searchQuery.value.budgets[cfg.purpose];
    if (!current) return;
    if (current.max < current.min + cfg.step) {
      current.max = current.min + cfg.step;
    }
  };

  const handleCategoryChange = () => {
    searchQuery.value.propertyTypes = [];
    resetAllBudgets();
    validationError.value = false;
    triggerShake.value = false;
  };

  const handlePurposeChange = () => {
    validationError.value = false;
    triggerShake.value = false;
  };

  const handleTypeChange = () => {
    if (searchQuery.value.propertyTypes.length === 0) {
      resetAllBudgets();
    } else {
      validationError.value = false;
    }
  };

  const triggerErrorFeedback = (message: string) => {
    validationError.value = true;
    errorMessage.value = message;
    triggerShake.value = true;
    setTimeout(() => {
      triggerShake.value = false;
    }, 450);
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

    if (searchQuery.value.category === null) {
      triggerErrorFeedback('Please select a property category (Private or Commercial) to proceed.');
      return;
    }

    if (searchQuery.value.purposes.length === 0) {
      triggerErrorFeedback('Please select at least one transaction purpose (For Sale, For Rent, or For Lease).');
      return;
    }

    if (searchQuery.value.propertyTypes.length === 0) {
      triggerErrorFeedback('Please select at least one property type to filter your search.');
      return;
    }

    const sortedPurposes = [...searchQuery.value.purposes].sort((a, b) => a - b);
    const query: Record<string, string> = {
      category: String(searchQuery.value.category),
      purposes: sortedPurposes.join(','),
      types: searchQuery.value.propertyTypes.join(',')
    };

    if (scope === 'premium') {
      query.isPremium = String(AdvertisementPremiumStatus.PREMIUM);
    } else if (scope === 'verified') {
      query.isVerified = String(AdvertisementVerificationStatus.VERIFIED);
    }

    if (sortedPurposes.length === 1) {
      const p = sortedPurposes.at(0);
      if (p !== undefined) {
        query.purpose = String(p);
        const cfg = PURPOSE_BUDGET_CONFIGS[p];
        const range = searchQuery.value.budgets[p];
        if (cfg && range) {
          if (range.min > cfg.min) query.minBudget = String(range.min);
          if (range.max < cfg.max) query.maxBudget = String(range.max);
        }
      }
    } else {
      sortedPurposes.forEach((p) => {
        const cfg = PURPOSE_BUDGET_CONFIGS[p];
        const range = searchQuery.value.budgets[p];
        if (!cfg || !range) return;
        const keyPrefix =
          p === AdvertisementPurpose.SALE
            ? 'sale'
            : p === AdvertisementPurpose.RENT
              ? 'rent'
              : 'lease';
        if (range.min > cfg.min) query[`${keyPrefix}Min`] = String(range.min);
        if (range.max < cfg.max) query[`${keyPrefix}Max`] = String(range.max);
      });
    }

    const trimmedLocation = searchQuery.value.locationText.trim();
    if (trimmedLocation) {
      if (/^\d{6}$/.test(trimmedLocation)) {
        query.pincode = trimmedLocation;
      } else {
        query.q = trimmedLocation;
        isResolvingLocation.value = true;
        try {
          const matchedPincodes = await resolveWestBengalPincodes(trimmedLocation);
          if (matchedPincodes.length > 0) {
            query.pincodes = matchedPincodes.join(',');
          }
        } finally {
          isResolvingLocation.value = false;
        }
      }
    }

    router.push({
      path: '/listings',
      query
    });
  };

  return {
    searchQuery,
    validationError,
    triggerShake,
    errorMessage,
    isResolvingLocation,
    dynamicPropertyTypes,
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
    executePropertySearch
  };
}
