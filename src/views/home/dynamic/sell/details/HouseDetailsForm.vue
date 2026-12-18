<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '@/services/advertisementService';
import {
    SessionKey,
    LAND_AREA_UNIT_OPTIONS,
    BUILDING_AREA_UNIT_OPTIONS,
    HOUSE_STRUCTURE_OPTIONS,
    ROAD_FACING_OPTIONS,
    ROAD_WIDTH_UNIT_OPTIONS,
    RESIDENTIAL_FURNISHED_OPTIONS
} from '@/models/propertyOptions';
import { toSqFt, decomposeAreaFromSqFt } from '@/utils/propertyFormatters';
import type { Advertisement, HouseDetail } from '@/models/advertisement';
import AreaUnitInput from '@/components/forms/AreaUnitInput.vue';
import FormSubmitSection from '@/components/forms/FormSubmitSection.vue';

const emit = defineEmits<{
    (e: 'details-completed', payload: HouseDetail): void;
}>();

const advertisementId = ref<number>(0);
const houseDetailId = ref<number>(0);

const localLandAreaValue = ref<number | null>(null);
const localLandAreaUnit = ref<number>(1);
const localCarpetAreaValue = ref<number | null>(null);
const localCarpetAreaUnit = ref<number>(1);

const localHouseStructure = ref<string>('Simplex');
const localBedrooms = ref<number | null>(3);
const localBathrooms = ref<number | null>(2);
const localBalconies = ref<number>(1);
const localNoOfParking = ref<number>(0);
const localPropertyAge = ref<number>(0);
const localFurnishingStatus = ref<string>('Semi-Furnished');
const localRoadFacing = ref<string>('East');
const localBoundaryWall = ref<boolean>(false);

const roadWidthUnitMultiplier = ref<number>(1);
const localRoadWidthSlider = ref<number>(20);

const validationError = ref<boolean>(false);
const errorMessage = ref<string>('');
const isSubmitting = ref<boolean>(false);

const activeRoadWidthUnit = computed(() =>
    ROAD_WIDTH_UNIT_OPTIONS.find((u) => u.multiplierToFt === roadWidthUnitMultiplier.value) ||
    ROAD_WIDTH_UNIT_OPTIONS[0]!
);

const computedRoadWidthFt = computed<number>(() => {
    if (!localRoadWidthSlider.value || localRoadWidthSlider.value <= 0) return 0;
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
    }

    const cachedDetails = sessionStorage.getItem(SessionKey.PROPERTY_DETAILS);
    if (cachedDetails) {
        const parsedDetails: HouseDetail = JSON.parse(cachedDetails);
        if (parsedDetails.advertisementId === advertisementId.value) {
            houseDetailId.value = parsedDetails.id || 0;

            const decomposedLand = decomposeAreaFromSqFt(parsedDetails.landArea);
            if (decomposedLand) {
                localLandAreaUnit.value = decomposedLand.unit;
                localLandAreaValue.value = decomposedLand.value;
            }

            if (parsedDetails.carpetArea && parsedDetails.carpetArea > 0) {
                localCarpetAreaUnit.value = 1;
                localCarpetAreaValue.value = parsedDetails.carpetArea;
            }

            localHouseStructure.value = parsedDetails.houseStructure || 'Simplex';
            localBedrooms.value = parsedDetails.bedrooms ?? 3;
            localBathrooms.value = parsedDetails.bathrooms ?? 2;
            localBalconies.value = parsedDetails.balconies ?? 0;
            localNoOfParking.value = parsedDetails.noOfParking ?? 0;
            localPropertyAge.value = parsedDetails.propertyAge ?? 0;
            localFurnishingStatus.value = parsedDetails.furnishingStatus || 'Semi-Furnished';
            localRoadFacing.value = parsedDetails.roadFacing || 'East';
            localBoundaryWall.value = Boolean(parsedDetails.boundaryWall);

            if (parsedDetails.roadWidth && parsedDetails.roadWidth > 0) {
                roadWidthUnitMultiplier.value = 1;
                localRoadWidthSlider.value = Math.min(parsedDetails.roadWidth, 100);
            }
        }
    }
});

const computedLandSqFt = computed<number>(() => toSqFt(localLandAreaValue.value, localLandAreaUnit.value));
const computedCarpetSqFt = computed<number>(() => toSqFt(localCarpetAreaValue.value, localCarpetAreaUnit.value));

const handleSaveHouseDetails = async () => {
    validationError.value = false;
    errorMessage.value = '';

    if (!advertisementId.value) {
        validationError.value = true;
        errorMessage.value = 'Missing valid Advertisement ID. Please complete Step 5 first.';
        return;
    }
    if (!localHouseStructure.value) {
        validationError.value = true;
        errorMessage.value = 'Please select the house structure.';
        return;
    }
    if (!localLandAreaValue.value || localLandAreaValue.value <= 0 || computedLandSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid plot / land area.';
        return;
    }
    if (!localCarpetAreaValue.value || localCarpetAreaValue.value <= 0 || computedCarpetSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid carpet area.';
        return;
    }
    if (!localBedrooms.value || localBedrooms.value < 1) {
        validationError.value = true;
        errorMessage.value = 'Please enter the number of bedrooms (minimum 1).';
        return;
    }
    if (!localBathrooms.value || localBathrooms.value < 1) {
        validationError.value = true;
        errorMessage.value = 'Please enter the number of bathrooms (minimum 1).';
        return;
    }
    if (localNoOfParking.value < 0) {
        validationError.value = true;
        errorMessage.value = 'Number of 4-wheeler parkings cannot be negative.';
        return;
    }
    if (!localRoadFacing.value) {
        validationError.value = true;
        errorMessage.value = 'Please select the road-facing direction.';
        return;
    }
    if (computedRoadWidthFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please specify the approach road width.';
        return;
    }

    const payload: HouseDetail = {
        id: houseDetailId.value,
        advertisementId: advertisementId.value,
        landArea: computedLandSqFt.value,
        carpetArea: computedCarpetSqFt.value,
        houseStructure: localHouseStructure.value,
        bedrooms: localBedrooms.value,
        bathrooms: localBathrooms.value,
        balconies: localBalconies.value || 0,
        noOfParking: localNoOfParking.value || 0,
        roadFacing: localRoadFacing.value,
        roadWidth: computedRoadWidthFt.value,
        propertyAge: localPropertyAge.value || 0,
        furnishingStatus: localFurnishingStatus.value,
        boundaryWall: localBoundaryWall.value
    };

    isSubmitting.value = true;
    try {
        const savedRecord = await advertisementService.saveHouseDetail(payload);
        sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedRecord));
        emit('details-completed', savedRecord);
    } catch (error: any) {
        validationError.value = true;
        errorMessage.value = error.response?.data?.message || 'Failed to save house specifications. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};
</script>
<template>
    <div class="vertical-stack-form animate-fade-in">

        <!-- 1. HOUSE STRUCTURE -->
        <div>
            <span class="flat-section-caption-label">House Structure</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row"
                :class="{ 'is-invalid-field': validationError && !localHouseStructure }">
                <label v-for="structure in HOUSE_STRUCTURE_OPTIONS" :key="structure" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localHouseStructure === structure }">
                    <input type="radio" name="houseStructureGroup" :value="structure" v-model="localHouseStructure"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ structure }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 2. PLOT / LAND AREA -->
        <AreaUnitInput
            v-model="localLandAreaValue"
            v-model:unit-multiplier="localLandAreaUnit"
            :unit-options="LAND_AREA_UNIT_OPTIONS"
            label="Total Plot / Land Area"
            readout-prefix="Standardized Land Area"
            placeholder="e.g. 4"
            :invalid="validationError && (!localLandAreaValue || localLandAreaValue <= 0)"
        />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 3. CARPET AREA -->
        <AreaUnitInput
            v-model="localCarpetAreaValue"
            v-model:unit-multiplier="localCarpetAreaUnit"
            :unit-options="BUILDING_AREA_UNIT_OPTIONS"
            label="Carpet Area"
            readout-prefix="Standardized Carpet Area"
            placeholder="e.g. 1800"
            icon-type="home"
            :invalid="validationError && (!localCarpetAreaValue || localCarpetAreaValue <= 0)"
        />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 4. BEDROOMS & BATHROOMS -->
        <div class="two-col-field-row">
            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && (!localBedrooms || localBedrooms < 1) }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Bedrooms (BHK)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 3"
                        v-model.number="localBedrooms" min="1" />
                </div>
            </div>

            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && (!localBathrooms || localBathrooms < 1) }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Bathrooms</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 2"
                        v-model.number="localBathrooms" min="1" />
                </div>
            </div>
        </div>
        <!-- 5. BALCONIES & PARKINGS -->
        <div class="two-col-field-row">
            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Balconies (0 if none)</span>
                    <input type="number" class="flat-raw-input" placeholder="0"
                        v-model.number="localBalconies" min="0" />
                </div>
            </div>

            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && localNoOfParking < 0 }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">4-Wheeler Parkings (0 if none)</span>
                    <input type="number" class="flat-raw-input" placeholder="0"
                        v-model.number="localNoOfParking" min="0" />
                </div>
            </div>
        </div>

        <!-- 6. PROPERTY AGE -->
        <div class="flat-form-field">
            <div class="flat-field-labeled-stack no-icon">
                <span class="flat-field-top-label">Property Age (Years, 0 for New)</span>
                <input type="number" class="flat-raw-input" placeholder="0"
                    v-model.number="localPropertyAge" min="0" />
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 7. FURNISHING STATUS -->
        <div>
            <span class="flat-section-caption-label">Furnishing Status</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label v-for="status in RESIDENTIAL_FURNISHED_OPTIONS" :key="status" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localFurnishingStatus === status }">
                    <input type="radio" name="houseFurnishingGroup" :value="status" v-model="localFurnishingStatus"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ status }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 8. APPROACH ROAD WIDTH SLIDER -->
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
                        <input type="range" class="dual-range-input"
                            :min="activeRoadWidthUnit.min"
                            :max="activeRoadWidthUnit.max"
                            :step="activeRoadWidthUnit.step"
                            style="z-index: 3;"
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

        <!-- 9. ROAD FACING & BOUNDARY WALL -->
        <div class="two-col-field-row">
            <div class="flat-form-field split-unit-flex-cell"
                :class="{ 'is-invalid-field': validationError && !localRoadFacing }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Road Facing Direction</span>
                    <select class="flat-raw-select" v-model="localRoadFacing">
                        <option v-for="direction in ROAD_FACING_OPTIONS" :key="direction" :value="direction">
                            {{ direction }}
                        </option>
                    </select>
                </div>
                <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2.5">
                    <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
            </div>

            <div class="vertical-input-group">
                <span class="flat-section-caption-label">Plot Enclosure</span>
                <div class="borderless-flat-radio-row">
                    <label class="flat-radio-label-node" :class="{ 'is-active-node': localBoundaryWall }">
                        <input type="checkbox" class="hidden-radio-input" v-model="localBoundaryWall" />
                        <span class="custom-checkbox-square"></span>
                        <span class="label-caption-string">Boundary Wall</span>
                    </label>
                </div>
            </div>
        </div>

        <FormSubmitSection
            :validation-error="validationError"
            :error-message="errorMessage"
            :is-submitting="isSubmitting"
            submitting-label="Saving House Specifications..."
            @submit="handleSaveHouseDetails"
        />

    </div>
</template>
