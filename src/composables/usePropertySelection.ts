import { ref, computed } from 'vue';
import type { AdvertisementDetailDTO } from '../models/advertisement';

const STORAGE_KEY = 'houseilla_selected_properties_v1';
export const MAX_COMPARE_ITEMS = 4;

const loadInitialSelection = (): Record<number, AdvertisementDetailDTO> => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as AdvertisementDetailDTO[];
        if (!Array.isArray(parsed)) return {};
        return parsed.reduce<Record<number, AdvertisementDetailDTO>>((acc, item) => {
            if (item && typeof item.id === 'number') {
                acc[item.id] = item;
            }
            return acc;
        }, {});
    } catch {
        return {};
    }
};

// Shared reactive selection state (persisted to localStorage without heavy Base64 coverImage)
const selectedMap = ref<Record<number, AdvertisementDetailDTO>>(loadInitialSelection());

// In-memory cache of loaded listings for instant Listings -> Details navigation (never written to localStorage)
const viewedListingsMap = new Map<number, AdvertisementDetailDTO>();

const stripHeavyMedia = (item: AdvertisementDetailDTO): AdvertisementDetailDTO => {
    const { coverImage, ...lightweight } = item;
    return lightweight;
};

const persistSelection = () => {
    try {
        const sanitized = Object.values(selectedMap.value).map(stripHeavyMedia);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
        // Ignore storage quota errors
    }
};

export function usePropertySelection() {
    const selectedListings = computed<AdvertisementDetailDTO[]>(() => Object.values(selectedMap.value));
    const selectedIds = computed<number[]>(() => selectedListings.value.map((item) => item.id));
    const selectedCount = computed<number>(() => selectedListings.value.length);

    const isSelected = (id: number): boolean => Boolean(selectedMap.value[id]);

    const cacheLoadedListings = (items: AdvertisementDetailDTO[]) => {
        for (const item of items) {
            if (item && typeof item.id === 'number') {
                viewedListingsMap.set(item.id, item);
            }
        }
    };

    const getCachedListingById = (id: number): AdvertisementDetailDTO | undefined => {
        return viewedListingsMap.get(id) ?? selectedMap.value[id];
    };

    const toggleSelectListing = (item: AdvertisementDetailDTO) => {
        viewedListingsMap.set(item.id, item);
        if (selectedMap.value[item.id]) {
            const next = { ...selectedMap.value };
            delete next[item.id];
            selectedMap.value = next;
        } else {
            selectedMap.value = {
                ...selectedMap.value,
                [item.id]: stripHeavyMedia(item)
            };
        }
        persistSelection();
    };

    const selectSingleListing = (item: AdvertisementDetailDTO) => {
        viewedListingsMap.set(item.id, item);
        if (!selectedMap.value[item.id]) {
            selectedMap.value = {
                ...selectedMap.value,
                [item.id]: stripHeavyMedia(item)
            };
            persistSelection();
        }
    };

    const clearSelectedListings = () => {
        selectedMap.value = {};
        persistSelection();
    };

    return {
        selectedListings,
        selectedIds,
        selectedCount,
        isSelected,
        cacheLoadedListings,
        getCachedListingById,
        toggleSelectListing,
        selectSingleListing,
        clearSelectedListings
    };
}
