<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '@/services/advertisementService';
import { SessionKey, BUILDING_AREA_UNIT_OPTIONS } from '@/models/propertyOptions';
import { toSqFt } from '@/utils/propertyFormatters';
import type { Advertisement, WarehouseDetail } from '@/models/advertisement';
import AreaUnitInput from '@/components/forms/AreaUnitInput.vue';
import FormSubmitSection from '@/components/forms/FormSubmitSection.vue';

const emit = defineEmits<{ (e: 'details-completed', payload: WarehouseDetail): void }>();

const WAREHOUSE_ROOF_TYPES = ['RCC / Concrete', 'PEB / Metal Shed', 'Asbestos / Tin Shed'];

const advertisementId = ref<number>(0);
const warehouseDetailId = ref<number>(0);

const localAreaValue = ref<number | null>(null);
const localAreaUnit = ref<number>(1);
const localRoofType = ref<string>('PEB / Metal Shed');
const localCeilingHeight = ref<number | null>(null);
const localApproachRoadWidth = ref<number | null>(null);
const localUpgradeable = ref<boolean>(false);
const localLoadingDock = ref<boolean>(false);
const localThreePhasePower = ref<boolean>(true);
const localFireSafetyNoc = ref<boolean>(false);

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
        const parsedDetails: WarehouseDetail = JSON.parse(cachedDetails);
        if (parsedDetails.advertisementId === advertisementId.value) {
            warehouseDetailId.value = parsedDetails.id || 0;
            localRoofType.value = parsedDetails.roofType || 'PEB / Metal Shed';
            localCeilingHeight.value = parsedDetails.ceilingHeight ?? null;
            localApproachRoadWidth.value = parsedDetails.approachRoadWidth ?? null;
            localUpgradeable.value = Boolean(parsedDetails.upgradeable);
            localLoadingDock.value = Boolean(parsedDetails.loadingDock);
            localThreePhasePower.value = parsedDetails.threePhasePower ?? true;
            localFireSafetyNoc.value = Boolean(parsedDetails.fireSafetyNoc);

            if (parsedDetails.area && parsedDetails.area > 0) {
                localAreaUnit.value = 1;
                localAreaValue.value = parsedDetails.area;
            }
        }
    }
});

const computedTotalSqFt = computed<number>(() => toSqFt(localAreaValue.value, localAreaUnit.value));

const handleSaveWarehouseDetails = async () => {
    validationError.value = false;
    errorMessage.value = '';

    if (!advertisementId.value) {
        validationError.value = true;
        errorMessage.value = 'Missing valid Advertisement ID. Please complete Step 5 first.';
        return;
    }
    if (!localAreaValue.value || localAreaValue.value <= 0 || computedTotalSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid warehouse / godown area.';
        return;
    }

    const payload: WarehouseDetail = {
        id: warehouseDetailId.value,
        advertisementId: advertisementId.value,
        area: computedTotalSqFt.value,
        roofType: localRoofType.value || undefined,
        ceilingHeight: localCeilingHeight.value && localCeilingHeight.value > 0 ? Math.round(localCeilingHeight.value) : undefined,
        approachRoadWidth: localApproachRoadWidth.value && localApproachRoadWidth.value > 0 ? Math.round(localApproachRoadWidth.value) : undefined,
        upgradeable: localUpgradeable.value,
        loadingDock: localLoadingDock.value,
        threePhasePower: localThreePhasePower.value,
        fireSafetyNoc: localFireSafetyNoc.value
    };

    isSubmitting.value = true;
    try {
        const savedRecord = await advertisementService.saveWarehouseDetail(payload);
        sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedRecord));
        emit('details-completed', savedRecord);
    } catch (error: any) {
        validationError.value = true;
        errorMessage.value = error.response?.data?.message || 'Failed to save warehouse specifications. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};
</script>

<template>
    <div class="vertical-stack-form animate-fade-in">
        <AreaUnitInput v-model="localAreaValue" v-model:unit-multiplier="localAreaUnit"
            :unit-options="BUILDING_AREA_UNIT_OPTIONS" label="Warehouse / Godown Covered Area"
            readout-prefix="Standardized Warehouse Area" placeholder="e.g. 5000" :min="1"
            :invalid="validationError && (!localAreaValue || localAreaValue <= 0)" />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="two-col-field-row">
            <div class="flat-form-field split-unit-flex-cell">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Roof Structure Type</span>
                    <select class="flat-raw-select" v-model="localRoofType">
                        <option v-for="rt in WAREHOUSE_ROOF_TYPES" :key="rt" :value="rt">{{ rt }}</option>
                    </select>
                </div>
                <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2.5">
                    <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
            </div>

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Clear Ceiling Height (Feet, Optional)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 24"
                        v-model.number="localCeilingHeight" min="1" />
                </div>
            </div>
        </div>

        <div class="flat-form-field">
            <div class="flat-field-labeled-stack no-icon">
                <span class="flat-field-top-label">Approach Road Width for Truck Access (Feet, Optional)</span>
                <input type="number" class="flat-raw-input" placeholder="e.g. 30"
                    v-model.number="localApproachRoadWidth" min="1" />
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="vertical-input-group">
            <span class="flat-section-caption-label">Infrastructure &amp; Compliance</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localLoadingDock }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localLoadingDock" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Loading / Unloading Dock</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localThreePhasePower }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localThreePhasePower" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">3-Phase Power Supply</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localFireSafetyNoc }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localFireSafetyNoc" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Fire Safety NOC</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localUpgradeable }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localUpgradeable" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Expandable / Upgradeable</span>
                </label>
            </div>
        </div>

        <FormSubmitSection :validation-error="validationError" :error-message="errorMessage"
            :is-submitting="isSubmitting" submitting-label="Saving Warehouse Specifications..."
            @submit="handleSaveWarehouseDetails" />
    </div>
</template>