<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '@/services/advertisementService';
import {
    SessionKey,
    BUILDING_AREA_UNIT_OPTIONS,
    FLAT_BHK_OPTIONS,
    FLAT_AMENITY_OPTIONS,
    RESIDENTIAL_FURNISHED_OPTIONS,
    ROAD_FACING_OPTIONS
} from '@/models/propertyOptions';
import { toSqFt } from '@/utils/propertyFormatters';
import type { Advertisement, FlatDetail } from '@/models/advertisement';
import AreaUnitInput from '@/components/forms/AreaUnitInput.vue';
import FormSubmitSection from '@/components/forms/FormSubmitSection.vue';

const emit = defineEmits<{
    (e: 'details-completed', payload: FlatDetail): void;
}>();

const advertisementId = ref<number>(0);
const flatDetailId = ref<number>(0);

const localIsCommunity = ref<boolean>(false);
const localFlatType = ref<string>('2 BHK');
const localCarpetAreaValue = ref<number | null>(null);
const localCarpetAreaUnit = ref<number>(1);
const localBathrooms = ref<number | null>(2);
const localBalconies = ref<number>(1);
const localFurnishingStatus = ref<string>('Semi-Furnished');
const localFacing = ref<string>('East');
const localBuildingRising = ref<string>('');
const localFloorNumber = ref<number | null>(null);
const localLiftAvailable = ref<boolean>(false);
const localParkings = ref<number>(0);
const localPossessionBy = ref<string>('');
const localPropertyAge = ref<number | null>(0);
const selectedAmenities = ref<string[]>([]);

const validationError = ref<boolean>(false);
const errorMessage = ref<string>('');
const isSubmitting = ref<boolean>(false);

onMounted(() => {
    const cachedAd = sessionStorage.getItem(SessionKey.ADVERTISEMENT);
    if (cachedAd) {
        const parsedAd: Advertisement = JSON.parse(cachedAd);
        advertisementId.value = parsedAd.id || 0;
    }

    const cachedDetails = sessionStorage.getItem(SessionKey.PROPERTY_DETAILS);
    if (cachedDetails) {
        const parsedDetails: FlatDetail = JSON.parse(cachedDetails);
        if (parsedDetails.advertisementId === advertisementId.value) {
            flatDetailId.value = parsedDetails.id || 0;
            localIsCommunity.value = Boolean(parsedDetails.isCommunity);
            localFlatType.value = parsedDetails.flatType || '2 BHK';
            localBathrooms.value = parsedDetails.bathrooms ?? 2;
            localBalconies.value = parsedDetails.balconies ?? 0;
            localFurnishingStatus.value = parsedDetails.furnishingStatus || 'Semi-Furnished';
            localFacing.value = parsedDetails.facing || 'East';
            localBuildingRising.value = parsedDetails.buildingRising || '';
            localFloorNumber.value = parsedDetails.floorNumber ?? null;
            localLiftAvailable.value = Boolean(parsedDetails.liftAvailable);
            localParkings.value = parsedDetails.parkings ?? 0;
            localPossessionBy.value = parsedDetails.possessionBy || '';
            localPropertyAge.value = parsedDetails.propertyAge ?? 0;

            if (parsedDetails.carpetArea && parsedDetails.carpetArea > 0) {
                localCarpetAreaUnit.value = 1;
                localCarpetAreaValue.value = parsedDetails.carpetArea;
            }

            if (parsedDetails.amenities) {
                selectedAmenities.value = parsedDetails.amenities
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean);
            }
        }
    }
});

const computedTotalSqFt = computed<number>(() => toSqFt(localCarpetAreaValue.value, localCarpetAreaUnit.value));

const toggleAmenity = (amenity: string) => {
    const idx = selectedAmenities.value.indexOf(amenity);
    if (idx === -1) selectedAmenities.value.push(amenity);
    else selectedAmenities.value.splice(idx, 1);
};

const handleSaveFlatDetails = async () => {
    validationError.value = false;
    errorMessage.value = '';

    if (!advertisementId.value) {
        validationError.value = true;
        errorMessage.value = 'Missing valid Advertisement ID. Please complete Step 5 first.';
        return;
    }
    if (!localFlatType.value) {
        validationError.value = true;
        errorMessage.value = 'Please select the flat BHK configuration.';
        return;
    }
    if (!localCarpetAreaValue.value || localCarpetAreaValue.value <= 0 || computedTotalSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid carpet area.';
        return;
    }
    if (!localBathrooms.value || localBathrooms.value < 1) {
        validationError.value = true;
        errorMessage.value = 'Please enter the number of bathrooms (minimum 1).';
        return;
    }
    if (!localBuildingRising.value.trim()) {
        validationError.value = true;
        errorMessage.value = 'Please specify the total building floors / rising (e.g. G+4).';
        return;
    }
    if (localFloorNumber.value === null || localFloorNumber.value < 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid floor number (0 for Ground Floor).';
        return;
    }
    if (!localPossessionBy.value) {
        validationError.value = true;
        errorMessage.value = 'Please select the possession date.';
        return;
    }

    const payload: FlatDetail = {
        id: flatDetailId.value,
        advertisementId: advertisementId.value,
        isCommunity: localIsCommunity.value,
        buildingRising: localBuildingRising.value.trim(),
        floorNumber: localFloorNumber.value,
        carpetArea: computedTotalSqFt.value,
        flatType: localFlatType.value,
        bathrooms: localBathrooms.value,
        balconies: localBalconies.value || 0,
        furnishingStatus: localFurnishingStatus.value,
        facing: localFacing.value,
        liftAvailable: localLiftAvailable.value,
        parkings: localParkings.value || 0,
        possessionBy: localPossessionBy.value,
        propertyAge: localPropertyAge.value ?? 0,
        amenities: selectedAmenities.value.join(', ')
    };

    isSubmitting.value = true;
    try {
        const savedRecord = await advertisementService.saveFlatDetail(payload);
        sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedRecord));
        emit('details-completed', savedRecord);
    } catch (error: any) {
        validationError.value = true;
        errorMessage.value = error.response?.data?.message || 'Failed to save flat specifications. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};
</script>
<template>
    <div class="vertical-stack-form animate-fade-in">

        <!-- 1. BUILDING TYPE -->
        <div>
            <span class="flat-section-caption-label">Building Type</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label class="flat-radio-label-node" :class="{ 'is-active-node': !localIsCommunity }">
                    <input type="radio" name="flatCommunityGroup" :value="false" v-model="localIsCommunity"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">Standalone Building</span>
                </label>

                <label class="flat-radio-label-node" :class="{ 'is-active-node': localIsCommunity }">
                    <input type="radio" name="flatCommunityGroup" :value="true" v-model="localIsCommunity"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">Gated Community / Complex</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 2. FLAT CONFIGURATION (BHK) -->
        <div>
            <span class="flat-section-caption-label">Flat Configuration</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row"
                :class="{ 'is-invalid-field': validationError && !localFlatType }">
                <label v-for="bhk in FLAT_BHK_OPTIONS" :key="bhk" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localFlatType === bhk }">
                    <input type="radio" name="flatBhkGroup" :value="bhk" v-model="localFlatType"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ bhk }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 3. CARPET AREA -->
        <AreaUnitInput v-model="localCarpetAreaValue" v-model:unit-multiplier="localCarpetAreaUnit"
            :unit-options="BUILDING_AREA_UNIT_OPTIONS" label="Carpet Area" readout-prefix="Standardized Carpet Area"
            placeholder="e.g. 1150" :min="1"
            :invalid="validationError && (!localCarpetAreaValue || localCarpetAreaValue <= 0)" />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 4. BATHROOMS & BALCONIES -->
        <div class="two-col-field-row">
            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && (!localBathrooms || localBathrooms < 1) }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Bathrooms</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 2" v-model.number="localBathrooms"
                        min="1" />
                </div>
            </div>

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Balconies (0 if none)</span>
                    <input type="number" class="flat-raw-input" placeholder="0" v-model.number="localBalconies"
                        min="0" />
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 5. FURNISHING STATUS -->
        <div>
            <span class="flat-section-caption-label">Furnishing Status</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label v-for="status in RESIDENTIAL_FURNISHED_OPTIONS" :key="status" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localFurnishingStatus === status }">
                    <input type="radio" name="flatFurnishingGroup" :value="status" v-model="localFurnishingStatus"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ status }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 6. BUILDING RISING & FLOOR NUMBER -->
        <div class="two-col-field-row">
            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && !localBuildingRising.trim() }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Building Rising / Total Floors</span>
                    <input type="text" class="flat-raw-input" placeholder="e.g. G+4, G+12"
                        v-model="localBuildingRising" />
                </div>
            </div>

            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && (localFloorNumber === null || localFloorNumber < 0) }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Flat Floor Number (0 = Ground)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 3" v-model.number="localFloorNumber"
                        min="0" />
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 7. FACING DIRECTION & RESERVED PARKINGS -->
        <div class="two-col-field-row">
            <div class="flat-form-field split-unit-flex-cell">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Flat Facing Direction</span>
                    <select class="flat-raw-select" v-model="localFacing">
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

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Reserved Parkings</span>
                    <input type="number" class="flat-raw-input" placeholder="0, 1, 2..." v-model.number="localParkings"
                        min="0" />
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 8. POSSESSION DATE, PROPERTY AGE & LIFT -->
        <div class="two-col-field-row">
            <div class="flat-form-field" :class="{ 'is-invalid-field': validationError && !localPossessionBy }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Possession By</span>
                    <input type="date" class="flat-raw-input" v-model="localPossessionBy" />
                </div>
            </div>

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Property Age (Years)</span>
                    <input type="number" class="flat-raw-input" placeholder="0 for New"
                        v-model.number="localPropertyAge" min="0" />
                </div>
            </div>
        </div>

        <div>
            <span class="flat-section-caption-label">Elevator Access</span>
            <div class="borderless-flat-radio-row">
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localLiftAvailable }"
                    @click.prevent="localLiftAvailable = !localLiftAvailable">
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Lift / Elevator Available</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <!-- 9. AMENITIES -->
        <div class="vertical-input-group">
            <span class="flat-section-caption-label">Available Amenities (Optional)</span>
            <div class="amenities-checkbox-grid">
                <label v-for="amenity in FLAT_AMENITY_OPTIONS" :key="amenity" class="flat-radio-label-node"
                    :class="{ 'is-active-node': selectedAmenities.includes(amenity) }"
                    @click.prevent="toggleAmenity(amenity)">
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">{{ amenity }}</span>
                </label>
            </div>
        </div>

        <FormSubmitSection :validation-error="validationError" :error-message="errorMessage"
            :is-submitting="isSubmitting" submitting-label="Saving Flat Specifications..."
            @submit="handleSaveFlatDetails" />

    </div>
</template>

<style scoped>
.amenities-checkbox-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px 16px;
    width: 100%;
    padding-top: 4px;
}

@media (max-width: 768px) {
    .amenities-checkbox-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>