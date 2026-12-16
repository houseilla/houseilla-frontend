<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '@/services/advertisementService';
import { AdvertisementPropertyType } from '@/models/advertisementEnums';
import {
    SessionKey,
    LAND_AREA_UNIT_OPTIONS,
    LAND_OWNERSHIP_OPTIONS,
    PRIVATE_LAND_TYPE_OPTIONS,
    COMMERCIAL_LAND_TYPE_OPTIONS,
    ROAD_FACING_OPTIONS,
    ROAD_WIDTH_UNIT_OPTIONS
} from '@/models/propertyOptions';
import { toSqFt, decomposeAreaFromSqFt } from '@/utils/propertyFormatters';
import type { Advertisement, LandDetail } from '@/models/advertisement';
import AreaUnitInput from '@/components/forms/AreaUnitInput.vue';
import FormSubmitSection from '@/components/forms/FormSubmitSection.vue';

const emit = defineEmits<{
    (e: 'details-completed', payload: LandDetail): void;
}>();

const advertisementId = ref<number>(0);
const propertyType = ref<number | null>(null);
const landDetailId = ref<number>(0);

const localLandType = ref<string>('');
const localOwnershipType = ref<string>('Freehold');
const localAreaValue = ref<number | null>(null);
const localAreaUnit = ref<number>(1);
const roadWidthUnitMultiplier = ref<number>(1);
const localRoadWidthSlider = ref<number>(0);
const localRoadFacing = ref<string>('');
const localBoundaryWall = ref<boolean>(false);
const localCornerPlot = ref<boolean>(false);
const localDescription = ref<string>('');

const validationError = ref<boolean>(false);
const errorMessage = ref<string>('');
const isSubmitting = ref<boolean>(false);

const availableLandTypeOptions = computed<string[]>(() =>
    propertyType.value === AdvertisementPropertyType.COMMERCIAL_LAND
        ? COMMERCIAL_LAND_TYPE_OPTIONS
        : PRIVATE_LAND_TYPE_OPTIONS
);

const activeRoadWidthUnit = computed(() =>
    ROAD_WIDTH_UNIT_OPTIONS.find((u) => u.multiplierToFt === roadWidthUnitMultiplier.value) ||
    ROAD_WIDTH_UNIT_OPTIONS[0]!
);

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
    return cfg.multiplierToFt === 1
        ? `${localRoadWidthSlider.value} ft`
        : `${localRoadWidthSlider.value} m (${computedRoadWidthFt.value} ft)`;
});

const handleRoadWidthUnitChange = () => {
    localRoadWidthSlider.value = activeRoadWidthUnit.value.min;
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
            localOwnershipType.value = parsedDetails.ownershipType || 'Freehold';
            localRoadFacing.value = parsedDetails.roadFacing || '';
            localBoundaryWall.value = Boolean(parsedDetails.boundaryWall);
            localCornerPlot.value = Boolean(parsedDetails.cornerPlot);
            localDescription.value = parsedDetails.description || '';

            const decomposed = decomposeAreaFromSqFt(parsedDetails.landArea);
            if (decomposed) {
                localAreaUnit.value = decomposed.unit;
                localAreaValue.value = decomposed.value;
            }
            if (parsedDetails.roadWidth && parsedDetails.roadWidth > 0) {
                roadWidthUnitMultiplier.value = 1;
                localRoadWidthSlider.value = Math.min(parsedDetails.roadWidth, 100);
            }
        }
    }
});

const computedTotalSqFt = computed<number>(() => toSqFt(localAreaValue.value, localAreaUnit.value));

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
        ownershipType: localOwnershipType.value || 'Freehold',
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

        <div>
            <span class="flat-section-caption-label">Ownership Type</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label v-for="own in LAND_OWNERSHIP_OPTIONS" :key="own" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localOwnershipType === own }">
                    <input type="radio" name="landOwnershipGroup" :value="own" v-model="localOwnershipType"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ own }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <AreaUnitInput
            v-model="localAreaValue"
            v-model:unit-multiplier="localAreaUnit"
            :unit-options="LAND_AREA_UNIT_OPTIONS"
            label="Total Plot / Land Area"
            readout-prefix="Standardized Area"
            placeholder="e.g. 5"
            :invalid="validationError && (!localAreaValue || localAreaValue <= 0)"
        />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="vertical-input-group">
            <div class="split-field-flex-wrapper">
                <div class="split-primary-flex-cell">
                    <div class="flex-between-row" style="margin-bottom: 10px;">
                        <span class="flat-section-caption-label" style="margin-bottom: 0;">Approach Road Width</span>
                        <span class="live-conversion-readout" style="font-weight: 800;">{{ roadWidthReadout }}</span>
                    </div>

                    <div class="dual-range-slider-wrapper">
                        <div class="dual-range-track-bg"></div>
                        <div class="dual-range-track-fill" :style="{ left: '0%', width: `${roadWidthPercent}%` }"></div>
                        <input type="range" class="dual-range-input" :min="activeRoadWidthUnit.min"
                            :max="activeRoadWidthUnit.max" :step="activeRoadWidthUnit.step" style="z-index: 3;"
                            v-model.number="localRoadWidthSlider" />
                    </div>

                    <div class="flex-between-row" style="margin-top: 6px;">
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

        <div class="two-col-field-row">
            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Road Facing (Optional)</span>
                    <select class="flat-raw-select" v-model="localRoadFacing">
                        <option value="">Not Specified</option>
                        <option v-for="dir in ROAD_FACING_OPTIONS" :key="dir" :value="dir">{{ dir }}</option>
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

        <div class="flat-textarea-container">
            <span class="flat-textarea-header-label">Additional Land Details (Optional)</span>
            <textarea class="flat-raw-textarea"
                placeholder="Mutation status, land conversion certificate, nearby landmarks, or soil notes..."
                v-model="localDescription" maxlength="1000"></textarea>
            <span class="textarea-character-counter">{{ localDescription.length }} / 1000</span>
        </div>

        <FormSubmitSection :validation-error="validationError" :error-message="errorMessage"
            :is-submitting="isSubmitting" submitting-label="Saving Land Specifications..."
            @submit="handleSaveLandDetails" />
    </div>
</template>
