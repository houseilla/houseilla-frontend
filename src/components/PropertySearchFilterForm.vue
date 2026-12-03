<script setup lang="ts">
import { ref } from 'vue';
import {
    PURPOSE_OPTIONS,
    CATEGORY_OPTIONS
} from '@/models/sellWizardEnums';
import type { PropertySearchScope } from '@/models/propertySearch';
import { usePropertySearchFilters } from '@/composables/usePropertySearchFilters';

const props = withDefaults(defineProps<{
    scope?: PropertySearchScope;
    radioGroupName?: string;
    submitLabel?: string;
}>(), {
    scope: 'all',
    radioGroupName: 'propertyCategory',
    submitLabel: 'Search Properties'
});

const locationInputRef = ref<HTMLInputElement | null>(null);

const {
    searchQuery,
    validationError,
    triggerShake,
    errorMessage,
    isResolvingLocation,
    dynamicPropertyTypes,
    activeBudgetConfigs,
    getBudgetRange,
    formatPurposePrice,
    getRangeLabel,
    getMinPercent,
    getMaxPercent,
    handleMinSliderInput,
    handleMaxSliderInput,
    handleCategoryChange,
    handlePurposeChange,
    handleTypeChange,
    executePropertySearch
} = usePropertySearchFilters(props.scope);

defineExpose({
    focusInput: () => locationInputRef.value?.focus()
});
</script>

<template>
    <div class="vertical-stack-form shadow-clipping-safe-zone">

        <!-- ROW 1: Property Category Selection -->
        <div :class="{ 'shake-error-cue': triggerShake && searchQuery.category === null }">
            <span class="flat-section-caption-label">Property Category</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row"
                :class="{ 'is-invalid-field': validationError && searchQuery.category === null }">
                <label v-for="cat in CATEGORY_OPTIONS" :key="cat.value" class="flat-radio-label-node"
                    :class="{ 'is-active-node': searchQuery.category === cat.value }">
                    <input type="radio" :name="radioGroupName" :value="cat.value" v-model="searchQuery.category"
                        @change="handleCategoryChange" class="hidden-radio-input" />
                    <span class="custom-radio-dot"></span>
                    <span class="label-caption-string">{{ cat.label }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container">
            <span class="horizontal-hairline-divider"></span>
        </div>

        <!-- ROW 2: Transaction Purpose Checkboxes -->
        <div :class="{ 'shake-error-cue': triggerShake && searchQuery.purposes.length === 0 }">
            <span class="flat-section-caption-label">Transaction Purpose</span>
            <div class="borderless-flat-radio-row mobile-wrapping-radio-row"
                :class="{ 'is-invalid-field': validationError && searchQuery.purposes.length === 0 }">
                <label v-for="opt in PURPOSE_OPTIONS" :key="opt.value" class="flat-radio-label-node"
                    :class="{ 'is-active-node': searchQuery.purposes.includes(opt.value) }">
                    <input type="checkbox" :value="opt.value" v-model="searchQuery.purposes"
                        @change="handlePurposeChange" class="hidden-radio-input" />
                    <span class="custom-checkbox-square"></span>
                    <span class="label-caption-string">{{ opt.label }}</span>
                </label>
            </div>
        </div>

        <div class="divider-line-container">
            <span class="horizontal-hairline-divider"></span>
        </div>

        <!-- ROW 3: Dynamic Property Type Checkboxes -->
        <div
            :class="{ 'shake-error-cue': triggerShake && searchQuery.category !== null && searchQuery.propertyTypes.length === 0 }">
            <span class="flat-section-caption-label">Property Type</span>
            <div class="filter-vertical-row remove-bottom-gap">
                <span v-if="searchQuery.category === null" class="category-selection-required-prompt">
                    Please select a category above to view available property types.
                </span>

                <div v-else class="borderless-flat-radio-row mobile-wrapping-radio-row animate-fade-in"
                    :class="{ 'is-invalid-field': validationError && searchQuery.propertyTypes.length === 0 }">
                    <label v-for="item in dynamicPropertyTypes" :key="item.value" class="flat-radio-label-node"
                        :class="{ 'is-active-node': searchQuery.propertyTypes.includes(item.value) }">
                        <input type="checkbox" :value="item.value" v-model="searchQuery.propertyTypes"
                            @change="handleTypeChange" class="hidden-radio-input" />
                        <span class="custom-checkbox-square"></span>
                        <span class="label-caption-string">{{ item.label }}</span>
                    </label>
                </div>
            </div>
        </div>

        <div class="divider-line-container">
            <span class="horizontal-hairline-divider"></span>
        </div>

        <!-- ROW 4: Purpose-Specific Dual-Handle Budget Sliders -->
        <div style="display: flex; flex-direction: column; gap: 16px;">
            <div v-if="activeBudgetConfigs.length === 0">
                <span class="flat-section-caption-label">Budget Range</span>
                <div class="filter-vertical-row remove-bottom-gap">
                    <span class="category-selection-required-prompt">
                        Please select a transaction purpose above to configure budget range.
                    </span>
                </div>
            </div>

            <div v-else
                :class="{ 'budget-disabled-state': searchQuery.propertyTypes.length === 0 || searchQuery.category === null }"
                style="display: flex; flex-direction: column; gap: 16px;">
                <div v-for="cfg in activeBudgetConfigs" :key="cfg.purpose" class="animate-fade-in">
                    <div
                        style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                        <span class="flat-section-caption-label" style="margin-bottom: 0;">
                            {{ cfg.title }}
                        </span>
                        <span class="live-conversion-readout" style="font-weight: 800;">
                            {{ getRangeLabel(cfg) }}
                        </span>
                    </div>

                    <div class="dual-range-slider-wrapper">
                        <div class="dual-range-track-bg"></div>
                        <div class="dual-range-track-fill" :style="{
                            left: `${getMinPercent(cfg)}%`,
                            width: `${Math.max(0, getMaxPercent(cfg) - getMinPercent(cfg))}%`
                        }"></div>

                        <input type="range" class="dual-range-input" :min="cfg.min" :max="cfg.max" :step="cfg.step"
                            :style="{ zIndex: getMinPercent(cfg) > 85 ? 4 : 2 }"
                            :disabled="searchQuery.propertyTypes.length === 0 || searchQuery.category === null"
                            v-model.number="getBudgetRange(cfg).min" @input="handleMinSliderInput(cfg)" />
                        <input type="range" class="dual-range-input" :min="cfg.min" :max="cfg.max" :step="cfg.step"
                            :style="{ zIndex: 3 }"
                            :disabled="searchQuery.propertyTypes.length === 0 || searchQuery.category === null"
                            v-model.number="getBudgetRange(cfg).max" @input="handleMaxSliderInput(cfg)" />
                    </div>

                    <div style="display: flex; justify-content: space-between; margin-top: 6px;">
                        <span class="tile-sub-caption">{{ formatPurposePrice(cfg.min, cfg.isMonthly) }}</span>
                        <span class="tile-sub-caption">{{ formatPurposePrice(cfg.max, cfg.isMonthly) }}+</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="divider-line-container">
            <span class="horizontal-hairline-divider"></span>
        </div>

        <!-- ROW 5: Location Entry Search Box -->
        <div class="filter-vertical-row">
            <div class="flat-form-field">
                <svg class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input ref="locationInputRef" type="text" class="flat-raw-input"
                    placeholder="Search by city, area name, or PIN..." v-model="searchQuery.locationText"
                    @keyup.enter="executePropertySearch" />
            </div>
        </div>

        <!-- Validation Error Alert -->
        <div v-if="validationError" class="filter-vertical-row animate-fade-in"
            style="margin-top: -6px; margin-bottom: -6px;">
            <span class="flat-error-descriptor-text">
                {{ errorMessage }}
            </span>
        </div>

        <div v-else class="divider-line-container">
            <span class="horizontal-hairline-divider"></span>
        </div>

        <!-- Search Submit Button -->
        <div class="filter-vertical-row">
            <div class="flat-btn-row-wrapper">
                <button @click="executePropertySearch" :disabled="isResolvingLocation"
                    class="flat-full-width-action-btn" type="button">
                    <svg class="flat-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <span class="btn-label-text">
                        {{ isResolvingLocation ? 'Searching Properties...' : submitLabel }}
                    </span>
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.budget-disabled-state {
    opacity: 0.35;
    pointer-events: none;
    filter: grayscale(1);
    transition: opacity 0.3s cubic-bezier(0.23, 1, 0.32, 1);
}

.dual-range-slider-wrapper {
    position: relative;
    width: 100%;
    height: 24px;
    display: flex;
    align-items: center;
}

.dual-range-track-bg {
    position: absolute;
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background-color: rgba(0, 0, 0, 0.1);
}

[data-theme="dark"] .dual-range-track-bg {
    background-color: rgba(255, 255, 255, 0.12);
}

.dual-range-track-fill {
    position: absolute;
    height: 6px;
    border-radius: 999px;
    background-color: var(--accent-color);
    pointer-events: none;
}

.dual-range-input {
    position: absolute;
    width: 100%;
    height: 6px;
    background: transparent;
    pointer-events: none;
    appearance: none;
    -webkit-appearance: none;
    margin: 0;
}

.dual-range-input::-webkit-slider-thumb {
    pointer-events: auto;
    appearance: none;
    -webkit-appearance: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background-color: var(--accent-color);
    border: 2.5px solid var(--bg-color);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    cursor: grab;
    transition: transform 0.15s ease;
}

.dual-range-input::-webkit-slider-thumb:hover {
    transform: scale(1.12);
}

.dual-range-input::-webkit-slider-thumb:active {
    cursor: grabbing;
}

.dual-range-input::-moz-range-thumb {
    pointer-events: auto;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background-color: var(--accent-color);
    border: 2.5px solid var(--bg-color);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    cursor: grab;
}

</style>
