<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  AdvertiserType,
  AdvertiserTypeLabels
} from '@/models/advertisementEnums';
import {
  PURPOSE_OPTIONS,
  CATEGORY_OPTIONS
} from '@/models/sellWizardEnums';
import type { PropertySearchScope } from '@/models/propertySearch';
import { usePropertySearch } from '@/composables/usePropertySearch';
import PropertySubFilterFields from '@/components/PropertySubFilterFields.vue';

const props = withDefaults(defineProps<{
  scope?: PropertySearchScope;
  radioGroupName?: string;
  submitLabel?: string;
}>(), {
  scope: 'all',
  radioGroupName: 'propertyCategory',
  submitLabel: 'Search Properties'
});

const route = useRoute();
const locationInputRef = ref<HTMLInputElement | null>(null);

const ADVERTISER_OPTIONS = [
  { value: AdvertiserType.INDIVIDUAL, label: AdvertiserTypeLabels[AdvertiserType.INDIVIDUAL] },
  { value: AdvertiserType.BUILDER, label: AdvertiserTypeLabels[AdvertiserType.BUILDER] },
  { value: AdvertiserType.BROKER, label: AdvertiserTypeLabels[AdvertiserType.BROKER] }
];

const {
  searchQuery,
  validationError,
  triggerShake,
  errorMessage,
  isResolvingLocation,
  dynamicPropertyTypes,
  hasLandSelected,
  availableAreaUnits,
  activeAreaSliderConfig,
  areaRangeLabel,
  areaMinPercent,
  areaMaxPercent,
  handleAreaUnitChange,
  handleAreaMinSliderInput,
  handleAreaMaxSliderInput,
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
  syncFromRoute,
  executePropertySearch
} = usePropertySearch(props.scope);

const toggleAdvertiserType = (val: number) => {
  const idx = searchQuery.value.advertiserTypes.indexOf(val);
  if (idx >= 0) searchQuery.value.advertiserTypes.splice(idx, 1);
  else searchQuery.value.advertiserTypes.push(val);
};

onMounted(() => {
  if (Object.keys(route.query).length > 0) {
    syncFromRoute();
  }
});

watch(() => route.query, (q) => {
  if (Object.keys(q).length > 0) {
    syncFromRoute();
  }
});

defineExpose({
  focusInput: () => locationInputRef.value?.focus()
});
</script>

<template>
  <div class="vertical-stack-form shadow-clipping-safe-zone">

    <!-- 1. Property Category [Private / Commercial] -->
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

    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <!-- 2. Property Type -->
    <div :class="{ 'shake-error-cue': triggerShake && searchQuery.category !== null && searchQuery.propertyTypes.length === 0 }">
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

    <!-- 3. Automatic Sub-Filters + Unit Selector & Dual-Handle Area Slider -->
    <template v-if="searchQuery.propertyTypes.length > 0">
      <PropertySubFilterFields
        :search-query="searchQuery"
        :has-land-selected="hasLandSelected"
      />

      <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

      <div class="vertical-input-group animate-fade-in">
        <div class="split-field-flex-wrapper">
          <div class="split-primary-flex-cell">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
              <span class="flat-section-caption-label" style="margin-bottom: 0;">Area Range</span>
              <span class="live-conversion-readout" style="font-weight: 800;">{{ areaRangeLabel }}</span>
            </div>

            <div class="dual-range-slider-wrapper">
              <div class="dual-range-track-bg"></div>
              <div class="dual-range-track-fill" :style="{
                left: `${areaMinPercent}%`,
                width: `${Math.max(0, areaMaxPercent - areaMinPercent)}%`
              }"></div>

              <input type="range" class="dual-range-input"
                :min="activeAreaSliderConfig.min"
                :max="activeAreaSliderConfig.max"
                :step="activeAreaSliderConfig.step"
                :style="{ zIndex: areaMinPercent > 85 ? 4 : 2 }"
                v-model.number="searchQuery.areaSliderMin"
                @input="handleAreaMinSliderInput" />
              <input type="range" class="dual-range-input"
                :min="activeAreaSliderConfig.min"
                :max="activeAreaSliderConfig.max"
                :step="activeAreaSliderConfig.step"
                :style="{ zIndex: 3 }"
                v-model.number="searchQuery.areaSliderMax"
                @input="handleAreaMaxSliderInput" />
            </div>

            <div style="display: flex; justify-content: space-between; margin-top: 6px;">
              <span class="tile-sub-caption">{{ activeAreaSliderConfig.min }} {{ activeAreaSliderConfig.label }}</span>
              <span class="tile-sub-caption">{{ activeAreaSliderConfig.max }}+ {{ activeAreaSliderConfig.label }}</span>
            </div>
          </div>

          <!-- Area Unit Selector Dropdown (Matching Sell Property Step 6) -->
          <div class="flat-form-field split-unit-flex-cell">
            <div class="flat-field-labeled-stack no-icon">
              <span class="flat-field-top-label">Unit</span>
              <select class="flat-raw-select" v-model.number="searchQuery.areaUnit" @change="handleAreaUnitChange">
                <option v-for="unit in availableAreaUnits" :key="unit.multiplier" :value="unit.multiplier">
                  {{ unit.label }}
                </option>
              </select>
            </div>
            <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </div>
        </div>
      </div>
    </template>

        <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <!-- 4. Transaction Purpose [Sale / Rent / Lease] + Dynamic Budget Sliders -->
    <div :class="{ 'shake-error-cue': triggerShake && searchQuery.purposes.length === 0 }"
      class="vertical-stack-form">
      <div>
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

      <div v-if="activeBudgetConfigs.length > 0"
        :class="{ 'budget-disabled-state': searchQuery.propertyTypes.length === 0 || searchQuery.category === null }"
        class="vertical-stack-form">
        <div v-for="cfg in activeBudgetConfigs" :key="cfg.purpose" class="animate-fade-in">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
            <span class="flat-section-caption-label" style="margin-bottom: 0;">{{ cfg.title }}</span>
            <span class="live-conversion-readout" style="font-weight: 800;">{{ getRangeLabel(cfg) }}</span>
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

    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <!-- 5. Location -->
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

    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <!-- 6. Advertiser Selection -->
    <div class="vertical-input-group" style="gap: 12px;">
      <div>
        <span class="flat-section-caption-label">Advertiser Selection</span>
        <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
          <label v-for="adv in ADVERTISER_OPTIONS" :key="adv.value" class="flat-radio-label-node"
            :class="{ 'is-active-node': searchQuery.advertiserTypes.includes(adv.value) }">
            <input type="checkbox" class="hidden-radio-input"
              :checked="searchQuery.advertiserTypes.includes(adv.value)"
              @change="toggleAdvertiserType(adv.value)" />
            <span class="custom-checkbox-square"></span>
            <span class="label-caption-string">{{ adv.label }}</span>
          </label>

          <label v-if="scope === 'all'" class="flat-radio-label-node"
            :class="{ 'is-active-node': searchQuery.verifiedOnly }">
            <input type="checkbox" class="hidden-radio-input" v-model="searchQuery.verifiedOnly" />
            <span class="custom-checkbox-square"></span>
            <span class="label-caption-string">Verified Only</span>
          </label>
        </div>
      </div>

      <div class="flat-form-field">
        <div class="flat-field-labeled-stack no-icon">
          <span class="flat-field-top-label">Advertiser Name (Optional)</span>
          <input type="text" v-model="searchQuery.advertiserName" class="flat-raw-input"
            placeholder="e.g. Bengal Skyline, Subrata..." @keyup.enter="executePropertySearch" />
        </div>
      </div>
    </div>

    <!-- Validation Error Alert -->
    <div v-if="validationError" class="filter-vertical-row animate-fade-in" style="margin-top: -6px; margin-bottom: -6px;">
      <span class="flat-error-descriptor-text">{{ errorMessage }}</span>
    </div>
    <div v-else class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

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
