<script setup lang="ts">
import { computed } from 'vue';
import { AdvertisementPropertyType } from '@/models/advertisementEnums';
import {
  FLAT_BHK_OPTIONS,
  ROAD_FACING_OPTIONS,
  OFFICE_FURNISHED_OPTIONS
} from '@/models/sellWizardEnums';
import type { createEmptySearchQuery } from '@/composables/usePropertySearch';

type SearchQueryDraft = ReturnType<typeof createEmptySearchQuery>;

const props = defineProps<{
  searchQuery: SearchQueryDraft;
  hasLandSelected: boolean;
}>();

const PRIVATE_LAND_TYPES = ['Vastu / Bastu', 'Sali / Agricultural'];
const COMMERCIAL_LAND_TYPES = ['Commercial / Non-Agricultural', 'Industrial'];

const availableLandTypes = computed<string[]>(() => {
  const types: string[] = [];
  if (props.searchQuery.propertyTypes.includes(AdvertisementPropertyType.PRIVATE_LAND)) {
    types.push(...PRIVATE_LAND_TYPES);
  }
  if (props.searchQuery.propertyTypes.includes(AdvertisementPropertyType.COMMERCIAL_LAND)) {
    types.push(...COMMERCIAL_LAND_TYPES);
  }
  return types;
});

const toggleItem = <T>(arr: T[], val: T) => {
  const idx = arr.indexOf(val);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(val);
};
</script>

<template>
  <!-- Land / Plot Classification (Category-Specific West Bengal Land Types) -->
  <template v-if="hasLandSelected && availableLandTypes.length > 0">
    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <div class="vertical-input-group animate-fade-in">
      <span class="flat-section-caption-label">Land Classification</span>
      <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
        <label v-for="lt in availableLandTypes" :key="lt" class="flat-radio-label-node"
          :class="{ 'is-active-node': searchQuery.landTypes.includes(lt) }">
          <input type="checkbox" class="hidden-radio-input" :checked="searchQuery.landTypes.includes(lt)"
            @change="toggleItem(searchQuery.landTypes, lt)" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">{{ lt }}</span>
        </label>
      </div>
    </div>
  </template>

  <!-- Flat Specifications -->
  <template v-if="searchQuery.propertyTypes.includes(AdvertisementPropertyType.FLAT)">
    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <div class="vertical-input-group animate-fade-in">
      <span class="flat-section-caption-label">Flat Configuration (BHK)</span>
      <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
        <label v-for="bhk in FLAT_BHK_OPTIONS" :key="bhk" class="flat-radio-label-node"
          :class="{ 'is-active-node': searchQuery.flatTypes.includes(bhk) }">
          <input type="checkbox" class="hidden-radio-input" :checked="searchQuery.flatTypes.includes(bhk)"
            @change="toggleItem(searchQuery.flatTypes, bhk)" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">{{ bhk }}</span>
        </label>
      </div>

      <div class="borderless-flat-radio-row mobile-wrapping-radio-row" style="margin-top: 6px;">
        <label class="flat-radio-label-node" :class="{ 'is-active-node': searchQuery.flatCommunity }">
          <input type="checkbox" class="hidden-radio-input" v-model="searchQuery.flatCommunity" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">Gated Community</span>
        </label>
        <label class="flat-radio-label-node" :class="{ 'is-active-node': searchQuery.flatLift }">
          <input type="checkbox" class="hidden-radio-input" v-model="searchQuery.flatLift" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">Lift Available</span>
        </label>
      </div>
    </div>
  </template>

  <!-- House Specifications -->
  <template v-if="searchQuery.propertyTypes.includes(AdvertisementPropertyType.HOUSE)">
    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <div class="flat-form-field split-unit-flex-cell animate-fade-in">
      <div class="flat-field-labeled-stack no-icon">
        <span class="flat-field-top-label">House Road Facing Direction</span>
        <select class="flat-raw-select"
          :value="searchQuery.houseRoadFacings[0] || ''"
          @change="searchQuery.houseRoadFacings = ($event.target as HTMLSelectElement).value ? [($event.target as HTMLSelectElement).value] : []">
          <option value="">Any Direction</option>
          <option v-for="dir in ROAD_FACING_OPTIONS" :key="dir" :value="dir">
            {{ dir }}
          </option>
        </select>
      </div>
      <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    </div>
  </template>

  <!-- Office Specifications -->
  <template v-if="searchQuery.propertyTypes.includes(AdvertisementPropertyType.OFFICE)">
    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <div class="vertical-input-group animate-fade-in">
      <span class="flat-section-caption-label">Office Furnishing Status</span>
      <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
        <label v-for="f in OFFICE_FURNISHED_OPTIONS" :key="`off-${f}`" class="flat-radio-label-node"
          :class="{ 'is-active-node': searchQuery.officeFurnishedTypes.includes(f) }">
          <input type="checkbox" class="hidden-radio-input" :checked="searchQuery.officeFurnishedTypes.includes(f)"
            @change="toggleItem(searchQuery.officeFurnishedTypes, f)" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">{{ f }}</span>
        </label>
      </div>
    </div>
  </template>
</template>
