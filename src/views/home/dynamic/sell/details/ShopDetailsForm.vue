<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '@/services/advertisementService';
import { SessionKey, BUILDING_AREA_UNIT_OPTIONS, SHOP_SUITABLE_FOR_OPTIONS } from '@/models/propertyOptions';
import { toSqFt } from '@/utils/propertyFormatters';
import type { Advertisement, ShopDetail } from '@/models/advertisement';
import AreaUnitInput from '@/components/forms/AreaUnitInput.vue';
import FormSubmitSection from '@/components/forms/FormSubmitSection.vue';

const emit = defineEmits<{ (e: 'details-completed', payload: ShopDetail): void }>();

const advertisementId = ref<number>(0);
const shopDetailId = ref<number>(0);

const localFloorNo = ref<number | null>(0);
const localAreaValue = ref<number | null>(null);
const localAreaUnit = ref<number>(1);
const localFrontageWidth = ref<number | null>(null);
const localSuitableFor = ref<string>('Retail / Showroom');
const localMainRoadFacing = ref<boolean>(true);
const localWashroomAvailable = ref<boolean>(false);
const localPowerBackup = ref<boolean>(false);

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
        const parsedDetails: ShopDetail = JSON.parse(cachedDetails);
        if (parsedDetails.advertisementId === advertisementId.value) {
            shopDetailId.value = parsedDetails.id || 0;
            localFloorNo.value = parsedDetails.floorNo ?? 0;
            localFrontageWidth.value = parsedDetails.frontageWidth ?? null;
            localSuitableFor.value = parsedDetails.suitableFor || 'Retail / Showroom';
            localMainRoadFacing.value = parsedDetails.mainRoadFacing ?? true;
            localWashroomAvailable.value = Boolean(parsedDetails.washroomAvailable);
            localPowerBackup.value = Boolean(parsedDetails.powerBackup);

            if (parsedDetails.area && parsedDetails.area > 0) {
                localAreaUnit.value = 1;
                localAreaValue.value = parsedDetails.area;
            }
        }
    }
});

const computedTotalSqFt = computed<number>(() => toSqFt(localAreaValue.value, localAreaUnit.value));

const handleSaveShopDetails = async () => {
    validationError.value = false;
    errorMessage.value = '';

    if (!advertisementId.value) {
        validationError.value = true;
        errorMessage.value = 'Missing valid Advertisement ID. Please complete Step 5 first.';
        return;
    }
    if (!localAreaValue.value || localAreaValue.value <= 0 || computedTotalSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid shop area.';
        return;
    }
    if (localFloorNo.value === null || localFloorNo.value < 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid floor number (0 for Ground Floor).';
        return;
    }

    const payload: ShopDetail = {
        id: shopDetailId.value,
        advertisementId: advertisementId.value,
        floorNo: localFloorNo.value,
        area: computedTotalSqFt.value,
        frontageWidth: localFrontageWidth.value && localFrontageWidth.value > 0 ? Math.round(localFrontageWidth.value) : undefined,
        suitableFor: localSuitableFor.value || undefined,
        mainRoadFacing: localMainRoadFacing.value,
        washroomAvailable: localWashroomAvailable.value,
        powerBackup: localPowerBackup.value
    };

    isSubmitting.value = true;
    try {
        const savedRecord = await advertisementService.saveShopDetail(payload);
        sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedRecord));
        emit('details-completed', savedRecord);
    } catch (error: any) {
        validationError.value = true;
        errorMessage.value = error.response?.data?.message || 'Failed to save shop specifications. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};
</script>

<template>
    <div class="vertical-stack-form animate-fade-in">
        <AreaUnitInput v-model="localAreaValue" v-model:unit-multiplier="localAreaUnit"
            :unit-options="BUILDING_AREA_UNIT_OPTIONS" label="Shop Carpet / Built-up Area"
            readout-prefix="Standardized Shop Area" placeholder="e.g. 450" :min="1"
            :invalid="validationError && (!localAreaValue || localAreaValue <= 0)" />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="two-col-field-row">
            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && (localFloorNo === null || localFloorNo < 0) }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Floor Number (0 = Ground Floor)</span>
                    <input type="number" class="flat-raw-input" placeholder="0" v-model.number="localFloorNo" min="0" />
                </div>
            </div>

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Shop Frontage Width (Feet, Optional)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 15"
                        v-model.number="localFrontageWidth" min="1" />
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="flat-form-field split-unit-flex-cell">
            <div class="flat-field-labeled-stack no-icon">
                <span class="flat-field-top-label">Best Suitable For</span>
                <select class="flat-raw-select" v-model="localSuitableFor">
                    <option v-for="item in SHOP_SUITABLE_FOR_OPTIONS" :key="item" :value="item">
                        {{ item }}
                    </option>
                </select>
            </div>
            <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2.5">
                <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="vertical-input-group">
            <span class="flat-section-caption-label">Visibility &amp; Utilities</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localMainRoadFacing }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localMainRoadFacing" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Main Road Facing</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localWashroomAvailable }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localWashroomAvailable" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Washroom Available</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localPowerBackup }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localPowerBackup" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Power Backup</span>
                </label>
            </div>
        </div>

        <FormSubmitSection :validation-error="validationError" :error-message="errorMessage"
            :is-submitting="isSubmitting" submitting-label="Saving Shop Specifications..."
            @submit="handleSaveShopDetails" />
    </div>
</template>