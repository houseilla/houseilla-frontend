<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import type { Advertisement, Advertiser, AdvertisementDetailDTO } from '../../../models/advertisement.ts';
import { SessionKey, WizardStep, WIZARD_STEP_LIST } from '../../../models/propertyOptions.ts';
import { AdvertisementPropertyType } from '../../../models/advertisementEnums.ts';
import { advertisementService } from '../../../services/advertisementService.ts';
import Step1Auth from './sell/Step1Auth.vue';
import Step2Profile from './sell/Step2Profile.vue';
import Step3SelectAction from './sell/Step3SelectAction.vue';
import Step4PropertyLocation from './sell/Step4PropertyLocation.vue';
import Step5PropertyTypePurpose from './sell/Step5PropertyTypePurpose.vue';
import Step6PropertyDetails from './sell/Step6PropertyDetails.vue';
import Step7PhotosMedia from './sell/Step7PhotosMedia.vue';

const currentStep = ref<WizardStep>(WizardStep.IDENTIFICATION);
const maxStepUnlocked = ref<WizardStep>(WizardStep.IDENTIFICATION);
const advertisementOperation = ref<'NEW' | 'EXISTING' | null>(
    (sessionStorage.getItem(SessionKey.ADVERTISEMENT_OPERATION) as 'NEW' | 'EXISTING') || null
);

const isMapExpanded = ref<boolean>(false);
const dropdownElementRef = ref<HTMLElement | null>(null);

// --- Consolidated Step Progression Helper ---
const advanceToStep = (nextStep: WizardStep) => {
    currentStep.value = nextStep;
    sessionStorage.setItem(SessionKey.CURRENT_STEP, String(nextStep));

    if (maxStepUnlocked.value < nextStep) {
        maxStepUnlocked.value = nextStep;
        sessionStorage.setItem(SessionKey.MAX_STEP, String(nextStep));
    }
};

// --- Extract Polymorphic Property Detail from AdvertisementDetailDTO ---
const extractPropertyDetailFromDTO = (dto: AdvertisementDetailDTO | null): Record<string, any> | null => {
    if (!dto) return null;
    switch (Number(dto.propertyType)) {
        case AdvertisementPropertyType.PRIVATE_LAND:
        case AdvertisementPropertyType.COMMERCIAL_LAND:
            return dto.landDetail ?? null;
        case AdvertisementPropertyType.FLAT:
            return dto.flatDetail ?? null;
        case AdvertisementPropertyType.HOUSE:
            return dto.houseDetail ?? null;
        case AdvertisementPropertyType.OFFICE:
            return dto.officeDetail ?? null;
        case AdvertisementPropertyType.SHOP:
            return dto.shopDetail ?? null;
        case AdvertisementPropertyType.WAREHOUSE:
            return dto.warehouseDetail ?? null;
        default:
            return null;
    }
};

// --- Core Event Dispatches & Routing Handlers ---
const handleAuthSuccess = (payload: { advertiser: Advertiser; token: string }) => {
    sessionStorage.setItem(SessionKey.OTP_VERIFIED, 'true');
    sessionStorage.setItem(SessionKey.AUTH_TOKEN, payload.token);
    sessionStorage.setItem(SessionKey.ADVERTISER, JSON.stringify(payload.advertiser));
    advanceToStep(WizardStep.PROFILE);
};

const handleProfileSuccess = (updatedAdvertiser: Advertiser) => {
    sessionStorage.setItem(SessionKey.ADVERTISER, JSON.stringify(updatedAdvertiser));
    advanceToStep(WizardStep.SELECT_ACTION);
};

const handleActionSelected = async (payload: { mode: 'NEW' | 'EXISTING'; advertisement: Advertisement | null }) => {
    advertisementOperation.value = payload.mode;
    sessionStorage.setItem(SessionKey.ADVERTISEMENT_OPERATION, payload.mode);

    if (payload.mode === 'EXISTING' && payload.advertisement?.id) {
        sessionStorage.setItem(SessionKey.ADVERTISEMENT, JSON.stringify(payload.advertisement));
        sessionStorage.removeItem(SessionKey.PROPERTY_DETAILS);

        try {
            const fullDto = await advertisementService.getAdvertisementById(payload.advertisement.id);
            const existingDetail = extractPropertyDetailFromDTO(fullDto);
            if (existingDetail) {
                sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(existingDetail));
            }
        } catch (err) {
            console.warn('Could not preload property details for edit; Step 6 will initialize empty.', err);
        }

        // Unlock all remaining wizard steps so user can jump directly to Step 6 or Step 7
        maxStepUnlocked.value = WizardStep.PHOTOS_MEDIA;
        sessionStorage.setItem(SessionKey.MAX_STEP, String(WizardStep.PHOTOS_MEDIA));
    } else {
        sessionStorage.removeItem(SessionKey.ADVERTISEMENT);
        sessionStorage.removeItem(SessionKey.PROPERTY_DETAILS);
        maxStepUnlocked.value = WizardStep.PROPERTY_LOCATION;
        sessionStorage.setItem(SessionKey.MAX_STEP, String(WizardStep.PROPERTY_LOCATION));
    }

    advanceToStep(WizardStep.PROPERTY_LOCATION);
};

const handleLocationSuccess = (completedAdvertisement: Advertisement) => {
    sessionStorage.setItem(SessionKey.ADVERTISEMENT, JSON.stringify(completedAdvertisement));
    advanceToStep(WizardStep.PROPERTY_TYPE_PURPOSE);
};

const handleTypePurposeSuccess = (completedPayload: Advertisement) => {
    const prevRaw = sessionStorage.getItem(SessionKey.ADVERTISEMENT);
    if (prevRaw) {
        const prevAd = JSON.parse(prevRaw);
        if (prevAd.propertyType !== undefined && Number(prevAd.propertyType) !== Number(completedPayload.propertyType)) {
            sessionStorage.removeItem(SessionKey.PROPERTY_DETAILS);
        }
    }
    sessionStorage.setItem(SessionKey.ADVERTISEMENT, JSON.stringify(completedPayload));
    advanceToStep(WizardStep.PROPERTY_DETAILS);
};

const handlePropertyDetailsSuccess = (savedDetails: Record<string, any>) => {
    sessionStorage.setItem(SessionKey.PROPERTY_DETAILS, JSON.stringify(savedDetails));
    advanceToStep(WizardStep.PHOTOS_MEDIA);
};

const handleStartNewListing = () => {
    sessionStorage.removeItem(SessionKey.ADVERTISEMENT);
    sessionStorage.removeItem(SessionKey.PROPERTY_DETAILS);
    sessionStorage.removeItem(SessionKey.ADVERTISEMENT_OPERATION);
    advertisementOperation.value = null;
    maxStepUnlocked.value = WizardStep.SELECT_ACTION;
    sessionStorage.setItem(SessionKey.MAX_STEP, String(WizardStep.SELECT_ACTION));
    currentStep.value = WizardStep.SELECT_ACTION;
    sessionStorage.setItem(SessionKey.CURRENT_STEP, String(WizardStep.SELECT_ACTION));
};

const selectCustomStep = (targetStepId: WizardStep) => {
    if (targetStepId <= maxStepUnlocked.value) {
        currentStep.value = targetStepId;
        sessionStorage.setItem(SessionKey.CURRENT_STEP, String(targetStepId));
        isMapExpanded.value = false;
    }
};

const triggerResetWizardSession = () => {
    sessionStorage.clear();
    window.location.reload();
};

const handleWindowOutsideClick = (event: MouseEvent) => {
    const targetNode = event.target as HTMLElement;
    if (isMapExpanded.value && dropdownElementRef.value && !dropdownElementRef.value.contains(targetNode)) {
        isMapExpanded.value = false;
    }
};

// --- Security Routing and Hydration Engine ---
onMounted(() => {
    window.addEventListener('click', handleWindowOutsideClick);

    const isOtpVerified = sessionStorage.getItem(SessionKey.OTP_VERIFIED) === 'true';
    const activeToken = sessionStorage.getItem(SessionKey.AUTH_TOKEN);
    const cachedAdvertiser = sessionStorage.getItem(SessionKey.ADVERTISER);

    if (isOtpVerified && activeToken && cachedAdvertiser) {
        const savedCurrentStep = sessionStorage.getItem(SessionKey.CURRENT_STEP);
        currentStep.value = savedCurrentStep ? (parseInt(savedCurrentStep, 10) as WizardStep) : WizardStep.PROFILE;

        const savedMaxStep = sessionStorage.getItem(SessionKey.MAX_STEP);
        maxStepUnlocked.value = savedMaxStep ? (parseInt(savedMaxStep, 10) as WizardStep) : currentStep.value;
    } else {
        sessionStorage.removeItem(SessionKey.OTP_VERIFIED);
        sessionStorage.removeItem(SessionKey.AUTH_TOKEN);
        sessionStorage.removeItem(SessionKey.ADVERTISER);
        currentStep.value = WizardStep.IDENTIFICATION;
        maxStepUnlocked.value = WizardStep.IDENTIFICATION;
        sessionStorage.setItem(SessionKey.CURRENT_STEP, String(WizardStep.IDENTIFICATION));
    }
});

onUnmounted(() => {
    window.removeEventListener('click', handleWindowOutsideClick);
});
</script>


<template>
    <!-- COMMON NAVIGATION CONTROL ROW STARTS -->
    <div class="horizontal-steps-nav" style="justify-content: space-between;">

        <div style="display: flex; align-items: center; gap: 12px;">
            <!-- CUSTOM INLINE POPOVER TRIGGER ENGINE -->
            <div class="step-custom-dropdown-container" ref="dropdownElementRef">
                <div class="custom-step-trigger-btn" @click="isMapExpanded = !isMapExpanded">
                    <span class="active-count-num">Step {{ currentStep }} of 7</span>
                    <svg class="custom-native-dropdown-arrow-svg" :class="{ 'arrow-rotated': isMapExpanded }"
                        viewBox="0 0 24 24" fill="none">
                        <path d="M6 9l6 6 6-6" stroke="#0076df" stroke-width="3" stroke-linecap="round"
                            stroke-linejoin="round" />
                    </svg>
                </div>

                <!-- CUSTOM POPUP MENU -->
                <div v-if="isMapExpanded" class="custom-dropdown-popover-box" @click.stop>
                    <div v-for="step in WIZARD_STEP_LIST" :key="step.id" class="custom-popover-option-row" :class="{
                        'opt-custom-active': currentStep === step.id,
                        'opt-custom-accessible': step.id <= maxStepUnlocked && currentStep !== step.id,
                        'opt-custom-locked': step.id > maxStepUnlocked
                    }" @click="selectCustomStep(step.id)">
                        {{ currentStep === step.id ? `Step ${step.id} of 7` : `Step ${step.id} of 7: ${step.label}` }}
                    </div>
                </div>
            </div>

            <span class="step-separator-vertical-pipe">|</span>

            <!-- DYNAMIC 7-COLOR GEOMETRIC HORIZONTAL PROGRESS TIMELINE -->
            <div class="geometric-timeline-row-container">
                <div v-for="step in WIZARD_STEP_LIST" :key="step.id" class="timeline-step-node-item" :class="{
                    'is-active-stage': currentStep === step.id,
                    'is-accessible-stage': step.id <= maxStepUnlocked && currentStep !== step.id,
                    'is-locked-stage': step.id > maxStepUnlocked
                }" @click="selectCustomStep(step.id)" :title="step.label">

                    <span class="universal-status-dot" :class="[
                        step.colorClass,
                        { 'is-matt-disabled': step.id > maxStepUnlocked }
                    ]"></span>

                    <span v-if="currentStep === step.id" class="timeline-active-label-text">
                        {{ step.label }}
                    </span>
                </div>
            </div>
        </div>

        <!-- DEVELOPMENT TESTING TRIGGER BUTTON -->
        <button type="button" @click="triggerResetWizardSession" class="wizard-icon-reset-btn"
            title="Reset Wizard Onboarding Flow">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
                stroke-linejoin="round" class="reset-vector-svg">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                <polyline points="3 3 3 8 8 8"></polyline>
            </svg>
        </button>

    </div>
    <!-- COMMON NAVIGATION CONTROL ROW ENDS -->

    <!-- STEP 1 IDENTIFICATION -->
    <Step1Auth v-if="currentStep === WizardStep.IDENTIFICATION" @auth-completed="handleAuthSuccess" />

    <!-- STEP 2 PROFILE SETUP -->
    <Step2Profile v-if="currentStep === WizardStep.PROFILE" @profile-completed="handleProfileSuccess" />

    <!-- STEP 3 PATH SELECTOR -->
    <Step3SelectAction v-if="currentStep === WizardStep.SELECT_ACTION" @action-selected="handleActionSelected" />

    <!-- STEP 4 PROPERTY LOCATION -->
    <Step4PropertyLocation v-if="currentStep === WizardStep.PROPERTY_LOCATION"
        @location-completed="handleLocationSuccess" />

    <!-- STEP 5 PROPERTY TYPE & TRANSACTION PURPOSE SELECTOR -->
    <Step5PropertyTypePurpose v-if="currentStep === WizardStep.PROPERTY_TYPE_PURPOSE"
        @type-purpose-completed="handleTypePurposeSuccess" />

    <!-- STEP 6 PROPERTY DETAILS -->
    <Step6PropertyDetails v-if="currentStep === WizardStep.PROPERTY_DETAILS"
        @details-completed="handlePropertyDetailsSuccess" />


    <!-- STEP 7 PHOTOS & MEDIA -->
    <Step7PhotosMedia v-if="currentStep === WizardStep.PHOTOS_MEDIA" @start-new-listing="handleStartNewListing" />

</template>

<style scoped>
/* =====================================================================
   1. MASTER CONTAINER FRAMEWORK NAVIGATION & PROGRESS TIMELINE
   ===================================================================== */
.horizontal-steps-nav {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 12px;
    margin-bottom: 24px;
}

.step-custom-dropdown-container {
    position: relative;
    display: inline-block;
    flex-shrink: 0;
}

.custom-step-trigger-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    cursor: pointer;
    user-select: none;
    padding-right: 8px;
}

.active-count-num {
    font-size: 13.5px;
    font-weight: 600;
    color: #0076df;
}

.custom-native-dropdown-arrow-svg {
    width: 10px;
    height: 10px;
    transition: transform 0.2s ease;
}

.arrow-rotated {
    transform: rotate(180deg);
}

.custom-dropdown-popover-box {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    width: 290px;
    background-color: var(--bg-color);
    border: 1px solid rgba(0, 0, 0, 0.08);
    border-radius: 8px;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08);
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 1px;
    z-index: 9999;
}

.custom-popover-option-row {
    padding: 8px 12px;
    font-size: 13.5px;
    font-weight: 500;
    border-radius: 6px;
    white-space: nowrap;
    color: var(--text-color);
    transition: var(--transition-smooth);
}

.opt-custom-active {
    color: #0076df !important;
    font-weight: 600 !important;
    background-color: transparent !important;
    cursor: default;
}

.opt-custom-accessible {
    cursor: pointer;
}

.opt-custom-accessible:hover {
    background-color: rgba(0, 0, 0, 0.04);
}

.opt-custom-locked {
    opacity: 0.4;
    cursor: not-allowed;
}

.step-separator-vertical-pipe {
    color: var(--text-color);
    opacity: 0.2;
    font-size: 14px;
    user-select: none;
    margin: 0 4px;
    flex-shrink: 0;
}

/* =====================================================================
   2. TIMELINE FLEX NODES AND SLIDE-EXPAND VARIABLE LABELS
   ===================================================================== */
.geometric-timeline-row-container {
    display: flex;
    align-items: center;
    gap: 16px;
    width: 100%;
}

.timeline-step-node-item {
    display: flex;
    align-items: center;
    gap: 8px;
    transition: var(--transition-smooth);
}

.is-active-stage {
    cursor: default;
}

.is-accessible-stage {
    cursor: pointer;
}

.is-locked-stage {
    cursor: not-allowed;
}

.is-accessible-stage:hover .universal-status-dot {
    transform: scale(1.15);
}

.timeline-active-label-text {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--text-color);
    white-space: nowrap;
    animation: slideExpand 0.25s cubic-bezier(0.1, 0.8, 0.3, 1) forwards;
    transition: var(--transition-smooth);
}

@keyframes slideExpand {
    from {
        opacity: 0;
        transform: translateX(-6px);
        max-width: 0;
    }

    to {
        opacity: 1;
        transform: translateX(0);
        max-width: 300px;
    }
}

/* =====================================================================
   3. SYSTEM DEV TESTING RESET TRIGGERS
   ===================================================================== */
.wizard-icon-reset-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    background-color: rgba(234, 88, 12, 0.06);
    border: 1px solid rgba(234, 88, 12, 0.15);
    border-radius: 8px;
    color: #ea580c;
    cursor: pointer;
    user-select: none;
    transition: var(--transition-smooth);
    flex-shrink: 0;
}

.wizard-icon-reset-btn:hover {
    background-color: rgba(234, 88, 12, 0.12);
}

.wizard-icon-reset-btn:active {
    transform: scale(0.92);
}

.reset-vector-svg {
    width: 15px;
    height: 15px;
}

/* Dark Theme Adjustments */
:global([data-theme="dark"]) {
    .custom-dropdown-popover-box {
        border-color: rgba(255, 255, 255, 0.08);
    }

    .custom-popover-option-row:hover {
        background-color: rgba(255, 255, 255, 0.04);
    }

    .wizard-icon-reset-btn {
        background-color: rgba(249, 115, 22, 0.1);
        border-color: rgba(249, 115, 22, 0.25);
        color: #f97316;
    }
}
</style>
