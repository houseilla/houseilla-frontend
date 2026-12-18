<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { wishlistService } from '../services/wishlistService';
import type { AdvertisementDetailDTO } from '../models/advertisement';
import {
    AdvertisementPremiumStatus,
    AdvertisementVerificationStatus,
    AdvertiserType,
    getPropertyTypeLabel
} from '../models/advertisementEnums';
import {
    formatIndianPrice,
    formatPropertyHeadline,
    buildImageSrc
} from '../utils/propertyFormatters';
import {
    usePropertySelection,
    MAX_COMPARE_ITEMS
} from '../composables/usePropertySelection';
import { useWishlist } from '../composables/useWishlist';
import { useOtpVerification } from '../composables/useOtpVerification';
import { SessionKey } from '../models/propertyOptions';

const route = useRoute();
const router = useRouter();

const {
    selectedIds,
    selectedCount,
    isSelected,
    cacheLoadedListings,
    toggleSelectListing,
    clearSelectedListings
} = usePropertySelection();

const { isWishlisted, loadWishlistIds, toggleWishlist } = useWishlist();

const {
    authForm,
    otpStatus,
    isSendingOtp,
    isVerifyingOtp,
    authError,
    authErrorMessage,
    isPhoneValid,
    isEmailValid,
    isOtpValid,
    sendOtp: handleSendOtp,
    verifyOtp
} = useOtpVerification();

const isAuthenticated = ref<boolean>(Boolean(sessionStorage.getItem(SessionKey.AUTH_TOKEN)));
const isLoading = ref<boolean>(isAuthenticated.value);
const loadError = ref<string>('');
const wishlistItems = ref<AdvertisementDetailDTO[]>([]);
const coverImageMap = ref<Record<number, string>>({});

const pendingSaveId = computed<number>(() => {
    const raw = Number(route.query.pendingSaveId || 0);
    return !Number.isNaN(raw) && raw > 0 ? raw : 0;
});

const getShortRoleBadge = (type?: number | string): string => {
    if (type === undefined || type === null || type === '') return '';
    if (type === AdvertiserType.BROKER || type === 'BROKER') return 'BROKER';
    if (type === AdvertiserType.BUILDER || type === 'BUILDER') return 'BUILDER';
    if (type === AdvertiserType.INDIVIDUAL || type === 'INDIVIDUAL') return 'OWNER';
    return '';
};

const fetchWishlist = async () => {
    const token = sessionStorage.getItem(SessionKey.AUTH_TOKEN);
    if (!token) {
        isAuthenticated.value = false;
        isLoading.value = false;
        return;
    }

    isAuthenticated.value = true;
    isLoading.value = true;
    loadError.value = '';

    try {
        if (pendingSaveId.value > 0) {
            await wishlistService.toggleWishlistItem(pendingSaveId.value).catch(() => null);
            const { pendingSaveId: _removed, ...restQuery } = route.query;
            router.replace({ path: '/wishlist', query: restQuery });
        }

        const items = await wishlistService.getMyWishlist();
        wishlistItems.value = items;
        cacheLoadedListings(items);
        await loadWishlistIds(true);

        for (const ad of items) {
            const src = buildImageSrc(ad.coverImage);
            if (src) coverImageMap.value[ad.id] = src;
        }
    } catch (err: any) {
        if (err?.response?.status === 401) {
            sessionStorage.removeItem(SessionKey.AUTH_TOKEN);
            isAuthenticated.value = false;
        } else {
            loadError.value = 'Unable to load your Wishlist right now.';
        }
    } finally {
        isLoading.value = false;
    }
};

const resetOtpVerification = () => {
    otpStatus.value = 'IDLE';
    authForm.value.otpCode = '';
    authError.value = false;
    authErrorMessage.value = '';
};

const handleVerifyOtpForWishlist = async () => {
    const data = await verifyOtp();
    if (!data) return;

    if (data.jwtToken) {
        sessionStorage.setItem(SessionKey.AUTH_TOKEN, data.jwtToken);
    }
    sessionStorage.setItem(SessionKey.OTP_VERIFIED, 'true');

    if (data.advertiser) {
        sessionStorage.setItem(SessionKey.ADVERTISER, JSON.stringify(data.advertiser));
    } else {
        sessionStorage.setItem(
            SessionKey.ADVERTISER,
            JSON.stringify({
                phone: authForm.value.phone.trim(),
                email: authForm.value.email.trim().toLowerCase()
            })
        );
    }

    await fetchWishlist();
};

const handleToggleCardHeart = async (item: AdvertisementDetailDTO) => {
    const saved = await toggleWishlist(item);
    if (saved === false) {
        wishlistItems.value = wishlistItems.value.filter((p) => p.id !== item.id);
    }
};

const goToComparePage = () => {
    if (selectedCount.value < 2) return;
    router.push({ path: '/compare', query: { ids: selectedIds.value.slice(0, MAX_COMPARE_ITEMS).join(',') } });
};

const goToEnquiryPage = () => {
    if (selectedCount.value < 1) return;
    router.push({ path: '/enquiry', query: { ids: selectedIds.value.join(',') } });
};

const goBack = () => {
    if (window.history.length > 1) {
        router.back();
    } else {
        router.push('/listings');
    }
};

const openPropertyDetails = (propertyId: number) => router.push(`/property/${propertyId}`);

onMounted(fetchWishlist);
</script>

<template>
    <div class="listings-page-shell">
        <div class="listings-inner-container">

            <div class="universal-view-header-row">
                <div>
                    <h1 class="universal-view-main-title">
                        My Wishlist
                        <span v-if="isAuthenticated && !isLoading && wishlistItems.length > 0">
                            ({{ wishlistItems.length }})
                        </span>
                    </h1>
                    <p class="listings-subtitle-text">
                        <template v-if="!isAuthenticated">
                            Verify your mobile &amp; email via OTP to access and save properties to your Wishlist
                        </template>
                        <template v-else>
                            Your saved properties on HouseiLLA · Select tiles to compare or send a batch enquiry
                        </template>
                    </p>
                </div>

                <button type="button" @click="goBack" class="universal-back-arrow-btn" title="Back">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                </button>
            </div>

            <!-- GUEST STATE: INLINE OTP VERIFICATION CARD -->
            <div v-if="!isAuthenticated" class="neomorphic-card-base animate-fade-in"
                style="max-width: 560px; margin: 12px auto 32px auto; padding: 26px; border-radius: 16px;">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px;">
                    <h2 style="font-size: 16px; font-weight: 800; margin: 0;">
                        Verify Mobile &amp; Email
                    </h2>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span v-if="pendingSaveId > 0" class="filter-chip-pill">
                            Saving Property #{{ pendingSaveId }}
                        </span>
                        <button v-if="otpStatus !== 'IDLE'" type="button" @click="resetOtpVerification"
                            style="background: transparent; border: none; color: var(--accent-color); font-size: 12px; font-weight: 700; cursor: pointer;">
                            Change
                        </button>
                    </div>
                </div>

                <p class="listings-subtitle-text" style="margin-bottom: 18px; line-height: 1.5;">
                    Enter your mobile number and email to receive a 6-digit OTP and unlock your Wishlist.
                </p>

                <div class="vertical-stack-form">
                    <div class="flat-form-field" :class="{ 'is-invalid-field': authError && !isPhoneValid() }">
                        <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.5">
                            <path
                                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                        <div class="flat-field-labeled-stack">
                            <span class="flat-field-top-label">Mobile Number</span>
                            <input type="tel" class="flat-raw-input" placeholder="10-digit mobile number..."
                                v-model="authForm.phone" maxlength="10"
                                @input="authForm.phone = authForm.phone.replace(/\D/g, '')"
                                :disabled="otpStatus !== 'IDLE'" />
                        </div>
                    </div>

                    <div class="flat-form-field" :class="{ 'is-invalid-field': authError && !isEmailValid() }">
                        <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.5">
                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                            <polyline points="22,6 12,13 2,6" />
                        </svg>
                        <div class="flat-field-labeled-stack">
                            <span class="flat-field-top-label">Email Address</span>
                            <input type="email" class="flat-raw-input" placeholder="name@example.com"
                                v-model="authForm.email"
                                @input="authForm.email = authForm.email.trim().toLowerCase()"
                                :disabled="otpStatus !== 'IDLE'" />
                        </div>
                    </div>

                    <div v-if="otpStatus === 'SENT'" class="flat-form-field animate-fade-in"
                        :class="{ 'is-invalid-field': authError && !isOtpValid() }">
                        <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.5">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                        <div class="flat-field-labeled-stack">
                            <span class="flat-field-top-label">6-Digit Verification OTP</span>
                            <input type="text" class="flat-raw-input" placeholder="Enter 6-digit code..."
                                v-model="authForm.otpCode" maxlength="6"
                                @input="authForm.otpCode = authForm.otpCode.replace(/\D/g, '')" />
                        </div>
                    </div>

                    <div v-if="authError" class="filter-vertical-row remove-bottom-gap">
                        <span class="flat-error-descriptor-text shake-error-cue">{{ authErrorMessage }}</span>
                    </div>

                    <div class="flat-btn-row-wrapper">
                        <button type="button" class="flat-full-width-action-btn"
                            :disabled="isSendingOtp || isVerifyingOtp"
                            @click="otpStatus === 'SENT' ? handleVerifyOtpForWishlist() : handleSendOtp()">
                            <span class="btn-label-text">
                                {{
                                    otpStatus === 'SENT'
                                        ? (isVerifyingOtp ? 'Verifying OTP...' : 'Verify OTP & View Wishlist')
                                        : (isSendingOtp ? 'Sending OTP...' : 'Send Verification OTP')
                                }}
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- AUTHENTICATED: LOADING / ERROR / EMPTY STATES -->
            <div v-else-if="isLoading" class="listings-status-box">
                Loading your saved properties...
            </div>

            <div v-else-if="loadError" class="listings-status-box is-error-box">
                <p style="margin-bottom: 16px;">{{ loadError }}</p>
                <button type="button" @click="fetchWishlist" class="flat-full-width-action-btn"
                    style="max-width: 220px; margin: 0 auto;">
                    <span class="btn-label-text">Retry</span>
                </button>
            </div>

            <div v-else-if="wishlistItems.length === 0" class="listings-status-box">
                <p style="font-weight: 700; margin-bottom: 8px;">Your Wishlist is empty.</p>
                <p style="opacity: 0.65; margin-bottom: 16px;">
                    Tap the heart icon next to any property price to save it here for quick comparison.
                </p>
                <button type="button" @click="router.push('/listings')" class="flat-full-width-action-btn"
                    style="max-width: 240px; margin: 0 auto;">
                    <span class="btn-label-text">Browse Properties</span>
                </button>
            </div>
            <div v-else class="tiles-four-col-grid shadow-clipping-safe-zone">
                <div v-for="item in wishlistItems" :key="item.id"
                    class="shared-grid-tile is-solid-item-tile property-result-card"
                    :class="{ 'is-selected-card': isSelected(item.id) }" @click="openPropertyDetails(item.id)">

                    <div class="property-cover-frame">
                        <img v-if="coverImageMap[item.id]" :src="coverImageMap[item.id]"
                            :alt="formatPropertyHeadline(item)" class="property-cover-img" />
                        <div v-else class="property-cover-placeholder">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                                class="placeholder-home-svg">
                                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                                <polyline points="9 22 9 12 15 12 15 22"></polyline>
                            </svg>
                            <span>{{ getPropertyTypeLabel(item.propertyType) }}</span>
                        </div>

                        <div class="top-left-badges-stack">
                            <span v-if="item.isPremium === AdvertisementPremiumStatus.PREMIUM"
                                class="top-left-crown-badge" title="Premium Listing" aria-label="Premium Listing">
                                <svg width="31" height="28" viewBox="2 4 60 48" fill="currentColor">
                                    <circle cx="9" cy="20" r="4.5" />
                                    <circle cx="32" cy="10" r="4.5" />
                                    <circle cx="55" cy="20" r="4.5" />
                                    <path
                                        d="M11 23 C18 31, 25 30, 32 16 C39 30, 46 31, 53 23 L47 42 C37 40, 27 40, 17 42 Z" />
                                    <ellipse cx="32" cy="47" rx="15" ry="3.5" />
                                </svg>
                            </span>

                            <span v-if="item.isVerified === AdvertisementVerificationStatus.VERIFIED"
                                class="top-left-verified-shield" title="Verified Property"
                                aria-label="Verified Property">
                                <svg width="26" height="28" viewBox="0 0 80 86" fill="none">
                                    <path d="M40 4 L70 15 L68 35 L12 35 L10 15 Z" fill="currentColor" />
                                    <polygon
                                        points="40,13 41.8,17.5 46.5,17.8 43,20.8 44,25.5 40,23 36,25.5 37,20.8 33.5,17.8 38.2,17.5"
                                        fill="#ffffff" />
                                    <polygon
                                        points="24,18 25.3,21.2 28.8,21.5 26.2,23.6 27,27 24,25.2 21,27 21.8,23.6 19.2,21.5 22.7,21.2"
                                        fill="#ffffff" />
                                    <polygon
                                        points="56,18 57.3,21.2 60.8,21.5 58.2,23.6 59,27 56,25.2 53,27 53.8,23.6 51.2,21.5 54.7,21.2"
                                        fill="#ffffff" />
                                    <path d="M6 38 L74 38 L69 55 L11 55 Z" fill="currentColor" />
                                    <text x="40" y="50.5" text-anchor="middle" fill="#ffffff" font-size="11.5"
                                        font-weight="900" letter-spacing="0.8"
                                        font-family="Inter, system-ui, sans-serif">
                                        VERIFIED
                                    </text>
                                    <path d="M13 58 L67 58 C62 71 49 78 40 82 C31 78 18 71 13 58 Z"
                                        fill="currentColor" />
                                    <line x1="25" y1="65" x2="55" y2="65" stroke="#ffffff" stroke-width="2"
                                        stroke-linecap="round" />
                                    <circle cx="40" cy="65" r="3" fill="#ffffff" />
                                </svg>
                            </span>
                        </div>

                        <button type="button" class="card-select-toggle-btn"
                            :class="{ 'is-checked': isSelected(item.id) }"
                            :title="isSelected(item.id) ? 'Deselect property' : 'Select property'"
                            @click.stop="toggleSelectListing(item)">
                            <svg v-if="isSelected(item.id)" class="card-select-check-svg" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"
                                stroke-linejoin="round">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                            <span v-else class="card-select-ring"></span>
                        </button>

                        <div class="bottom-left-headline-scrim">
                            <span class="bottom-left-headline-text">
                                {{ formatPropertyHeadline(item) }}
                            </span>
                        </div>
                    </div>

                    <div class="property-card-body">
                        <div class="property-price-row">
                            <div class="property-price-headline">
                                {{ formatIndianPrice(item.price, item.purpose) }}
                            </div>

                            <button type="button" class="wishlist-heart-btn"
                                :class="{ 'is-wishlisted': isWishlisted(item.id) }"
                                title="Remove from Wishlist" aria-label="Remove from Wishlist"
                                @click.stop="handleToggleCardHeart(item)">
                                <svg width="16" height="16" viewBox="0 0 24 24"
                                    :fill="isWishlisted(item.id) ? 'currentColor' : 'none'" stroke="currentColor"
                                    stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                    <path
                                        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z">
                                    </path>
                                </svg>
                            </button>
                        </div>

                        <div class="property-title-line">
                            {{ item.areaName }}<span v-if="item.district">, {{ item.district }}</span>
                        </div>

                        <div class="property-address-subline line-clamp-1">
                            {{ item.addressLine1 }}<span v-if="item.pincode"> - {{ item.pincode }}</span>
                        </div>

                        <p class="property-desc-snippet">
                            {{ item.description || 'Verified listing on HouseiLLA.' }}
                        </p>

                        <div v-if="item.advertiserName" class="property-card-footer">
                            <div class="card-advertiser-left">
                                <span class="card-advertiser-avatar">
                                    {{ item.advertiserName.trim().charAt(0) }}
                                </span>
                                <div class="card-advertiser-meta">
                                    <span class="card-advertiser-caption">LISTED BY</span>
                                    <span class="card-advertiser-name" :title="item.advertiserName">
                                        {{ item.advertiserName }}
                                    </span>
                                </div>
                            </div>

                            <span v-if="getShortRoleBadge(item.advertiserType)" class="card-advertiser-role-pill">
                                {{ getShortRoleBadge(item.advertiserType) }}
                            </span>
                        </div>
                    </div>

                </div>
            </div>

            <div v-if="selectedCount > 0" class="floating-selection-pill-group animate-fade-in">
                <button type="button" class="floating-clear-pill-btn" title="Clear selection"
                    @click="clearSelectedListings">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        stroke-width="2.5">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
                <div class="floating-joined-pill-bar">
                    <button type="button" class="floating-joined-half-btn is-compare-half" :disabled="selectedCount < 2"
                        @click="goToComparePage">
                        Compare ({{ Math.min(selectedCount, MAX_COMPARE_ITEMS) }})
                    </button>
                    <button type="button" class="floating-joined-half-btn is-enquiry-half" @click="goToEnquiryPage">
                        Enquiry ({{ selectedCount }})
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>


