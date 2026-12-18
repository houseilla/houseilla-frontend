import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { wishlistService } from '../services/wishlistService';
import { SessionKey } from '../models/propertyOptions';
import type { AdvertisementDetailDTO } from '../models/advertisement';

const wishlistedIds = ref<number[]>([]);
const isLoaded = ref(false);
const isSyncing = ref(false);

export function useWishlist() {
  const router = useRouter();

  const isAuthenticated = (): boolean => {
    const token = sessionStorage.getItem(SessionKey.AUTH_TOKEN);
    return Boolean(token && token.trim().length > 0);
  };

  const wishlistCount = computed<number>(() => wishlistedIds.value.length);

  const isWishlisted = (advertisementId?: number | null): boolean => {
    if (!advertisementId) return false;
    return wishlistedIds.value.includes(Number(advertisementId));
  };

  const loadWishlistIds = async (force = false) => {
    if (!isAuthenticated()) {
      wishlistedIds.value = [];
      isLoaded.value = false;
      return;
    }
    if (isLoaded.value && !force) return;

    try {
      wishlistedIds.value = await wishlistService.getMyWishlistIds();
      isLoaded.value = true;
    } catch (err: any) {
      if (err?.response?.status === 401) {
        sessionStorage.removeItem(SessionKey.AUTH_TOKEN);
        wishlistedIds.value = [];
        isLoaded.value = false;
      }
    }
  };

  const promptLoginForWishlist = (pendingAdId?: number) => {
    router.push({
      path: '/wishlist',
      query: pendingAdId ? { pendingSaveId: String(pendingAdId) } : {}
    });
  };

  const toggleWishlist = async (
    property: AdvertisementDetailDTO | { id: number }
  ): Promise<boolean | null> => {
    const adId = Number(property?.id);
    if (!adId) return null;

    if (!isAuthenticated()) {
      promptLoginForWishlist(adId);
      return null;
    }

    if (isSyncing.value) return isWishlisted(adId);

    // Optimistic UI update
    const wasSaved = isWishlisted(adId);
    if (wasSaved) {
      wishlistedIds.value = wishlistedIds.value.filter((id) => id !== adId);
    } else {
      wishlistedIds.value = [adId, ...wishlistedIds.value];
    }

    isSyncing.value = true;
    try {
      const result = await wishlistService.toggleWishlistItem(adId);
      if (result.wishlisted && !isWishlisted(adId)) {
        wishlistedIds.value = [adId, ...wishlistedIds.value];
      } else if (!result.wishlisted && isWishlisted(adId)) {
        wishlistedIds.value = wishlistedIds.value.filter((id) => id !== adId);
      }
      return result.wishlisted;
    } catch (err: any) {
      // Revert optimistic update on failure
      if (wasSaved && !isWishlisted(adId)) {
        wishlistedIds.value = [adId, ...wishlistedIds.value];
      } else if (!wasSaved && isWishlisted(adId)) {
        wishlistedIds.value = wishlistedIds.value.filter((id) => id !== adId);
      }

      if (err?.response?.status === 401) {
        sessionStorage.removeItem(SessionKey.AUTH_TOKEN);
        isLoaded.value = false;
        promptLoginForWishlist(adId);
      }
      return null;
    } finally {
      isSyncing.value = false;
    }
  };

  const clearLocalWishlistState = () => {
    wishlistedIds.value = [];
    isLoaded.value = false;
  };

  return {
    wishlistedIds,
    wishlistCount,
    isWishlisted,
    loadWishlistIds,
    toggleWishlist,
    clearLocalWishlistState
  };
}
