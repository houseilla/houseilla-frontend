<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { advertisementService } from '@/services/advertisementService';
import { SessionKey, BUILDING_AREA_UNIT_OPTIONS, OFFICE_FURNISHED_OPTIONS } from '@/models/propertyOptions';
import { toSqFt } from '@/utils/propertyFormatters';
import type { Advertisement, OfficeDetail } from '@/models/advertisement';
import AreaUnitInput from '@/components/forms/AreaUnitInput.vue';
import FormSubmitSection from '@/components/forms/FormSubmitSection.vue';

const emit = defineEmits<{
    (e: 'details-completed', payload: OfficeDetail): void;
}>();

const advertisementId = ref<number>(0);
const officeDetailId = ref<number>(0);

const localFloorNo = ref<number | null>(null);
const localAreaValue = ref<number | null>(null);
const localAreaUnit = ref<number>(1);
const localFurnishedType = ref<string>('Semi-Furnished');
const localCabins = ref<number>(0);
const localWorkstations = ref<number>(0);
const localParkings = ref<number>(0);
const localWashroomAvailable = ref<boolean>(true);
const localPantryAvailable = ref<boolean>(false);
const localCentralAc = ref<boolean>(false);
const localPowerBackup = ref<boolean>(true);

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
        const parsedDetails: OfficeDetail = JSON.parse(cachedDetails);
        if (parsedDetails.advertisementId === advertisementId.value) {
            officeDetailId.value = parsedDetails.id || 0;
            localFloorNo.value = parsedDetails.floorNo ?? null;
            localFurnishedType.value = parsedDetails.furnishedType || 'Semi-Furnished';
            localCabins.value = parsedDetails.cabins ?? 0;
            localWorkstations.value = parsedDetails.workstations ?? 0;
            localParkings.value = parsedDetails.parkings ?? 0;
            localWashroomAvailable.value = parsedDetails.washroomAvailable ?? true;
            localPantryAvailable.value = Boolean(parsedDetails.pantryAvailable);
            localCentralAc.value = Boolean(parsedDetails.centralAc);
            localPowerBackup.value = parsedDetails.powerBackup ?? true;

            if (parsedDetails.area && parsedDetails.area > 0) {
                localAreaUnit.value = 1;
                localAreaValue.value = parsedDetails.area;
            }
        }
    }
});

const computedTotalSqFt = computed<number>(() => toSqFt(localAreaValue.value, localAreaUnit.value));

const handleSaveOfficeDetails = async () => {
    validationError.value = false;
    errorMessage.value = '';

    if (!advertisementId.value) {
        validationError.value = true;
        errorMessage.value = 'Missing valid Advertisement ID. Please complete Step 5 first.';
        return;
    }
    if (!localAreaValue.value || localAreaValue.value <= 0 || computedTotalSqFt.value <= 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid office area.';
        return;
    }
    if (localFloorNo.value === null || localFloorNo.value < 0) {
        validationError.value = true;
        errorMessage.value = 'Please enter a valid floor number (0 for Ground Floor).';
        return;
    }
    if (!localFurnishedType.value) {
        validationError.value = true;
        errorMessage.value = 'Please select the office furnishing status.';
        return;
    }

    const payload: OfficeDetail = {
        id: officeDetailId.value,
        advertisementId: advertisementId.value,
        floorNo: localFloorNo.value,
        area: computedTotalSqFt.value,
        furnishedType: localFurnishedType.value,
        cabins: localCabins.value || 0,
        workstations: localWorkstations.value || 0,
        parkings: localParkings.value || 0,
        washroomAvailable: localWashroomAvailable.value,
        pantryAvailable: localPantryAvailable.value,
        centralAc: localCentralAc.value,
        powerBackup: localPowerBackup.value
    };

    isSubmitting.value = true;
    try {
        const savedRecord = await advertisementService.saveOfficeDetail(payload);
        sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedRecord));
        emit('details-completed', savedRecord);
    } catch (error: any) {
        validationError.value = true;
        errorMessage.value = error.response?.data?.message || 'Failed to save office specifications. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};
</script>

<template>
    <div class="vertical-stack-form animate-fade-in">
        <AreaUnitInput v-model="localAreaValue" v-model:unit-multiplier="localAreaUnit"
            :unit-options="BUILDING_AREA_UNIT_OPTIONS" label="Office Carpet / Built-up Area"
            readout-prefix="Standardized Office Area" placeholder="e.g. 1500" :min="1"
            :invalid="validationError && (!localAreaValue || localAreaValue <= 0)" />

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="two-col-field-row">
            <div class="flat-form-field"
                :class="{ 'is-invalid-field': validationError && (localFloorNo === null || localFloorNo < 0) }">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Floor Number (0 = Ground Floor)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 4" v-model.number="localFloorNo"
                        min="0" />
                </div>
            </div>

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Reserved Parkings (0 if none)</span>
                    <input type="number" class="flat-raw-input" placeholder="0" v-model.number="localParkings"
                        min="0" />
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="two-col-field-row">
            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Private Cabins (0 if none)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 2" v-model.number="localCabins"
                        min="0" />
                </div>
            </div>

            <div class="flat-form-field">
                <div class="flat-field-labeled-stack no-icon">
                    <span class="flat-field-top-label">Workstations / Seats (0 if none)</span>
                    <input type="number" class="flat-raw-input" placeholder="e.g. 20" v-model.number="localWorkstations"
                        min="0" />
                </div>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div>
            <span class="flat-section-caption-label">Furnishing Status</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row"
                :class="{ 'is-invalid-field': validationError && !localFurnishedType }">
                <label v-for="option in OFFICE_FURNISHED_OPTIONS" :key="option" class="flat-radio-label-node"
                    :class="{ 'is-active-node': localFurnishedType === option }">
                    <input type="radio" name="officeFurnishedGroup" :value="option" v-model="localFurnishedType"
                        class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ option }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

        <div class="vertical-input-group">
            <span class="flat-section-caption-label">Facilities &amp; Utilities</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localWashroomAvailable }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localWashroomAvailable" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Washroom Available</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localPantryAvailable }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localPantryAvailable" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Pantry Available</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localCentralAc }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localCentralAc" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Central AC</span>
                </label>
                <label class="flat-radio-label-node" :class="{ 'is-active-node': localPowerBackup }">
                    <input type="checkbox" class="hidden-radio-input" v-model="localPowerBackup" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">Power Backup</span>
                </label>
            </div>
        </div>

        <FormSubmitSection :validation-error="validationError" :error-message="errorMessage"
            :is-submitting="isSubmitting" submitting-label="Saving Office Specifications..."
            @submit="handleSaveOfficeDetails" />
    </div>
</template> 
