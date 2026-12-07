<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { advertisementService } from '../../../../services/advertisementService';
import type { AdvertisementDetailDTO, AdvertisementImage } from '../../../../models/advertisement';
import {
    AdvertisementPropertyType,
    AdvertisementPurpose
} from '../../../../models/advertisementEnums';
import { usePropertySelection } from '../../../../composables/usePropertySelection';
import PropertyImageSlider from '../../../../components/PropertyImageSlider.vue';
import UniversalMapModal from '../../../../components/map/UniversalMapModal.vue';

const route = useRoute();
const router = useRouter();
const { isSelected, toggleSelectListing, getCachedListingById } = usePropertySelection();

const isLoading = ref(true);
const loadError = ref('');
const property = ref<AdvertisementDetailDTO | null>(null);
const mediaList = ref<AdvertisementImage[]>([]);

const propertyId = computed<number>(() => Number(route.params.id) || 0);

// --- Interactive Home Loan EMI Calculator State ---
const downPaymentPercent = ref<number>(20);
const interestRate = ref<number>(8.5);
const loanTenureYears = ref<number>(20);

const isForSale = computed<boolean>(
    () => Number(property.value?.purpose) === AdvertisementPurpose.SALE
);

const emiBreakdown = computed(() => {
    const price = Number(property.value?.price || 0);
    if (!isForSale.value || price <= 0) {
        return {
            downPaymentAmount: 0,
            loanPrincipal: 0,
            monthlyEmi: 0,
            totalInterest: 0,
            totalPayable: 0
        };
    }

    const dpPct = Math.min(Math.max(Number(downPaymentPercent.value) || 0, 0), 90);
    const rate = Math.max(Number(interestRate.value) || 0, 0.1);
    const years = Math.min(Math.max(Number(loanTenureYears.value) || 1, 1), 30);

    const downPaymentAmount = Math.round((price * dpPct) / 100);
    const loanPrincipal = Math.max(price - downPaymentAmount, 0);
    const monthlyRate = rate / 12 / 100;
    const months = years * 12;

    if (loanPrincipal === 0) {
        return {
            downPaymentAmount,
            loanPrincipal: 0,
            monthlyEmi: 0,
            totalInterest: 0,
            totalPayable: 0
        };
    }

    const factor = Math.pow(1 + monthlyRate, months);
    const monthlyEmi = Math.round((loanPrincipal * monthlyRate * factor) / (factor - 1));
    const totalPayable = monthlyEmi * months;
    const totalInterest = Math.max(totalPayable - loanPrincipal, 0);

    return {
        downPaymentAmount,
        loanPrincipal,
        monthlyEmi,
        totalInterest,
        totalPayable
    };
});

// --- Free Leaflet + OpenStreetMap + Photon Geocoding ---
const DEFAULT_LAT = 22.5726;
const DEFAULT_LNG = 88.3639;
const resolvedCoords = ref<{ lat: number; lng: number }>({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });
const isFullMapOpen = ref(false);
let inlineMap: L.Map | null = null;
let inlineMarker: L.Marker | null = null;

const westBengalBounds = L.latLngBounds(
    L.latLng(21.3, 85.8),
    L.latLng(27.4, 89.9)
);

const locationSearchText = computed<string>(() => {
    const p = property.value;
    if (!p) return 'Kolkata, West Bengal';
    return [p.areaName, p.district, p.pincode, 'West Bengal, India'].filter(Boolean).join(', ');
});
const resolvePropertyCoordinates = async () => {
    const p = property.value;
    if (!p) return;

    const lat = Number(p.latitude);
    const lng = Number(p.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
        resolvedCoords.value = { lat, lng };
        return;
    }

    const queries = [
        [p.areaName, p.district, p.pincode, 'West Bengal'].filter(Boolean).join(', '),
        p.pincode ? `${p.pincode}, West Bengal, India` : ''
    ].filter(Boolean);

    for (const q of queries) {
        try {
            const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${DEFAULT_LAT}&lon=${DEFAULT_LNG}&limit=1`;
            const res = await fetch(url);
            const data = await res.json();
            const coords = data?.features?.at(0)?.geometry?.coordinates;
            if (Array.isArray(coords) && coords.length === 2) {
                resolvedCoords.value = {
                    lat: parseFloat(Number(coords[1]).toFixed(6)),
                    lng: parseFloat(Number(coords[0]).toFixed(6))
                };
                return;
            }
        } catch {
            // Try next fallback query
        }
    }

    resolvedCoords.value = { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
};

const createHouseillaPinIcon = () =>
    L.divIcon({
        className: 'custom-houseilla-marker',
        html: `
          <svg xmlns="http://w3.org" viewBox="0 0 512 512" style="width: 32px; height: 32px; filter: drop-shadow(0px 3px 6px rgba(0,0,0,0.4));">
            <path d="M256 32c-88.22 0-160 68.65-160 153 0 40.17 18.31 93.59 54.42 158.78 29 52.34 62.55 99.67 80 123.22a31.75 31.75 0 0 0 51.22 0c17.42-23.55 51-70.88 80-123.22 35.63-65.19 54.42-121.19 54.42-158.78 0-84.35-71.78-153-160-153zm0 224a64 64 0 1 1 64-64 64.07 64.07 0 0 1-64 64z" fill="#e63946" stroke="#ffffff" stroke-width="14" stroke-linejoin="round"/>
            <circle cx="256" cy="192" r="44" fill="#ffffff" />
          </svg>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32]
    });

const renderInlineLeafletMap = () => {
    const container = document.getElementById('property-detail-leaflet-map');
    if (!container) return;

    const { lat, lng } = resolvedCoords.value;
    const pinIcon = createHouseillaPinIcon();

    if (inlineMap) {
        inlineMap.setView([lat, lng], 14);
        inlineMarker?.setLatLng([lat, lng]);
        inlineMap.invalidateSize();
        return;
    }

    inlineMap = L.map(container, {
        center: [lat, lng],
        zoom: 14,
        minZoom: 7,
        maxBounds: westBengalBounds,
        maxBoundsViscosity: 1.0,
        zoomControl: false,
        scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(inlineMap);

    inlineMarker = L.marker([lat, lng], {
        icon: pinIcon,
        draggable: false
    }).addTo(inlineMap);
};

const destroyInlineMap = () => {
    if (inlineMap) {
        inlineMap.remove();
        inlineMap = null;
        inlineMarker = null;
    }
};

// --- Advertiser Initials (Privacy-Safe: Name only) ---
const advertiserInitials = computed<string>(() => {
    const name = (property.value?.advertiserName || 'H').trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        const first = parts[0]?.[0] || '';
        const last = parts[parts.length - 1]?.[0] || '';
        return `${first}${last}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
});

// --- Formatters ---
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
        default: return '';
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

const formatCompactRupees = (amount: number): string => {
    const val = Number(amount || 0);
    if (val >= 10000000) {
        return `₹${(val / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    }
    if (val >= 100000) {
        return `₹${(val / 100000).toFixed(2).replace(/\.00$/, '')} Lakh`;
    }
    return `₹${val.toLocaleString('en-IN')}`;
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

const formattedPostedDate = computed<string>(() => formatDateLabel(property.value?.createDate));
// Dynamic property-type specifications
const propertySpecs = computed<Array<{ label: string; value: string }>>(() => {
    const ad = property.value;
    if (!ad) return [];
    const type = Number(ad.propertyType);

    if (type === AdvertisementPropertyType.FLAT && ad.flatDetail) {
        const d = ad.flatDetail;
        return [
            { label: 'Configuration', value: d.flatType || '—' },
            { label: 'Carpet Area', value: d.carpetArea ? `${d.carpetArea.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Bathrooms', value: d.bathrooms != null ? String(d.bathrooms) : '—' },
            { label: 'Balconies', value: d.balconies != null ? String(d.balconies) : '—' },
            { label: 'Furnishing Status', value: d.furnishingStatus || '—' },
            { label: 'Entrance Facing', value: d.facing || '—' },
            {
                label: 'Floor & Building',
                value: `${d.floorNumber != null ? `Floor ${d.floorNumber}` : '—'}${d.buildingRising ? ` (${d.buildingRising})` : ''}`
            },
            { label: 'Community Type', value: d.isCommunity ? 'Gated Community' : 'Standalone Building' },
            { label: 'Lift Available', value: d.liftAvailable ? 'Yes' : 'No' },
            { label: 'Parking Slots', value: String(d.parkings ?? 0) },
            { label: 'Possession By', value: formatDateLabel(d.possessionBy) },
            { label: 'Property Age', value: d.propertyAge != null ? `${d.propertyAge} yrs` : '—' }
        ];
    }

    if (type === AdvertisementPropertyType.HOUSE && ad.houseDetail) {
        const d = ad.houseDetail;
        return [
            { label: 'Bedrooms', value: d.bedrooms != null ? `${d.bedrooms} BHK` : '—' },
            { label: 'Bathrooms', value: d.bathrooms != null ? String(d.bathrooms) : '—' },
            { label: 'Land Area', value: d.landArea ? `${d.landArea.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Carpet Area', value: d.carpetArea ? `${d.carpetArea.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Total Floors', value: d.floors != null ? String(d.floors) : '—' },
            { label: 'Furnishing Status', value: d.furnishingStatus || '—' },
            { label: 'Parking Slots', value: String(d.noOfParking ?? 0) },
            { label: 'Road Facing', value: d.roadFacing || '—' },
            { label: 'Road Width', value: d.roadWidth ? `${d.roadWidth} ft` : '—' },
            { label: 'Property Age', value: d.propertyAge != null ? `${d.propertyAge} yrs` : '—' }
        ];
    }

    if (
        (type === AdvertisementPropertyType.PRIVATE_LAND ||
            type === AdvertisementPropertyType.COMMERCIAL_LAND) &&
        ad.landDetail
    ) {
        const d = ad.landDetail;
        return [
            { label: 'Total Land Area', value: d.landArea ? `${d.landArea.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Land Classification', value: d.landType || '—' },
            { label: 'Road Facing', value: d.roadFacing || '—' },
            { label: 'Road Width', value: d.roadWidth ? `${d.roadWidth} ft` : '—' },
            { label: 'Boundary Wall', value: d.boundaryWall == null ? '—' : d.boundaryWall ? 'Yes' : 'No' },
            { label: 'Corner Plot', value: d.cornerPlot == null ? '—' : d.cornerPlot ? 'Yes' : 'No' }
        ];
    }

    if (type === AdvertisementPropertyType.OFFICE && ad.officeDetail) {
        const d = ad.officeDetail;
        return [
            { label: 'Office Area', value: d.area ? `${d.area.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Floor Number', value: d.floorNo != null ? String(d.floorNo) : '—' },
            { label: 'Furnishing Status', value: d.furnishedType || '—' },
            { label: 'Private Cabins', value: d.cabins != null ? String(d.cabins) : '—' },
            { label: 'Workstations', value: d.workstations != null ? String(d.workstations) : '—' },
            { label: 'Private Washroom', value: d.washroomAvailable == null ? '—' : d.washroomAvailable ? 'Yes' : 'No' },
            { label: 'Dry Pantry', value: d.pantryAvailable == null ? '—' : d.pantryAvailable ? 'Yes' : 'No' },
            { label: 'Parking Slots', value: d.parkings != null ? String(d.parkings) : '—' }
        ];
    }

    if (type === AdvertisementPropertyType.SHOP && ad.shopDetail) {
        const d = ad.shopDetail;
        return [
            { label: 'Shop Area', value: d.area ? `${d.area.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Floor Number', value: d.floorNo != null ? (d.floorNo === 0 ? 'Ground (0)' : `Floor ${d.floorNo}`) : '—' },
            { label: 'Main Road Facing', value: d.mainRoadFacing == null ? '—' : d.mainRoadFacing ? 'Yes' : 'No' },
            { label: 'Frontage Width', value: d.frontageWidth ? `${d.frontageWidth} ft` : '—' },
            { label: 'Washroom', value: d.washroomAvailable == null ? '—' : d.washroomAvailable ? 'Yes' : 'No' }
        ];
    }

    if (type === AdvertisementPropertyType.WAREHOUSE && ad.warehouseDetail) {
        const d = ad.warehouseDetail;
        return [
            { label: 'Warehouse Area', value: d.area ? `${d.area.toLocaleString('en-IN')} sq.ft` : '—' },
            { label: 'Roof / Structure', value: d.roofType || '—' },
            { label: 'Ceiling Height', value: d.ceilingHeight ? `${d.ceilingHeight} ft` : '—' },
            { label: 'Loading Dock', value: d.loadingDock == null ? '—' : d.loadingDock ? 'Available' : 'No' },
            { label: '3-Phase Power', value: d.threePhasePower == null ? '—' : d.threePhasePower ? 'Available' : 'No' },
            { label: 'Upgradeable / Expandable', value: d.upgradeable == null ? '—' : d.upgradeable ? 'Yes' : 'No' }
        ];
    }

    return [];
});


const amenityTags = computed<string[]>(() => {
    const raw = property.value?.flatDetail?.amenities || '';
    if (!raw.trim()) return [];
    return raw.split(',').map((item) => item.trim()).filter(Boolean);
});

const loadPropertyDetails = async () => {
    if (!propertyId.value) {
        loadError.value = 'Invalid property ID.';
        isLoading.value = false;
        return;
    }

    destroyInlineMap();
    isLoading.value = true;
    loadError.value = '';

    try {
        const cachedAd = getCachedListingById(propertyId.value);
        const [ad, media] = await Promise.all([
            cachedAd
                ? Promise.resolve(cachedAd)
                : advertisementService.getAdvertisementById(propertyId.value),
            advertisementService.getAdvertisementImages(propertyId.value).catch(() => [])
        ]);

        property.value = ad;
        mediaList.value = media.length > 0 ? media : (ad.coverImage ? [ad.coverImage] : []);
        await resolvePropertyCoordinates();
    } catch (err) {
        console.error('Failed to load property details:', err);
        loadError.value = 'Unable to load this property. It may have been removed.';
    } finally {
        isLoading.value = false;
        if (property.value) {
            await nextTick();
            renderInlineLeafletMap();
        }
    }
};

const enquireNow = () => {
    if (!property.value) return;
    router.push({
        path: '/enquiry',
        query: { ids: String(property.value.id) }
    });
};

const goBack = () => {
    if (window.history.length > 1) {
        router.back();
    } else {
        router.push('/listings');
    }
};

onMounted(loadPropertyDetails);
onUnmounted(destroyInlineMap);
watch(() => route.params.id, loadPropertyDetails);
</script>

<template>
    <div class="listings-page-shell">
        <div class="listings-inner-container" style="max-width: 1080px;">

            <!-- Header -->
            <div class="universal-view-header-row">
                <div>
                    <h1 class="universal-view-main-title">
                        {{
                            isLoading
                                ? 'Loading Property...'
                                : property
                                  ? `${formatPropertyType(property.propertyType)} in ${property.areaName}`
                                  : 'Property Details'
                        }}
                    </h1>
                    <p v-if="property" class="listings-subtitle-text">
                        Listing #{{ property.id }} · {{ formatPurposeLabel(property.purpose) }}
                        <span v-if="property.isPremium === 1"> · Premium Listing</span>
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

            <!-- Loading / Error -->
            <div v-if="isLoading" class="listings-status-box">
                Loading property details from HouseiLLA...
            </div>

            <div v-else-if="loadError || !property" class="listings-status-box is-error-box">
                <p style="margin-bottom: 16px;">{{ loadError || 'Property not found.' }}</p>
                <button type="button" @click="router.push('/listings')" class="flat-full-width-action-btn"
                    style="max-width: 240px; margin: 0 auto;">
                    <span class="btn-label-text">Back to Listings</span>
                </button>
            </div>

            <!-- Main Property Content -->
            <div v-else class="vertical-stack-form animate-fade-in">

                <!-- 1. Reusable Uncropped Image Slider Card -->
                <div class="neomorphic-card-base" style="padding: 18px; border-radius: 16px;">
                    <PropertyImageSlider
                        :media="mediaList"
                        :alt-text="`${formatPropertyType(property.propertyType)} in ${property.areaName}`"
                        height="420px"
                        fit-mode="contain"
                        :show-thumbnails="true"
                        :placeholder-label="`No Photos for This ${formatPropertyType(property.propertyType)}`"
                    />
                </div>

                <!-- 2. Price & Primary Action Bar -->
                <div class="neomorphic-card-base"
                    style="padding: 24px; border-radius: 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;">
                    <div>
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                            <span class="filter-chip-pill">{{ formatPurposeLabel(property.purpose) }}</span>
                            <span class="filter-chip-pill">{{ formatPropertyType(property.propertyType) }}</span>
                            <span v-if="property.isPremium === 1"
                                style="padding: 4px 10px; border-radius: 20px; font-size: 11.5px; font-weight: 800; background: #ffd71a; color: #1a222d;">
                                Premium
                            </span>
                        </div>

                        <div style="font-size: 28px; font-weight: 800; color: var(--accent-color);">
                            {{ formatIndianPrice(property.price, property.purpose) }}
                        </div>

                        <div style="font-size: 13.5px; font-weight: 600; opacity: 0.72; margin-top: 4px;">
                            <span v-if="property.propertyNumber">#{{ property.propertyNumber }}, </span>
                            {{ property.addressLine1 }}<span v-if="property.addressLine2">, {{ property.addressLine2 }}</span>,
                            {{ property.areaName }}<span v-if="property.district">, {{ property.district }}</span>
                            <span v-if="property.pincode"> - {{ property.pincode }}</span>
                        </div>
                    </div>

                    <div style="display: flex; flex-wrap: wrap; gap: 12px;">
                        <button type="button"
                            @click="toggleSelectListing(property)"
                            style="height: 46px; padding: 0 20px; border-radius: 12px; font-size: 13.5px; font-weight: 700; cursor: pointer; border: 1.5px solid var(--text-color); background: transparent; color: var(--text-color);">
                            {{ isSelected(property.id) ? '✓ Selected' : '+ Select' }}
                        </button>

                        <button type="button"
                            @click="enquireNow"
                            style="height: 46px; padding: 0 24px; border-radius: 12px; font-size: 13.5px; font-weight: 800; cursor: pointer; border: none; background: var(--accent-color); color: #ffffff;">
                            Enquire Now
                        </button>
                    </div>
                </div>
                <!-- 3. Type-Specific Property Specifications Card -->
                <div v-if="propertySpecs.length > 0" class="neomorphic-card-base"
                    style="padding: 24px; border-radius: 16px;">
                    <h2 style="font-size: 16px; font-weight: 800; margin-bottom: 14px;">
                        {{ formatPropertyType(property.propertyType) }} Specifications
                    </h2>
                    <div class="tiles-three-col-grid">
                        <div v-for="spec in propertySpecs" :key="spec.label"
                            style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">{{ spec.label }}</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">{{ spec.value }}</div>
                        </div>
                    </div>

                    <div v-if="amenityTags.length > 0" style="margin-top: 16px;">
                        <div class="flat-field-top-label" style="margin-bottom: 8px;">Amenities</div>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                            <span v-for="tag in amenityTags" :key="tag" class="filter-chip-pill">
                                {{ tag }}
                            </span>
                        </div>
                    </div>

                    <div v-if="property.landDetail?.description" style="margin-top: 16px;">
                        <div class="flat-field-top-label">Land Highlights</div>
                        <p style="font-size: 13.5px; line-height: 1.55; opacity: 0.85; margin-top: 4px;">
                            {{ property.landDetail.description }}
                        </p>
                    </div>
                </div>

                <!-- 4. Base Property Overview Grid -->
                <div class="neomorphic-card-base" style="padding: 24px; border-radius: 16px;">
                    <h2 style="font-size: 16px; font-weight: 800; margin-bottom: 14px;">
                        Property Overview
                    </h2>
                    <div class="tiles-three-col-grid">
                        <div style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Property Type</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">
                                {{ formatPropertyType(property.propertyType) }}
                            </div>
                        </div>

                        <div style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Listing Purpose</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">
                                {{ formatPurposeLabel(property.purpose) }}
                            </div>
                        </div>

                        <div style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Locality / Area</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">
                                {{ property.areaName || '—' }}
                            </div>
                        </div>

                        <div style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">District &amp; PIN</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">
                                {{ property.district || '—' }}<span v-if="property.pincode"> ({{ property.pincode }})</span>
                            </div>
                        </div>

                        <div style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Property / Plot No.</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">
                                {{ property.propertyNumber || '—' }}
                            </div>
                        </div>

                        <div style="padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Listed On</div>
                            <div style="font-size: 14px; font-weight: 700; margin-top: 3px;">
                                {{ formattedPostedDate }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 5. Description Card -->
                <div class="neomorphic-card-base" style="padding: 24px; border-radius: 16px;">
                    <h2 style="font-size: 16px; font-weight: 800; margin-bottom: 10px;">
                        About This Property
                    </h2>
                    <p style="font-size: 14px; line-height: 1.65; opacity: 0.85; white-space: pre-line;">
                        {{ property.description || 'Verified listing on HouseiLLA.' }}
                    </p>
                </div>
                <!-- 6. Free OpenStreetMap + Leaflet Location Card -->
                <div class="neomorphic-card-base" style="padding: 24px; border-radius: 16px;">
                    <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px;">
                        <div>
                            <h2 style="font-size: 16px; font-weight: 800; margin: 0;">
                                Location &amp; Neighbourhood Map
                            </h2>
                            <p class="listings-subtitle-text" style="margin-top: 3px;">
                                {{ locationSearchText }}
                            </p>
                        </div>

                        <button type="button" @click="isFullMapOpen = true"
                            class="filter-chip-pill" style="cursor: pointer; padding: 7px 14px; border: none;">
                            Expand Full Map ↗
                        </button>
                    </div>

                    <div id="property-detail-leaflet-map" class="houseilla-inline-map-frame"></div>
                </div>

                <UniversalMapModal
                    :isOpen="isFullMapOpen"
                    :latitude="resolvedCoords.lat"
                    :longitude="resolvedCoords.lng"
                    :readOnly="true"
                    @close="isFullMapOpen = false"
                />

                <!-- 7. Interactive Home Loan EMI Calculator (Shown for Sale Properties) -->
                <div v-if="isForSale" class="neomorphic-card-base" style="padding: 24px; border-radius: 16px;">
                    <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 16px;">
                        <div>
                            <h2 style="font-size: 16px; font-weight: 800; margin: 0;">
                                Home Loan EMI Calculator
                            </h2>
                            <p class="listings-subtitle-text" style="margin-top: 3px;">
                                Estimate monthly EMI based on {{ formatIndianPrice(property.price, property.purpose) }} asking price
                            </p>
                        </div>
                        <span class="filter-chip-pill">
                            Est. EMI: ₹{{ emiBreakdown.monthlyEmi.toLocaleString('en-IN') }} / mo
                        </span>
                    </div>

                    <div class="tiles-three-col-grid" style="margin-bottom: 18px;">
                        <div class="flat-form-field">
                            <div class="flat-field-labeled-stack no-icon">
                                <span class="flat-field-top-label">Down Payment ({{ downPaymentPercent }}%)</span>
                                <input type="number" min="0" max="90" step="5"
                                    v-model.number="downPaymentPercent" class="flat-raw-input" />
                            </div>
                        </div>

                        <div class="flat-form-field">
                            <div class="flat-field-labeled-stack no-icon">
                                <span class="flat-field-top-label">Interest Rate (% p.a.)</span>
                                <input type="number" min="1" max="20" step="0.1"
                                    v-model.number="interestRate" class="flat-raw-input" />
                            </div>
                        </div>

                        <div class="flat-form-field">
                            <div class="flat-field-labeled-stack no-icon">
                                <span class="flat-field-top-label">Loan Tenure (Years)</span>
                                <input type="number" min="1" max="30" step="1"
                                    v-model.number="loanTenureYears" class="flat-raw-input" />
                            </div>
                        </div>
                    </div>

                    <div class="tiles-four-col-grid">
                        <div style="padding: 14px; border-radius: 12px; border: 1.5px solid var(--accent-color);">
                            <div class="flat-field-top-label">Monthly EMI</div>
                            <div style="font-size: 18px; font-weight: 800; color: var(--accent-color); margin-top: 4px;">
                                ₹{{ emiBreakdown.monthlyEmi.toLocaleString('en-IN') }}
                            </div>
                        </div>

                        <div style="padding: 14px; border-radius: 12px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Down Payment ({{ downPaymentPercent }}%)</div>
                            <div style="font-size: 15px; font-weight: 800; margin-top: 4px;">
                                {{ formatCompactRupees(emiBreakdown.downPaymentAmount) }}
                            </div>
                        </div>

                        <div style="padding: 14px; border-radius: 12px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Loan Principal</div>
                            <div style="font-size: 15px; font-weight: 800; margin-top: 4px;">
                                {{ formatCompactRupees(emiBreakdown.loanPrincipal) }}
                            </div>
                        </div>

                        <div style="padding: 14px; border-radius: 12px; border: 1px solid rgba(128,128,128,0.16);">
                            <div class="flat-field-top-label">Total Interest ({{ loanTenureYears }} yrs)</div>
                            <div style="font-size: 15px; font-weight: 800; margin-top: 4px;">
                                {{ formatCompactRupees(emiBreakdown.totalInterest) }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 8. Privacy-Safe Advertiser Info Card (Zero phone/email shown) -->
                <div class="neomorphic-card-base"
                    style="padding: 24px; border-radius: 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;">
                    <div style="display: flex; align-items: center; gap: 14px;">
                        <div class="tile-icon-avatar" style="width: 48px; height: 48px; border-radius: 50%; font-size: 16px; font-weight: 800;">
                            {{ advertiserInitials }}
                        </div>

                        <div>
                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                <span style="font-size: 16px; font-weight: 800;">
                                    {{ property.advertiserName || 'HouseiLLA Verified Advertiser' }}
                                </span>
                                <span class="filter-chip-pill">Verified Advertiser</span>
                            </div>

                            <p class="listings-subtitle-text" style="margin-top: 4px;">
                                Contact details shared securely after OTP verification
                            </p>
                        </div>
                    </div>

                    <button type="button" @click="enquireNow"
                        style="height: 44px; padding: 0 22px; border-radius: 12px; border: none; background: var(--accent-color); color: #ffffff; font-size: 13.5px; font-weight: 800; cursor: pointer;">
                        Send OTP-Verified Enquiry
                    </button>
                </div>

            </div>
        </div>
    </div>
</template>
