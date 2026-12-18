<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { advertisementService } from '../../../../services/advertisementService';
import type { AdvertisementDetailDTO } from '../../../../models/advertisement';
import {
    AdvertisementPremiumStatus,
    AdvertisementVerificationStatus,
    AdvertiserType,
    getPropertyTypeLabel,
    getPurposeForDisplay
} from '../../../../models/advertisementEnums';
import {
    formatCompactRupees,
    formatIndianPrice,
    formatPropertyHeadline,
    buildImageSrc
} from '../../../../utils/propertyFormatters';
import {
    usePropertySelection,
    MAX_COMPARE_ITEMS
} from '../../../../composables/usePropertySelection';
import { usePropertySearch } from '../../../../composables/usePropertySearch';

import { useWishlist } from '../../../../composables/useWishlist';
const { isWishlisted, loadWishlistIds, toggleWishlist } = useWishlist();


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

const {
    searchQuery,
    syncFromRoute,
    buildApiParamsFromRoute
} = usePropertySearch();

const PAGE_SIZE = 12;

const isLoading = ref(true);
const fetchError = ref('');
const listings = ref<AdvertisementDetailDTO[]>([]);
const coverImageMap = ref<Record<number, string>>({});

const currentPage = ref(0);
const totalPages = ref(0);
const totalElements = ref(0);

const isPremiumOnly = computed<boolean>(
    () => String(route.query.isPremium || '').trim() === String(AdvertisementPremiumStatus.PREMIUM)
);
const isVerifiedOnly = computed<boolean>(
    () => String(route.query.isVerified || '').trim() === String(AdvertisementVerificationStatus.VERIFIED)
);

const headerTitleText = computed<string>(() => {
    if (isLoading.value) return 'Searching Properties...';
    if (isPremiumOnly.value && isVerifiedOnly.value) return `${totalElements.value} Premium & Verified Properties`;
    if (isPremiumOnly.value) return `Premium Portfolio · ${totalElements.value} Properties`;
    if (isVerifiedOnly.value) return `Verified Hub · ${totalElements.value} Properties`;
    return `${totalElements.value} Properties Found`;
});

const getShortRoleBadge = (type?: number | string): string => {
    if (type === undefined || type === null || type === '') return '';
    if (type === AdvertiserType.BROKER || type === 'BROKER') return 'BROKER';
    if (type === AdvertiserType.BUILDER || type === 'BUILDER') return 'BUILDER';
    if (type === AdvertiserType.INDIVIDUAL || type === 'INDIVIDUAL') return 'OWNER';
    return '';
};

const visiblePageNumbers = computed<number[]>(() => {
    const total = totalPages.value;
    if (total <= 1) return [];
    const current = currentPage.value + 1;
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    const pages: number[] = [];
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
});

const loadListings = async () => {
    syncFromRoute();
    isLoading.value = true;
    fetchError.value = '';

    if (Object.keys(route.query).length > 0) {
        sessionStorage.setItem('houseilla_last_listings_query', JSON.stringify(route.query));
    }

    try {
        const apiParams = buildApiParamsFromRoute(PAGE_SIZE);
        const pageData = await advertisementService.searchAdvertisements(apiParams);
        listings.value = pageData.content;
        cacheLoadedListings(pageData.content);
        currentPage.value = pageData.number;
        totalPages.value = pageData.totalPages;
        totalElements.value = pageData.totalElements;

        for (const ad of pageData.content) {
            const src = buildImageSrc(ad.coverImage);
            if (src) coverImageMap.value[ad.id] = src;
        }
    } catch (err) {
        console.error('Failed to search property listings:', err);
        fetchError.value = 'Unable to connect to the server to load properties.';
    } finally {
        isLoading.value = false;
    }
};

const modifySearch = () => {
    const scopeParam = String(route.query.scope || '').trim();
    const targetView =
        scopeParam === 'premium' || isPremiumOnly.value
            ? 'premium'
            : scopeParam === 'verified' || isVerifiedOnly.value
                ? 'verified'
                : 'buy';

    const { page, ...restQuery } = route.query;
    router.push({ path: '/', query: { ...restQuery, view: targetView } });
};

const goToComparePage = () => {
    if (selectedCount.value < 2) return;
    router.push({ path: '/compare', query: { ids: selectedIds.value.slice(0, MAX_COMPARE_ITEMS).join(',') } });
};

const goToEnquiryPage = () => {
    if (selectedCount.value < 1) return;
    router.push({ path: '/enquiry', query: { ids: selectedIds.value.join(',') } });
};

const goToPage = (zeroBasedPage: number) => {
    if (zeroBasedPage < 0 || zeroBasedPage >= totalPages.value || zeroBasedPage === currentPage.value) return;
    router.push({ path: '/listings', query: { ...route.query, page: String(zeroBasedPage) } });
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

const openPropertyDetails = (propertyId: number) => router.push(`/property/${propertyId}`);

onMounted(() => {
    loadListings();
    loadWishlistIds();
});

watch(() => route.query, loadListings);
</script>
<template>
    <div class="listings-page-shell">
        <div class="listings-inner-container">

            <div class="universal-view-header-row">
                <div>
                    <h1 class="universal-view-main-title">{{ headerTitleText }}</h1>
                    <p class="listings-subtitle-text">
                        <span v-if="!isLoading && totalPages > 0">
                            Page {{ currentPage + 1 }} of {{ totalPages }} ·
                        </span>
                        Click the top-right circle on tiles to select, compare, or enquire
                    </p>
                </div>

                <div style="display: flex; align-items: center; gap: 10px;">
                    <button type="button" class="modify-search-pill-btn" @click="modifySearch">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                        </svg>
                        <span>Modify Search</span>
                    </button>

                    <button type="button" @click="router.push('/')" class="universal-back-arrow-btn" title="Home">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="19" y1="12" x2="5" y2="12"></line>
                            <polyline points="12 19 5 12 12 5"></polyline>
                        </svg>
                    </button>
                </div>
            </div>

            <div class="active-filters-strip">
                <span v-if="isPremiumOnly" class="filter-chip-pill">Premium Portfolio</span>
                <span v-if="isVerifiedOnly" class="filter-chip-pill">Verified Hub</span>
                <span v-for="p in searchQuery.purposes" :key="`purpose-${p}`" class="filter-chip-pill">
                    {{ getPurposeForDisplay(p) }}
                </span>
                <span v-for="t in searchQuery.propertyTypes" :key="`type-${t}`" class="filter-chip-pill">
                    {{ getPropertyTypeLabel(t) }}
                </span>
                <span v-if="route.query.pincodes || route.query.pincode" class="filter-chip-pill">
                    PIN: {{ route.query.pincodes || route.query.pincode }}
                </span>
                <span v-else-if="route.query.q" class="filter-chip-pill">Location: "{{ route.query.q }}"</span>
                <span v-if="route.query.advertiserName" class="filter-chip-pill">
                    Advertiser: "{{ route.query.advertiserName }}"
                </span>
                <span v-if="route.query.minBudget || route.query.maxBudget" class="filter-chip-pill">
                    Price: {{ formatCompactRupees(Number(route.query.minBudget || 0)) }} –
                    {{ route.query.maxBudget ? formatCompactRupees(Number(route.query.maxBudget)) : 'Any' }}
                </span>
                <span v-if="route.query.minArea || route.query.maxArea" class="filter-chip-pill">
                    Area: {{ route.query.minArea || 0 }} – {{ route.query.maxArea || 'Any' }} sq.ft
                </span>
                <span v-for="lt in searchQuery.landSearch.landTypes" :key="`land-${lt}`" class="filter-chip-pill">
                    {{ lt }}
                </span>
                <span v-for="rf in searchQuery.landSearch.roadFacings" :key="`land-rf-${rf}`" class="filter-chip-pill">
                    {{ rf }} Facing
                </span>
                <span v-if="searchQuery.landSearch.minRoadWidth" class="filter-chip-pill">
                    Road ≥ {{ searchQuery.landSearch.minRoadWidth }} ft
                </span>
                <span v-if="searchQuery.landSearch.boundaryWall" class="filter-chip-pill">Boundary Wall</span>
                <span v-if="searchQuery.landSearch.cornerPlot" class="filter-chip-pill">Corner Plot</span>
            </div>

            <div v-if="isLoading" class="listings-status-box">
                Loading matching properties from HouseiLLA...
            </div>

            <div v-else-if="fetchError" class="listings-status-box is-error-box">
                {{ fetchError }}
            </div>

            <div v-else-if="listings.length === 0" class="listings-status-box">
                <p style="font-weight: 700; margin-bottom: 8px;">No properties matched these exact filters.</p>
                <p style="opacity: 0.65; margin-bottom: 16px;">Try broadening your location, budget, or property
                    specifications.</p>
                <button type="button" @click="modifySearch" class="flat-full-width-action-btn"
                    style="max-width: 240px; margin: 0 auto;">
                    <span class="btn-label-text">Modify Search Filters</span>
                </button>
            </div>
            <template v-else>
                <div class="tiles-four-col-grid">
                    <div v-for="item in listings" :key="item.id"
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

                            <!-- Top-Left: Solid Golden Crown + Solid Theme-Blue Verified Shield -->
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
                                        <!-- Shield Upper Crest -->
                                        <path d="M40 4 L70 15 L68 35 L12 35 L10 15 Z" fill="currentColor" />
                                        <!-- Three Stars Inside Upper Crest -->
                                        <polygon
                                            points="40,13 41.8,17.5 46.5,17.8 43,20.8 44,25.5 40,23 36,25.5 37,20.8 33.5,17.8 38.2,17.5"
                                            fill="#ffffff" />
                                        <polygon
                                            points="24,18 25.3,21.2 28.8,21.5 26.2,23.6 27,27 24,25.2 21,27 21.8,23.6 19.2,21.5 22.7,21.2"
                                            fill="#ffffff" />
                                        <polygon
                                            points="56,18 57.3,21.2 60.8,21.5 58.2,23.6 59,27 56,25.2 53,27 53.8,23.6 51.2,21.5 54.7,21.2"
                                            fill="#ffffff" />

                                        <!-- Center Horizontal Banner -->
                                        <path d="M6 38 L74 38 L69 55 L11 55 Z" fill="currentColor" />
                                        <text x="40" y="50.5" text-anchor="middle" fill="#ffffff" font-size="11.5"
                                            font-weight="900" letter-spacing="0.8"
                                            font-family="Inter, system-ui, sans-serif">
                                            VERIFIED
                                        </text>

                                        <!-- Shield Lower Point & Decorative Line -->
                                        <path d="M13 58 L67 58 C62 71 49 78 40 82 C31 78 18 71 13 58 Z"
                                            fill="currentColor" />
                                        <line x1="25" y1="65" x2="55" y2="65" stroke="#ffffff" stroke-width="2"
                                            stroke-linecap="round" />
                                        <circle cx="40" cy="65" r="3" fill="#ffffff" />
                                    </svg>
                                </span>
                            </div>

                            <!-- Top-Right: Select Checkbox -->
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

                            <!-- Bottom-Left: Key-Attribute Headline Overlay -->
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
                                    :title="isWishlisted(item.id) ? 'Remove from Wishlist' : 'Save to Wishlist'"
                                    :aria-label="isWishlisted(item.id) ? 'Remove from Wishlist' : 'Save to Wishlist'"
                                    @click.stop="toggleWishlist(item)">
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

                <div v-if="totalPages > 1" class="pagination-bar-row shadow-clipping-safe-zone">
                    <button type="button" class="page-nav-btn" :disabled="currentPage === 0"
                        @click="goToPage(currentPage - 1)">Previous</button>
                    <div class="page-numbers-group">
                        <button v-for="pageNum in visiblePageNumbers" :key="pageNum" type="button"
                            class="page-number-btn" :class="{ 'is-current-page': pageNum - 1 === currentPage }"
                            @click="goToPage(pageNum - 1)">{{ pageNum }}</button>
                    </div>
                    <button type="button" class="page-nav-btn" :disabled="currentPage >= totalPages - 1"
                        @click="goToPage(currentPage + 1)">Next</button>
                </div>
            </template>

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

<style scoped>
.modify-search-pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    padding: 0 16px;
    border-radius: 12px;
    border: 1.5px solid rgba(128, 128, 128, 0.25);
    background-color: var(--bg-color);
    box-shadow: var(--neomorphic-flat);
    color: var(--text-color);
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    transition: var(--transition-smooth);
}

.modify-search-pill-btn:hover {
    border-color: var(--accent-color);
    color: var(--accent-color);
}
</style>
