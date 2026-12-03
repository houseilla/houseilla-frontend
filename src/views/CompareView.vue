<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { advertisementService } from '../services/advertisementService';
import type {AdvertisementDetailDTO, AdvertisementImage } from '../models/advertisement';
import {
    AdvertisementPropertyType,
    AdvertisementPurpose,
    AdvertisementPremiumStatus,
    AdvertisementVerificationStatus
} from '../models/advertisementEnums';
import {
    usePropertySelection,
    MAX_COMPARE_ITEMS
} from '../composables/usePropertySelection';

const route = useRoute();
const router = useRouter();
const { selectedListings, toggleSelectListing } = usePropertySelection();

const isLoading = ref<boolean>(true);
const compareList = ref<AdvertisementDetailDTO[]>([]);
const coverImageMap = ref<Record<number, string>>({});
const showDifferencesOnly = ref<boolean>(false);

const targetIds = computed<number[]>(() => {
    const raw = String(route.query.ids || '').trim();
    if (!raw) return [];
    return Array.from(
        new Set(
            raw
                .split(',')
                .map((s) => Number(s.trim()))
                .filter((n) => !Number.isNaN(n) && n > 0)
        )
    ).slice(0, MAX_COMPARE_ITEMS);
});

const propertyColWidth = computed<string>(() => {
    const count = Math.max(compareList.value.length, 1);
    return `calc((100% - 250px) / ${count})`;
});

const formatPropertyType = (type: AdvertisementPropertyType): string => {
    switch (Number(type)) {
        case AdvertisementPropertyType.PRIVATE_LAND: return 'Private Land';
        case AdvertisementPropertyType.FLAT: return 'Flat';
        case AdvertisementPropertyType.HOUSE: return 'House';
        case AdvertisementPropertyType.OFFICE: return 'Office';
        case AdvertisementPropertyType.SHOP: return 'Shop';
        case AdvertisementPropertyType.COMMERCIAL_LAND: return 'Commercial Land';
        case AdvertisementPropertyType.WAREHOUSE: return 'Warehouse';
        default: return 'Property';
    }
};

const formatPurposeLabel = (purpose: AdvertisementPurpose): string => {
    switch (Number(purpose)) {
        case AdvertisementPurpose.SALE: return 'For Sale';
        case AdvertisementPurpose.RENT: return 'For Rent';
        case AdvertisementPurpose.LEASE: return 'For Lease';
        default: return '—';
    }
};

const formatIndianPrice = (price: number, purpose: AdvertisementPurpose): string => {
    const amount = Number(price || 0);
    if (Number(purpose) !== AdvertisementPurpose.SALE) {
        return `₹${amount.toLocaleString('en-IN')} / mo`;
    }
    if (amount >= 10000000) {
        return `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    }
    if (amount >= 100000) {
        return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} Lakh`;
    }
    return `₹${amount.toLocaleString('en-IN')}`;
};

const formatDateLabel = (rawDate?: string): string => {
    if (!rawDate) return '—';
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return rawDate;
    return parsed.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
};

const buildImageSrc = (img: AdvertisementImage): string => {
    const raw = img.base64Data || img.file || '';
    if (!raw) return '';
    if (raw.startsWith('data:')) return raw;
    return `data:${img.type || 'image/jpeg'};base64,${raw}`;
};
const getPrimaryAreaSqFt = (ad: AdvertisementDetailDTO): number | null => {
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

const getRatePerSqFt = (ad: AdvertisementDetailDTO): number | null => {
    const area = getPrimaryAreaSqFt(ad);
    const price = Number(ad.price || 0);
    if (!area || area <= 0 || price <= 0) return null;
    return Math.round(price / area);
};

const getEstimatedMonthlyEmi = (ad: AdvertisementDetailDTO): number | null => {
    if (Number(ad.purpose) !== AdvertisementPurpose.SALE) return null;
    const price = Number(ad.price || 0);
    if (price <= 0) return null;
    const principal = price * 0.8;
    const monthlyRate = 8.5 / 12 / 100;
    const months = 240;
    const factor = Math.pow(1 + monthlyRate, months);
    return Math.round((principal * monthlyRate * factor) / (factor - 1));
};

const isSamePurposeGroup = computed<boolean>(() => {
    if (compareList.value.length < 2) return false;
    const purposes = new Set(compareList.value.map((ad) => Number(ad.purpose)));
    return purposes.size === 1;
});

const lowestPriceId = computed<number | null>(() => {
    if (!isSamePurposeGroup.value) return null;
    const sorted = [...compareList.value].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    const first = sorted[0];
    const second = sorted[1];
    if (!first || !second || Number(first.price) >= Number(second.price)) return null;
    return first.id;
});

const largestAreaId = computed<number | null>(() => {
    const withArea = compareList.value
        .map((ad) => ({ id: ad.id, area: getPrimaryAreaSqFt(ad) }))
        .filter((x): x is { id: number; area: number } => x.area !== null && x.area > 0);
    if (withArea.length < 2) return null;
    withArea.sort((a, b) => b.area - a.area);
    const first = withArea[0];
    const second = withArea[1];
    if (!first || !second) return null;
    return first.area > second.area ? first.id : null;
});

const bestRateId = computed<number | null>(() => {
    if (!isSamePurposeGroup.value) return null;
    const withRate = compareList.value
        .map((ad) => ({ id: ad.id, rate: getRatePerSqFt(ad) }))
        .filter((x): x is { id: number; rate: number } => x.rate !== null && x.rate > 0);
    if (withRate.length < 2) return null;
    withRate.sort((a, b) => a.rate - b.rate);
    const first = withRate[0];
    const second = withRate[1];
    if (!first || !second) return null;
    return first.rate < second.rate ? first.id : null;
});
interface CompareRow {
    key: string;
    section: 'FINANCIAL' | 'OVERVIEW' | 'SPECS';
    label: string;
    values: string[];
    badges?: Array<string | null>;
}

const allComparisonRows = computed<CompareRow[]>(() => {
    const list = compareList.value;
    if (list.length === 0) return [];

    const rows: CompareRow[] = [
        {
            key: 'price',
            section: 'FINANCIAL',
            label: 'Asking Price',
            values: list.map((ad) => formatIndianPrice(ad.price, ad.purpose)),
            badges: list.map((ad) => (ad.id === lowestPriceId.value ? 'Lowest Price' : null))
        },
        {
            key: 'effectiveArea',
            section: 'FINANCIAL',
            label: 'Primary Area',
            values: list.map((ad) => {
                const area = getPrimaryAreaSqFt(ad);
                return area ? `${area.toLocaleString('en-IN')} sq.ft` : '—';
            }),
            badges: list.map((ad) => (ad.id === largestAreaId.value ? 'Largest Area' : null))
        },
        {
            key: 'ratePerSqFt',
            section: 'FINANCIAL',
            label: 'Rate / sq.ft',
            values: list.map((ad) => {
                const rate = getRatePerSqFt(ad);
                if (!rate) return '—';
                const suffix = Number(ad.purpose) === AdvertisementPurpose.SALE ? '/ sq.ft' : '/ sq.ft / mo';
                return `₹${rate.toLocaleString('en-IN')} ${suffix}`;
            }),
            badges: list.map((ad) => (ad.id === bestRateId.value ? 'Best Value' : null))
        },
        {
            key: 'estEmi',
            section: 'FINANCIAL',
            label: 'Est. Monthly EMI (80% LTV)',
            values: list.map((ad) => {
                const emi = getEstimatedMonthlyEmi(ad);
                return emi ? `₹${emi.toLocaleString('en-IN')} / mo` : 'N/A (Rent/Lease)';
            })
        },
        {
            key: 'purpose',
            section: 'OVERVIEW',
            label: 'Transaction Purpose',
            values: list.map((ad) => formatPurposeLabel(ad.purpose))
        },
        {
            key: 'type',
            section: 'OVERVIEW',
            label: 'Property Type',
            values: list.map((ad) => formatPropertyType(ad.propertyType))
        },
        {
            key: 'locality',
            section: 'OVERVIEW',
            label: 'Locality / Area',
            values: list.map((ad) => ad.areaName || '—')
        },
        {
            key: 'districtPin',
            section: 'OVERVIEW',
            label: 'District & PIN',
            values: list.map((ad) =>
                ad.district ? `${ad.district}${ad.pincode ? ` (${ad.pincode})` : ''}` : ad.pincode || '—'
            )
        },
        {
            key: 'premium',
            section: 'OVERVIEW',
            label: 'Listing Tier',
            values: list.map((ad) => {
                const isPrem = ad.isPremium === AdvertisementPremiumStatus.PREMIUM;
                const isVer = ad.isVerified === AdvertisementVerificationStatus.VERIFIED;
                if (isPrem && isVer) return 'Premium & Verified';
                if (isPrem) return 'Premium';
                if (isVer) return 'Verified';
                return 'Standard';
            })
        },
        {
            key: 'listedOn',
            section: 'OVERVIEW',
            label: 'Listed On',
            values: list.map((ad) => formatDateLabel(ad.createDate))
        },
        {
            key: 'flatConfig',
            section: 'SPECS',
            label: 'Configuration (BHK)',
            values: list.map((ad) => ad.flatDetail?.flatType || '—')
        },
        {
            key: 'carpetArea',
            section: 'SPECS',
            label: 'Carpet Area',
            values: list.map((ad) => {
                const area = ad.flatDetail?.carpetArea ?? ad.houseDetail?.carpetArea;
                return area ? `${Number(area).toLocaleString('en-IN')} sq.ft` : '—';
            })
        },
        {
            key: 'landArea',
            section: 'SPECS',
            label: 'Plot / Land Area',
            values: list.map((ad) => {
                const area = ad.landDetail?.landArea ?? ad.houseDetail?.landArea;
                return area ? `${Number(area).toLocaleString('en-IN')} sq.ft` : '—';
            })
        },
        {
            key: 'floorInfo',
            section: 'SPECS',
            label: 'Floor / Total Floors',
            values: list.map((ad) => {
                if (ad.flatDetail?.floorNumber != null) {
                    return `Floor ${ad.flatDetail.floorNumber}${ad.flatDetail.buildingRising ? ` (${ad.flatDetail.buildingRising})` : ''}`;
                }
                if (ad.houseDetail?.floors != null) return `${ad.houseDetail.floors} Floors`;
                const commercialFloor = ad.officeDetail?.floorNo ?? ad.shopDetail?.floorNo;
                return commercialFloor != null ? `Floor ${commercialFloor}` : '—';
            })
        },
        {
            key: 'communityLift',
            section: 'SPECS',
            label: 'Community & Lift',
            values: list.map((ad) => {
                if (!ad.flatDetail) return '—';
                const comm = ad.flatDetail.isCommunity ? 'Gated' : 'Standalone';
                const lift = ad.flatDetail.liftAvailable ? 'Lift Yes' : 'No Lift';
                return `${comm} · ${lift}`;
            })
        },
        {
            key: 'parking',
            section: 'SPECS',
            label: 'Parking Slots',
            values: list.map((ad) => {
                const slots = ad.flatDetail?.parkings ?? ad.houseDetail?.noOfParking;
                return slots != null ? `${slots} Slot${slots === 1 ? '' : 's'}` : '—';
            })
        },
        {
            key: 'roadInfo',
            section: 'SPECS',
            label: 'Road Facing & Width',
            values: list.map((ad) => {
                if (!ad.houseDetail) return '—';
                const facing = ad.houseDetail.roadFacing || '';
                const width = ad.houseDetail.roadWidth ? `${ad.houseDetail.roadWidth} ft` : '';
                return [facing, width].filter(Boolean).join(' · ') || '—';
            })
        },
        {
            key: 'furnishing',
            section: 'SPECS',
            label: 'Furnishing Status',
            values: list.map((ad) => ad.officeDetail?.furnishedType || '—')
        },
        {
            key: 'agePossession',
            section: 'SPECS',
            label: 'Age / Possession',
            values: list.map((ad) => {
                if (!ad.flatDetail) return '—';
                const age = ad.flatDetail.propertyAge != null ? `${ad.flatDetail.propertyAge} yrs old` : '';
                const poss = ad.flatDetail.possessionBy ? `By ${formatDateLabel(ad.flatDetail.possessionBy)}` : '';
                return [age, poss].filter(Boolean).join(' · ') || '—';
            })
        },
        {
            key: 'amenities',
            section: 'SPECS',
            label: 'Amenities',
            values: list.map((ad) => ad.flatDetail?.amenities?.trim() || '—')
        }
    ];

    return rows.filter((row) => {
        if (row.section === 'SPECS' && row.values.every((v) => v === '—')) {
            return false;
        }
        if (showDifferencesOnly.value && list.length > 1) {
            const uniqueVals = new Set(row.values.map((v) => v.trim().toLowerCase()));
            return uniqueVals.size > 1;
        }
        return true;
    });
});

const loadCompareProperties = async () => {
    isLoading.value = true;
    try {
        if (targetIds.value.length === 0) {
            compareList.value = selectedListings.value.slice(0, MAX_COMPARE_ITEMS);
        } else {
            const fetched = await Promise.all(
                targetIds.value.map(async (id) => {
                    const cached = selectedListings.value.find((item) => item.id === id);
                    if (cached) return cached;
                    try {
                        return await advertisementService.getAdvertisementById(id);
                    } catch {
                        return null;
                    }
                })
            );
            compareList.value = fetched.filter((ad): ad is AdvertisementDetailDTO => ad !== null);
        }

        await Promise.all(
            compareList.value.map(async (ad) => {
                if (coverImageMap.value[ad.id]) return;
                try {
                    const media = await advertisementService.getAdvertisementImages(ad.id);
                    const firstPhoto = media.find((m) => !m.type?.startsWith('video/')) || media.at(0);
                    if (firstPhoto) {
                        const src = buildImageSrc(firstPhoto);
                        if (src) coverImageMap.value[ad.id] = src;
                    }
                } catch {
                    // Ignore missing cover image
                }
            })
        );
    } finally {
        isLoading.value = false;
    }
};

const removePropertyColumn = (ad: AdvertisementDetailDTO) => {
    toggleSelectListing(ad);
    const remainingIds = compareList.value.filter((item) => item.id !== ad.id).map((item) => item.id);
    compareList.value = compareList.value.filter((item) => item.id !== ad.id);
    router.replace({
        path: '/compare',
        query: remainingIds.length > 0 ? { ids: remainingIds.join(',') } : {}
    });
};

const addMoreProperties = () => {
    const savedQuery = sessionStorage.getItem('houseilla_last_listings_query');
    if (savedQuery) {
        try {
            router.push({ path: '/listings', query: JSON.parse(savedQuery) });
            return;
        } catch {
            // Fallback
        }
    }
    router.push('/listings');
};

const enquireSingle = (adId: number) => {
    router.push({ path: '/enquiry', query: { ids: String(adId) } });
};

const enquireAllCompared = () => {
    if (compareList.value.length === 0) return;
    router.push({
        path: '/enquiry',
        query: { ids: compareList.value.map((ad) => ad.id).join(',') }
    });
};
const goBack = () => {
    if (window.history.length > 1) {
        router.back();
    } else {
        addMoreProperties();
    }
};
onMounted(loadCompareProperties);
watch(() => route.query.ids, loadCompareProperties);
</script>

<template>
    <div class="listings-page-shell">
        <div class="listings-inner-container">

            <!-- Top Header Bar with "+ Add Property" Button on Top -->
            <div class="universal-view-header-row" style="flex-wrap: wrap; gap: 14px;">
                <div>
                    <h1 class="universal-view-main-title">
                        Compare Properties ({{ compareList.length }}/{{ MAX_COMPARE_ITEMS }})
                    </h1>
                    <p class="listings-subtitle-text">
                        Side-by-side comparison of price, per sq.ft rate, estimated EMI &amp; property specs
                    </p>
                </div>

                <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <button v-if="compareList.length < MAX_COMPARE_ITEMS" type="button" @click="addMoreProperties"
                        class="compare-top-outline-btn">
                        + Add Property
                    </button>

                    <label v-if="compareList.length >= 2" class="flat-radio-label-node"
                        :class="{ 'is-active-node': showDifferencesOnly }"
                        style="padding: 8px 14px; border-radius: 12px; border: 1.5px solid rgba(128,128,128,0.22);">
                        <input type="checkbox" v-model="showDifferencesOnly" class="hidden-radio-input" />
                        <span class="custom-checkbox-square"></span>
                        <span class="label-caption-string" style="font-size: 12.5px;">Differences Only</span>
                    </label>

                    <button v-if="compareList.length > 0" type="button" @click="enquireAllCompared"
                        class="compare-top-primary-btn">
                        Enquire All ({{ compareList.length }})
                    </button>

                    <button type="button" @click="goBack" class="universal-back-arrow-btn" title="Back">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="19" y1="12" x2="5" y2="12"></line>
                            <polyline points="12 19 5 12 12 5"></polyline>
                        </svg>
                    </button>
                </div>
            </div>

            <!-- Loading State -->
            <div v-if="isLoading" class="listings-status-box">
                Loading properties for comparison...
            </div>

            <!-- Empty State -->
            <div v-else-if="compareList.length === 0" class="listings-status-box">
                <p style="font-weight: 700; margin-bottom: 8px;">No properties selected for comparison.</p>
                <p style="opacity: 0.65; margin-bottom: 16px;">
                    Select up to {{ MAX_COMPARE_ITEMS }} properties from listings to compare them side by side.
                </p>
                <button type="button" @click="addMoreProperties" class="flat-full-width-action-btn"
                    style="max-width: 240px; margin: 0 auto;">
                    <span class="btn-label-text">Browse Properties</span>
                </button>
            </div>

                        <!-- Fixed-250px First Column + Equal Percentage Property Columns -->
            <div v-else class="neomorphic-card-base compare-scroll-container animate-fade-in">
                <table class="compare-matrix-table">
                    <colgroup>
                        <col class="compare-first-col-track" />
                        <col v-for="ad in compareList" :key="`col-${ad.id}`" :style="{ width: propertyColWidth }" />
                    </colgroup>

                    <thead>
                        <tr>
                            <th class="compare-sticky-col compare-corner-cell">
                                <span class="flat-field-top-label">Property Overview</span>
                                <p class="listings-subtitle-text"
                                    style="font-size: 11.5px; margin-top: 6px; line-height: 1.4;">
                                    Equal side-by-side comparison across {{ compareList.length }} selected
                                    {{ compareList.length === 1 ? 'property' : 'properties' }}.
                                </p>
                            </th>

                            <th v-for="ad in compareList" :key="`head-${ad.id}`" class="compare-prop-header-cell">
                                <div class="compare-prop-card">
                                    <div>
                                        <div class="property-cover-frame compare-card-media"
                                            @click="router.push(`/property/${ad.id}`)">
                                            <img v-if="coverImageMap[ad.id]" :src="coverImageMap[ad.id]"
                                                :alt="ad.areaName" class="property-cover-img" />
                                            <div v-else class="property-cover-placeholder">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                                    stroke-width="1.8" class="placeholder-home-svg">
                                                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                                                    <polyline points="9 22 9 12 15 12 15 22"></polyline>
                                                </svg>
                                                <span>{{ formatPropertyType(ad.propertyType) }}</span>
                                            </div>

                                            <span class="purpose-corner-badge">
                                                {{ formatPurposeLabel(ad.purpose) }}
                                            </span>
                                            <span v-if="ad.isVerified === AdvertisementVerificationStatus.VERIFIED"
                                                class="verified-corner-badge">
                                                Verified
                                            </span>
                                            <span v-if="ad.isPremium === AdvertisementPremiumStatus.PREMIUM"
                                                class="premium-corner-badge"
                                                :class="{ 'has-verified-sibling': ad.isVerified === AdvertisementVerificationStatus.VERIFIED }">
                                                Premium
                                            </span>

                                            <button type="button" @click.stop="removePropertyColumn(ad)"
                                                class="card-select-toggle-btn" title="Remove from comparison">
                                                <span style="color: #fff; font-size: 12px; font-weight: 800;">✕</span>
                                            </button>
                                        </div>

                                        <div class="property-price-headline" style="margin-top: 10px;">
                                            {{ formatIndianPrice(ad.price, ad.purpose) }}
                                        </div>

                                        <div class="property-title-line" style="margin-top: 3px; cursor: pointer;"
                                            :title="`${formatPropertyType(ad.propertyType)} in ${ad.areaName}`"
                                            @click="router.push(`/property/${ad.id}`)">
                                            {{ formatPropertyType(ad.propertyType) }} in {{ ad.areaName }}
                                        </div>

                                        <div class="property-address-subline line-clamp-1" style="margin-top: 2px;">
                                            {{ ad.district || ad.areaName }}<span v-if="ad.pincode"> · {{ ad.pincode
                                                }}</span>
                                        </div>
                                    </div>

                                    <div style="display: flex; gap: 8px; margin-top: 12px;">
                                        <button type="button" @click="router.push(`/property/${ad.id}`)"
                                            class="compare-mini-outline-btn">
                                            Details
                                        </button>
                                        <button type="button" @click="enquireSingle(ad.id)"
                                            class="compare-mini-solid-btn">
                                            Enquire
                                        </button>
                                    </div>
                                </div>
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr v-for="row in allComparisonRows" :key="row.key" class="compare-data-row">
                            <td class="compare-sticky-col compare-attr-label-cell">
                                {{ row.label }}
                            </td>

                            <td v-for="(val, idx) in row.values" :key="`${row.key}-${idx}`" class="compare-value-cell">
                                <span :class="{ 'is-highlight-val': Boolean(row.badges?.[idx]) }">
                                    {{ val }}
                                </span>
                                <span v-if="row.badges?.[idx]" class="filter-chip-pill compare-best-badge">
                                    {{ row.badges[idx] }}
                                </span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

        </div>
    </div>
</template>


<style scoped>
.compare-top-outline-btn {
    height: 40px;
    padding: 0 16px;
    border-radius: 12px;
    border: 1.5px solid var(--text-color);
    background: transparent;
    color: var(--text-color);
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    transition: var(--transition-smooth);
}

.compare-top-outline-btn:hover {
    border-color: var(--accent-color);
    color: var(--accent-color);
}

.compare-top-primary-btn {
    height: 40px;
    padding: 0 18px;
    border-radius: 12px;
    border: none;
    background-color: var(--accent-color);
    color: #ffffff;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    transition: var(--transition-smooth);
}

.compare-top-primary-btn:hover {
    opacity: 0.92;
}

.compare-scroll-container {
    width: 100%;
    overflow-x: auto;
    border-radius: 16px;
}

.compare-matrix-table {
    width: 100%;
    min-width: 920px;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
    text-align: left;
}

.compare-first-col-track {
    width: 250px;
}

.compare-sticky-col {
    position: sticky;
    left: 0;
    z-index: 5;
    width: 250px;
    background-color: var(--bg-color);
    border-right: 1px solid rgba(128, 128, 128, 0.16);
}

.compare-corner-cell {
    padding: 18px 18px;
    vertical-align: top;
    border-bottom: 1px solid rgba(128, 128, 128, 0.16);
}

.compare-prop-header-cell {
    padding: 16px;
    vertical-align: stretch;
    border-bottom: 1px solid rgba(128, 128, 128, 0.16);
    border-right: 1px solid rgba(128, 128, 128, 0.08);
}

.compare-prop-card {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
}

.compare-card-media {
    height: 140px;
    border-radius: 12px;
    cursor: pointer;
}

.compare-mini-outline-btn {
    flex: 1;
    height: 36px;
    border-radius: 10px;
    border: 1.5px solid var(--text-color);
    background: transparent;
    color: var(--text-color);
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: var(--transition-smooth);
}

.compare-mini-outline-btn:hover {
    border-color: var(--accent-color);
    color: var(--accent-color);
}

.compare-mini-solid-btn {
    flex: 1;
    height: 36px;
    border-radius: 10px;
    border: none;
    background-color: var(--accent-color);
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 800;
    cursor: pointer;
    transition: var(--transition-smooth);
}

.compare-mini-solid-btn:hover {
    opacity: 0.92;
}

.compare-attr-label-cell {
    padding: 13px 18px;
    font-size: 13px;
    font-weight: 700;
    color: var(--text-color);
    opacity: 0.82;
    border-bottom: 1px solid rgba(128, 128, 128, 0.12);
}

.compare-value-cell {
    padding: 13px 16px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-color);
    border-bottom: 1px solid rgba(128, 128, 128, 0.12);
    border-right: 1px solid rgba(128, 128, 128, 0.08);
    vertical-align: middle;
    word-break: break-word;
}

.is-highlight-val {
    font-weight: 800;
    color: var(--accent-color);
}

.compare-best-badge {
    margin-left: 6px;
    padding: 2px 8px;
    font-size: 10.5px;
    background-color: rgba(46, 204, 113, 0.16);
    color: #27ae60;
}

@media (max-width: 768px) {
    .compare-first-col-track,
    .compare-sticky-col {
        width: 170px;
    }
}
</style>
