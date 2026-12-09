<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '../../../../../services/advertisementService';
import { AdvertisementPropertyType } from '../../../../../models/advertisementEnums';
import {
    SessionKey,
    LAND_AREA_UNIT_OPTIONS,
    PRIVATE_LAND_TYPE_OPTIONS,
    COMMERCIAL_LAND_TYPE_OPTIONS,
    ROAD_FACING_OPTIONS,
    ROAD_WIDTH_UNIT_OPTIONS
} from '../../../../../models/propertyOptions';
import type { Advertisement, LandDetail } from '../../../../../models/advertisement';

const emit = defineEmits<{
    (e: 'details-completed', payload: LandDetail): void;
}>();

const advertisementId = ref<number>(0);
const propertyType = ref<number | null>(null);
const landDetailId = ref<number>(0);

const localLandType = ref<string>('');
const localAreaValue = ref<number | null>(null);
const localAreaUnit = ref<number>(1);

const roadWidthUnitMultiplier = ref<number>(1); // 1 = ft, 3.28084 = meter
const localRoadWidthSlider = ref<number>(0);

const localRoadFacing = ref<string>('');
const localBoundaryWall = ref<boolean>(false);
const localCornerPlot = ref<boolean>(false);
const localDescription = ref<string>('');

const validationError = ref<boolean>(false);
const errorMessage = ref<string>('');
const isSubmitting = ref<boolean>(false);

const availableLandTypeOptions = computed<string[]>(() => {
    if (propertyType.value === AdvertisementPropertyType.COMMERCIAL_LAND) {
        return COMMERCIAL_LAND_TYPE_OPTIONS;
    }
    return PRIVATE_LAND_TYPE_OPTIONS;
});

const activeRoadWidthUnit = computed(() => {
    return (
        ROAD_WIDTH_UNIT_OPTIONS.find((u) => u.multiplierToFt === roadWidthUnitMultiplier.value) ||
        ROAD_WIDTH_UNIT_OPTIONS[0]!
    );
});

const computedRoadWidthFt = computed<number | undefined>(() => {
    if (!localRoadWidthSlider.value || localRoadWidthSlider.value <= 0) return undefined;
    return Math.round(localRoadWidthSlider.value * activeRoadWidthUnit.value.multiplierToFt);
});

const roadWidthPercent = computed<number>(() => {
    const cfg = activeRoadWidthUnit.value;
    return ((localRoadWidthSlider.value - cfg.min) / (cfg.max - cfg.min)) * 100;
});

const roadWidthReadout = computed<string>(() => {
    if (!localRoadWidthSlider.value || localRoadWidthSlider.value <= 0) return 'Not specified';
    const cfg = activeRoadWidthUnit.value;
    if (cfg.multiplierToFt === 1) {
        return `${localRoadWidthSlider.value} ft`;
    }
    return `${localRoadWidthSlider.value} m (${computedRoadWidthFt.value} ft)`;
});

const handleRoadWidthUnitChange = () => {
    const cfg = activeRoadWidthUnit.value;
    localRoadWidthSlider.value = cfg.min;
};

const hydrateAreaFromSqFt = (totalSqFt: number) => {
    if (!totalSqFt || totalSqFt <= 0) return;

    if (totalSqFt % 43560 === 0) {
        localAreaUnit.value = 43560;
        localAreaValue.value = totalSqFt / 43560;
    } else if (totalSqFt % 14400 === 0) {
        localAreaUnit.value = 14400;
        localAreaValue.value = totalSqFt / 14400;
    } else if (totalSqFt % 720 === 0) {
        localAreaUnit.value = 720;
        localAreaValue.value = totalSqFt / 720;
    } else {
        localAreaUnit.value = 1;
        localAreaValue.value = totalSqFt;
    }
};

onMounted(() => {
    const cachedAd = sessionStorage.getItem(SessionKey.ADVERTISEMENT);
    if (cachedAd) {
        const parsedAd: Advertisement = JSON.parse(cachedAd);
        advertisementId.value = parsedAd.id || 0;
        propertyType.value = parsedAd.propertyType !== undefined ? Number(parsedAd.propertyType) : null;
    }

    const cachedDetails = sessionStorage.getItem(SessionKey.PROPERTY_DETAILS);
    if (cachedDetails) {
        const parsedDetails: LandDetail = JSON.parse(cachedDetails);
        if (parsedDetails.advertisementId === advertisementId.value) {
            landDetailId.value = parsedDetails.id || 0;
            localLandType.value = parsedDetails.landType || '';
            localRoadFacing.value = parsedDetails.roadFacing || '';
            localBoundaryWall.value = Boolean(parsedDetails.boundaryWall);
            localCornerPlot.value = Boolean(parsedDetails.cornerPlot);
            localDescription.value = parsedDetails.description || '';
            hydrateAreaFromSqFt(parsedDetails.landArea);

            if (parsedDetails.roadWidth && parsedDetails.roadWidth > 0) {
                roadWidthUnitMultiplier.value = 1;
                localRoadWidthSlider.value = Math.min(parsedDetails.roadWidth, 100);
            }
        }
    }
});

const computedTotalSqFt = computed<number>(() => {
    if (!localAreaValue.value || localAreaValue.value <= 0) return 0;
    return Math.round(localAreaValue.value * localAreaUnit.value);
});

const formattedSqFtReadout = computed<string>(() => {
    const total = computedTotalSqFt.value;
    if (total <= 0) return '';
    return `${total.toLocaleString('en-IN')} Sq. Ft.`;
});

const handleSaveLandDetails = async () => {
    validationError.value = false;
    errorMessage.value = '';

    if (!advertisementId.value) {
        validationError.value = true;
        errorMessage.value = 'Missing valid Advertisement ID. Please save Step 5 first.';
        return;
    }

    if (!localLandType.value) {
        validationError.value = true;
        errorMessage.value = 'Please select a Land Classification.';
        return;
    }

    if (!localAreaValue.value || localAreaValue.value <= 0 || computedTotalSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid plot / land area.';
        return;
    }

    const payload: LandDetail = {
        id: landDetailId.value,
        advertisementId: advertisementId.value,
        landArea: computedTotalSqFt.value,
        landType: localLandType.value,
        roadFacing: localRoadFacing.value || undefined,
        roadWidth: computedRoadWidthFt.value,
        boundaryWall: localBoundaryWall.value,
        cornerPlot: localCornerPlot.value,
        description: localDescription.value.trim()
    };

    isSubmitting.value = true;
    try {
        const savedRecord = await advertisementService.saveLandDetail(payload);
        sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedRecord));
        emit('details-completed', savedRecord);
    } catch (error: any) {
        validationError.value = true;
        errorMessage.value = error.response?.data?.message || 'Failed to save land specifications. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};
</script>
<template>
    <div class="vertical-stack-form animate-fade-in">

        <!-- 1. LAND CLASSIFICATION -->
        <div>
            <span class="flat-section-caption-label">Land Classification</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row"
                :class="{ 'is-invalid-field': validationError && !localLandType }">
                <label v-for="lt in availableLandTypeOptions" :key="lt" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localLandType === lt }">
                    <input type="radio" name="landClassificationGroup" :value="lt" v-model="localLandType"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ lt }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 2. SPLIT LAND AREA INPUT & UNIT SELECTOR -->
        <div class="vertical-input-group">
            <div class="split-field-flex-wrapper">
                <div class="flat-form-field split-primary-flex-cell"
                    :class="{ 'is-invalid-field': validationError && (!localAreaValue || localAreaValue <= 0) }">
                    <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                        <line x1="3" y1="9" x2="21" y2="9"></line>
                        <line x1="9" y1="21" x2="9" y2="9"></line>
                    </svg>
                    <div class="flat-field-labeled-stack">
                        <span class="flat-field-top-label">Total Plot / Land Area</span>
                        <input type="number" class="flat-raw-input" placeholder="e.g. 5"
                            v-model.number="localAreaValue" min="0.01" step="any" />
                    </div>
                </div>

                <div class="flat-form-field split-unit-flex-cell">
                    <div class="flat-field-labeled-stack no-icon">
                        <span class="flat-field-top-label">Unit</span>
                        <select class="flat-raw-select" v-model.number="localAreaUnit">
                            <option v-for="unit in LAND_AREA_UNIT_OPTIONS" :key="unit.multiplier"
                                :value="unit.multiplier">
                                {{ unit.label }}
                            </option>
                        </select>
                    </div>
                    <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        stroke-width="2.5">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </div>
            </div>

            <span v-if="formattedSqFtReadout" class="live-conversion-readout animate-fade-in">
                Standardized Area: <strong>{{ formattedSqFtReadout }}</strong>
            </span>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 3. APPROACH ROAD WIDTH SLIDER WITH FT / METER DROPDOWN -->
        <div class="vertical-input-group">
            <div class="split-field-flex-wrapper">
                <div class="split-primary-flex-cell">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                        <span class="flat-section-caption-label" style="margin-bottom: 0;">Approach Road Width</span>
                        <span class="live-conversion-readout" style="font-weight: 800;">{{ roadWidthReadout }}</span>
                    </div>

                    <div class="dual-range-slider-wrapper">
                        <div class="dual-range-track-bg"></div>
                        <div class="dual-range-track-fill" :style="{ left: '0%', width: `${roadWidthPercent}%` }"></div>
                        <input type="range" class="dual-range-input"
                            :min="activeRoadWidthUnit.min"
                            :max="activeRoadWidthUnit.max"
                            :step="activeRoadWidthUnit.step"
                            style="z-index: 3;"
                            v-model.number="localRoadWidthSlider" />
                    </div>

                    <div style="display: flex; justify-content: space-between; margin-top: 6px;">
                        <span class="tile-sub-caption">{{ activeRoadWidthUnit.min }} {{ activeRoadWidthUnit.label }}</span>
                        <span class="tile-sub-caption">{{ activeRoadWidthUnit.max }} {{ activeRoadWidthUnit.label }}</span>
                    </div>
                </div>

                <div class="flat-form-field split-unit-flex-cell">
                    <div class="flat-field-labeled-stack no-icon">
                        <span class="flat-field-top-label">Unit</span>
                        <select class="flat-raw-select" v-model.number="roadWidthUnitMultiplier"
                            @change="handleRoadWidthUnitChange">
                            <option v-for="u in ROAD_WIDTH_UNIT_OPTIONS" :key="u.label" :value="u.multiplierToFt">
                                {{ u.label }}
                            </option>
                        </select>
                    </div>
                    <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        stroke-width="2.5">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </div>
            </div>
        </div>
        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 4. ROAD FACING & PLOT FEATURES -->
        <div class="two-col-field-row">
            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Road Facing (Optional)</span>
                    <select class="flat-raw-select" v-model="localRoadFacing">
                        <option value="">Not Specified</option>
                        <option v-for="dir in ROAD_FACING_OPTIONS" :key="dir" :value="dir">
                            {{ dir }}
                        </option>
                    </select>
                </div>
                <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2.5">
                    <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
            </div>

            <div class="vertical-input-group">
                <span class="flat-section-caption-label">Plot Features</span>
                <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                    <label class="flat-radio-label-node" :class="{ 'is-active-node': localBoundaryWall }">
                        <input type="checkbox" class="hidden-radio-input" v-model="localBoundaryWall" />
                        <span class="custom-checkbox-square"></span>
                        <span class="label-caption-string">Boundary Wall</span>
                    </label>

                    <label class="flat-radio-label-node" :class="{ 'is-active-node': localCornerPlot }">
                        <input type="checkbox" class="hidden-radio-input" v-model="localCornerPlot" />
                        <span class="custom-checkbox-square"></span>
                        <span class="label-caption-string">Corner Plot</span>
                    </label>
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 5. ADDITIONAL LAND DETAILS (OPTIONAL) -->
        <div class="flat-textarea-container">
            <span class="flat-textarea-header-label">Additional Land Details (Optional)</span>
            <textarea class="flat-raw-textarea"
                placeholder="Mutation status, land conversion certificate, nearby landmarks, or soil notes..."
                v-model="localDescription" maxlength="1000"></textarea>
            <span class="textarea-character-counter">
                {{ localDescription.length }} / 1000
            </span>
        </div>

        <!-- VALIDATION ERROR MESSAGE -->
        <div v-if="validationError" class="filter-vertical-row remove-bottom-gap">
            <span class="flat-error-descriptor-text shake-error-cue">
                {{ errorMessage }}
            </span>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- SUBMIT BUTTON -->
        <div class="flat-btn-row-wrapper">
            <button @click="handleSaveLandDetails" :disabled="isSubmitting" class="flat-full-width-action-btn"
                type="button">
                <svg class="flat-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                    stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="9 11 12 14 22 4"></polyline>
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                </svg>
                <span class="btn-label-text">
                    {{ isSubmitting ? 'Saving Land Specifications...' : 'Save & Proceed to Media' }}
                </span>
            </button>
        </div>

    </div>
</template>
