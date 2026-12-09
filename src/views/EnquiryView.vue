<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { advertisementService } from '../services/advertisementService';
import { enquiryService } from '../services/enquiryService';
import { SessionKey } from '../models/propertyOptions';
import type { AdvertisementDetailDTO } from '../models/advertisement';
import { getPropertyTypeLabel, getPurposeForDisplay } from '../models/advertisementEnums';
import { formatIndianPrice } from '../utils/propertyFormatters';
import { usePropertySelection } from '../composables/usePropertySelection';
import { useOtpVerification } from '../composables/useOtpVerification';

const route = useRoute();
const router = useRouter();
const { selectedListings, isSelected, toggleSelectListing, clearSelectedListings } = usePropertySelection();
const {
    authForm,
    otpStatus,
    isSendingOtp,
    isVerifyingOtp,
    authError,
    authErrorMessage,
    isPhoneValid,
    isEmailValid,
    isOtpValid,
    sendOtp: handleSendOtp,
    verifyOtp
} = useOtpVerification();

const enquiryProperties = ref<AdvertisementDetailDTO[]>([]);
const isLoadingProperties = ref<boolean>(true);

const buyerName = ref<string>('');
const preferredCallTime = ref<string>('Anytime (9 AM – 8 PM)');
const buyerMessage = ref<string>('');
const isSubmitting = ref<boolean>(false);
const submitError = ref<string>('');
const isSubmitted = ref<boolean>(false);
const submittedCount = ref<number>(0);

const CALL_TIME_SLOTS = [
    'Anytime (9 AM – 8 PM)',
    'Morning (9 AM – 12 PM)',
    'Afternoon (12 PM – 4 PM)',
    'Evening (4 PM – 8 PM)'
];

const targetIds = computed<number[]>(() => {
    const raw = String(route.query.ids || '').trim();
    if (!raw) return [];
    return Array.from(
        new Set(raw.split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n) && n > 0))
    );
});

onMounted(async () => {
    const isOtpVerified = sessionStorage.getItem(SessionKey.OTP_VERIFIED) === 'true';
    const cachedAdvertiser = sessionStorage.getItem(SessionKey.ADVERTISER);

    if (isOtpVerified && cachedAdvertiser) {
        const d = JSON.parse(cachedAdvertiser);
        authForm.value.phone = d.phone || '';
        authForm.value.email = d.email || '';
        if (d.name) buyerName.value = d.name;
        otpStatus.value = 'VERIFIED';
    }

    if (targetIds.value.length === 0) {
        isLoadingProperties.value = false;
        return;
    }

    try {
        const loaded = await Promise.all(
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
        enquiryProperties.value = loaded.filter((ad): ad is AdvertisementDetailDTO => ad !== null);
    } finally {
        isLoadingProperties.value = false;
    }
});

const removePropertyFromBatch = (ad: AdvertisementDetailDTO) => {
    enquiryProperties.value = enquiryProperties.value.filter((item) => item.id !== ad.id);
    if (isSelected(ad.id)) {
        toggleSelectListing(ad);
    }
    const remainingIds = enquiryProperties.value.map((item) => item.id);
    router.replace({
        query: remainingIds.length > 0 ? { ...route.query, ids: remainingIds.join(',') } : {}
    });
};

const resetContactVerification = () => {
    otpStatus.value = 'IDLE';
    authForm.value.otpCode = '';
    authError.value = false;
    authErrorMessage.value = '';
    sessionStorage.removeItem(SessionKey.OTP_VERIFIED);
};

const handleVerifyOtp = async () => {
    const data = await verifyOtp();
    if (!data) return;

    if (data.isProfileExisting && data.advertiser?.name && !buyerName.value) {
        buyerName.value = data.advertiser.name;
    }

    sessionStorage.setItem(SessionKey.OTP_VERIFIED, 'true');
    sessionStorage.setItem(
        SessionKey.ADVERTISER,
        JSON.stringify({
            phone: authForm.value.phone.trim(),
            email: authForm.value.email.trim(),
            name: buyerName.value
        })
    );
};

const handleSubmitEnquiry = async () => {
    submitError.value = '';

    if (otpStatus.value !== 'VERIFIED') {
        submitError.value = 'Please verify your mobile number and email with OTP first.';
        return;
    }
    if (!buyerName.value.trim()) {
        submitError.value = 'Please enter your full name.';
        return;
    }
    if (enquiryProperties.value.length === 0) {
        submitError.value = 'Please select at least one property to enquire about.';
        return;
    }

    isSubmitting.value = true;
    try {
        const res = await enquiryService.submitEnquiry({
            name: buyerName.value.trim(),
            email: authForm.value.email.trim().toLowerCase(),
            phone: authForm.value.phone.trim(),
            preferredCallTime: preferredCallTime.value,
            message: buyerMessage.value.trim(),
            advertisementIds: enquiryProperties.value.map((ad) => ad.id)
        });

        submittedCount.value = res.count || enquiryProperties.value.length;
        isSubmitted.value = true;
        clearSelectedListings();
    } catch (err: any) {
        submitError.value =
            err.response?.data?.message || 'Failed to submit your enquiry. Please try again.';
    } finally {
        isSubmitting.value = false;
    }
};

const goBack = () => {
    if (window.history.length > 1) {
        router.back();
    } else {
        router.push('/listings');
    }
};

const browseMoreProperties = () => {
    const savedQuery = sessionStorage.getItem('houseilla_last_listings_query');
    if (savedQuery) {
        try {
            router.push({ path: '/listings', query: JSON.parse(savedQuery) });
            return;
        } catch {
            // Fallback to /listings
        }
    }
    router.push('/listings');
};
</script>

<template>
    <div class="listings-page-shell">
        <div class="listings-inner-container" style="max-width: 820px;">

            <!-- Header -->
            <div class="universal-view-header-row">
                <div>
                    <h1 class="universal-view-main-title">Property Enquiry</h1>
                    <p class="listings-subtitle-text">
                        Verify your contact via OTP to connect directly with property advertisers
                    </p>
                </div>

                <button type="button" @click="goBack" class="universal-back-arrow-btn" title="Back">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
                        stroke-linecap="round" stroke-linejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                </button>
            </div>

            <!-- SUBMITTED CONFIRMATION STATE -->
            <div v-if="isSubmitted" class="neomorphic-card-base animate-fade-in"
                style="padding: 36px 24px; border-radius: 16px; text-align: center;">
                <div
                    style="width: 56px; height: 56px; border-radius: 50%; background: #2ecc71; color: #fff; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px auto;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"
                        stroke-linejoin="round" style="width: 28px; height: 28px;">
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                </div>

                <h2 style="font-size: 20px; font-weight: 800; margin-bottom: 6px;">
                    Enquiry Sent Successfully!
                </h2>
                <p
                    style="font-size: 13.5px; opacity: 0.72; max-width: 460px; margin: 0 auto 22px auto; line-height: 1.55;">
                    Your verified contact details have been shared for <strong>{{ submittedCount }}</strong>
                    {{ submittedCount === 1 ? 'property' : 'properties' }}. The advertiser will reach out to you during
                    <strong>{{ preferredCallTime }}</strong>.
                </p>

                <button type="button" @click="browseMoreProperties" class="flat-full-width-action-btn"
                    style="max-width: 260px; margin: 0 auto;">
                    <span class="btn-label-text">Browse More Properties</span>
                </button>
            </div>

            <!-- MAIN ENQUIRY FLOW -->
            <div v-else class="vertical-stack-form shadow-clipping-safe-zone animate-fade-in">

                <!-- 1. SELECTED PROPERTIES SUMMARY CARD -->
                <div class="neomorphic-card-base" style="padding: 20px; border-radius: 16px;">
                    <div
                        style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
                        <h2 style="font-size: 15px; font-weight: 800; margin: 0;">
                            Selected Properties ({{ enquiryProperties.length }})
                        </h2>
                        <button type="button" @click="browseMoreProperties"
                            style="background: transparent; border: none; color: var(--accent-color); font-size: 12.5px; font-weight: 700; cursor: pointer;">
                            + Browse Listings
                        </button>
                    </div>

                    <div v-if="isLoadingProperties" style="font-size: 13px; opacity: 0.65; padding: 12px 0;">
                        Loading selected property details...
                    </div>

                    <div v-else-if="enquiryProperties.length === 0"
                        style="padding: 18px; border-radius: 12px; border: 1.5px dashed rgba(128, 128, 128, 0.3); text-align: center;">
                        <p style="font-size: 13px; opacity: 0.7; margin-bottom: 12px;">
                            No properties selected for enquiry yet.
                        </p>
                        <button type="button" @click="browseMoreProperties" class="flat-full-width-action-btn"
                            style="max-width: 220px; margin: 0 auto;">
                            <span class="btn-label-text">Select Properties</span>
                        </button>
                    </div>

                    <div v-else style="display: flex; flex-direction: column; gap: 10px;">
                        <div v-for="ad in enquiryProperties" :key="ad.id"
                            style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; border-radius: 12px; border: 1px solid rgba(128, 128, 128, 0.2);">
                            <div style="min-width: 0;">
                                <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 3px;">
                                    <span class="filter-chip-pill" style="font-size: 11px; padding: 2px 8px;">
                                        #{{ ad.id }}
                                    </span>
                                    <span style="font-size: 13.5px; font-weight: 800;">
                                        {{ getPropertyTypeLabel(ad.propertyType) }} {{ getPurposeForDisplay(ad.purpose)
                                        }}
                                        in {{ ad.areaName }}
                                    </span>
                                </div>
                                <div style="font-size: 12px; opacity: 0.68;">
                                    {{ ad.addressLine1 }}<span v-if="ad.district">, {{ ad.district }}</span>
                                    <span v-if="ad.pincode"> - {{ ad.pincode }}</span>
                                    · <strong style="color: var(--accent-color);">{{ formatIndianPrice(ad.price,
                                        ad.purpose) }}</strong>
                                </div>
                            </div>

                            <button type="button" @click="removePropertyFromBatch(ad)" title="Remove from enquiry"
                                style="width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgba(234, 88, 12, 0.25); background: rgba(234, 88, 12, 0.08); color: #ea580c; font-weight: 700; cursor: pointer; flex-shrink: 0;">
                                ✕
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 2. STEP 1: OTP CONTACT VERIFICATION -->
                <div class="neomorphic-card-base" style="padding: 22px; border-radius: 16px;">
                    <div
                        style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">
                        <h2 style="font-size: 15px; font-weight: 800; margin: 0;">
                            Step 1 · Verify Mobile &amp; Email
                        </h2>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span v-if="otpStatus === 'VERIFIED'"
                                style="font-size: 11.5px; font-weight: 800; padding: 3px 10px; border-radius: 999px; background: rgba(46, 204, 113, 0.14); color: #2ecc71;">
                                ✓ OTP Verified
                            </span>
                            <button v-if="otpStatus !== 'IDLE'" type="button" @click="resetContactVerification"
                                style="background: transparent; border: none; color: var(--accent-color); font-size: 12px; font-weight: 700; cursor: pointer;">
                                Change
                            </button>
                        </div>
                    </div>

                    <div class="vertical-stack-form">
                        <div class="flat-form-field" :class="{ 'is-invalid-field': authError && !isPhoneValid() }">
                            <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2.5">
                                <path
                                    d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                            </svg>
                            <div class="flat-field-labeled-stack">
                                <span class="flat-field-top-label">Mobile Number</span>
                                <input type="tel" class="flat-raw-input" placeholder="10-digit mobile number..."
                                    v-model="authForm.phone" maxlength="10"
                                    @input="authForm.phone = authForm.phone.replace(/\D/g, '')"
                                    :disabled="otpStatus !== 'IDLE'" />
                            </div>
                        </div>

                        <div class="flat-form-field" :class="{ 'is-invalid-field': authError && !isEmailValid() }">
                            <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2.5">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                                <polyline points="22,6 12,13 2,6" />
                            </svg>
                            <div class="flat-field-labeled-stack">
                                <span class="flat-field-top-label">Email Address</span>
                                <input type="email" class="flat-raw-input" placeholder="name@example.com"
                                    v-model="authForm.email"
                                    @input="authForm.email = authForm.email.trim().toLowerCase()"
                                    :disabled="otpStatus !== 'IDLE'" />
                            </div>
                        </div>

                        <div v-if="otpStatus === 'SENT'" class="flat-form-field animate-fade-in"
                            :class="{ 'is-invalid-field': authError && !isOtpValid() }">
                            <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2.5">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                            </svg>
                            <div class="flat-field-labeled-stack">
                                <span class="flat-field-top-label">6-Digit Verification OTP</span>
                                <input type="text" class="flat-raw-input" placeholder="Enter 6-digit code..."
                                    v-model="authForm.otpCode" maxlength="6"
                                    @input="authForm.otpCode = authForm.otpCode.replace(/\D/g, '')" />
                            </div>
                        </div>

                        <div v-if="authError" class="filter-vertical-row remove-bottom-gap">
                            <span class="flat-error-descriptor-text shake-error-cue">{{ authErrorMessage }}</span>
                        </div>

                        <div v-if="otpStatus === 'IDLE' || otpStatus === 'SENT'" class="flat-btn-row-wrapper">
                            <button type="button" class="flat-full-width-action-btn"
                                :disabled="isSendingOtp || isVerifyingOtp"
                                @click="otpStatus === 'SENT' ? handleVerifyOtp() : handleSendOtp()">
                                <span class="btn-label-text">
                                    {{
                                        otpStatus === 'SENT'
                                            ? (isVerifyingOtp ? 'Verifying OTP...' : 'Verify OTP Code')
                                            : (isSendingOtp ? 'Sending OTP...' : 'Send Verification OTP')
                                    }}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 3. STEP 2: ENQUIRY DETAILS FORM (UNLOCKED AFTER OTP) -->
                <div v-if="otpStatus === 'VERIFIED'" class="neomorphic-card-base animate-fade-in"
                    style="padding: 22px; border-radius: 16px;">
                    <h2 style="font-size: 15px; font-weight: 800; margin: 0 0 14px 0;">
                        Step 2 · Your Enquiry Details
                    </h2>

                    <div class="vertical-stack-form">
                        <div class="flat-form-field">
                            <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2.5">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                <circle cx="12" cy="7" r="4"></circle>
                            </svg>
                            <div class="flat-field-labeled-stack">
                                <span class="flat-field-top-label">Your Full Name *</span>
                                <input type="text" class="flat-raw-input" placeholder="Enter your name..."
                                    v-model="buyerName" />
                            </div>
                        </div>

                        <div class="flat-form-field">
                            <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2.5">
                                <circle cx="12" cy="12" r="10"></circle>
                                <polyline points="12 6 12 12 16 14"></polyline>
                            </svg>
                            <div class="flat-field-labeled-stack">
                                <span class="flat-field-top-label">Preferred Callback Window</span>
                                <select v-model="preferredCallTime" class="flat-raw-select">
                                    <option v-for="slot in CALL_TIME_SLOTS" :key="slot" :value="slot">
                                        {{ slot }}
                                    </option>
                                </select>
                            </div>
                            <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" stroke-width="2.5">
                                <polyline points="6 9 12 15 18 9"></polyline>
                            </svg>
                        </div>

                        <div class="flat-form-field"
                            style="height: auto; min-height: 84px; align-items: flex-start; padding-top: 10px; padding-bottom: 10px;">
                            <div class="flat-field-labeled-stack" style="width: 100%;">
                                <span class="flat-field-top-label">Message / Questions (Optional)</span>
                                <textarea v-model="buyerMessage" rows="3" class="flat-raw-input"
                                    style="height: auto; resize: vertical; padding-top: 4px;"
                                    placeholder="e.g. Looking to schedule a site visit this weekend or check loan availability..."></textarea>
                            </div>
                        </div>

                        <div v-if="submitError" class="filter-vertical-row remove-bottom-gap">
                            <span class="flat-error-descriptor-text shake-error-cue">{{ submitError }}</span>
                        </div>

                        <div class="flat-btn-row-wrapper">
                            <button type="button" class="flat-full-width-action-btn"
                                :disabled="isSubmitting || enquiryProperties.length === 0" @click="handleSubmitEnquiry">
                                <svg class="flat-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                    stroke-width="2.5">
                                    <line x1="22" y1="2" x2="11" y2="13"></line>
                                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                </svg>
                                <span class="btn-label-text">
                                    {{
                                        isSubmitting
                                            ? 'Submitting Enquiry...'
                                            : `Submit Enquiry (${enquiryProperties.length} ${enquiryProperties.length === 1 ?
                                                'Property' : 'Properties'})`
                                    }}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
