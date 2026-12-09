<script setup lang="ts">
import { computed } from 'vue';
import { AdvertisementPropertyType } from '@/models/advertisementEnums';
import {
  PRIVATE_LAND_TYPE_OPTIONS,
  COMMERCIAL_LAND_TYPE_OPTIONS,
  LAND_ROAD_WIDTH_FILTER_OPTIONS,
  FLAT_BHK_OPTIONS,
  ROAD_FACING_OPTIONS,
  OFFICE_FURNISHED_OPTIONS
} from '@/models/propertyOptions';
import type { createEmptySearchQuery } from '@/composables/usePropertySearch';

type SearchQueryDraft = ReturnType<typeof createEmptySearchQuery>;

const props = defineProps<{
  searchQuery: SearchQueryDraft;
  hasLandSelected: boolean;
}>();

const availableLandTypes = computed<string[]>(() => {
  const types: string[] = [];
  if (props.searchQuery.propertyTypes.includes(AdvertisementPropertyType.PRIVATE_LAND)) {
    types.push(...PRIVATE_LAND_TYPE_OPTIONS);
  }
  if (props.searchQuery.propertyTypes.includes(AdvertisementPropertyType.COMMERCIAL_LAND)) {
    types.push(...COMMERCIAL_LAND_TYPE_OPTIONS);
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
  <!-- Land / Plot Specifications (Bound to polymorphic searchQuery.landSearch) -->
  <template v-if="hasLandSelected && availableLandTypes.length > 0">
    <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

    <div class="vertical-input-group animate-fade-in">
      <span class="flat-section-caption-label">Land Classification</span>
      <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
        <label v-for="lt in availableLandTypes" :key="lt" class="flat-radio-label-node"
          :class="{ 'is-active-node': searchQuery.landSearch.landTypes.includes(lt) }">
          <input type="checkbox" class="hidden-radio-input" :checked="searchQuery.landSearch.landTypes.includes(lt)"
            @change="toggleItem(searchQuery.landSearch.landTypes, lt)" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">{{ lt }}</span>
        </label>
      </div>
    </div>

    <div class="two-col-field-row animate-fade-in">
      <!-- Road Facing Dropdown -->
      <div class="flat-form-field">
        <div class="flat-field-labeled-stack no-icon">
          <span class="flat-field-top-label">Road Facing</span>
          <select class="flat-raw-select"
            :value="searchQuery.landSearch.roadFacings[0] || ''"
            @change="searchQuery.landSearch.roadFacings = ($event.target as HTMLSelectElement).value ? [($event.target as HTMLSelectElement).value] : []">
            <option value="">Any Direction</option>
            <option v-for="dir in ROAD_FACING_OPTIONS" :key="`land-dir-${dir}`" :value="dir">
              {{ dir }}
            </option>
          </select>
        </div>
        <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>

      <!-- Minimum Road Width Dropdown -->
      <div class="flat-form-field">
        <div class="flat-field-labeled-stack no-icon">
          <span class="flat-field-top-label">Min Road Width</span>
          <select class="flat-raw-select" v-model="searchQuery.landSearch.minRoadWidth">
            <option :value="undefined">Any Width</option>
            <option v-for="rw in LAND_ROAD_WIDTH_FILTER_OPTIONS" :key="`rw-${rw.value}`" :value="rw.value">
              {{ rw.label }}
            </option>
          </select>
        </div>
        <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
    </div>

    <div class="vertical-input-group animate-fade-in">
      <span class="flat-section-caption-label">Plot Features</span>
      <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
        <label class="flat-radio-label-node" :class="{ 'is-active-node': searchQuery.landSearch.boundaryWall === true }">
          <input type="checkbox" class="hidden-radio-input"
            :checked="searchQuery.landSearch.boundaryWall === true"
            @change="searchQuery.landSearch.boundaryWall = ($event.target as HTMLInputElement).checked ? true : undefined" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">Boundary Wall</span>
        </label>

        <label class="flat-radio-label-node" :class="{ 'is-active-node': searchQuery.landSearch.cornerPlot === true }">
          <input type="checkbox" class="hidden-radio-input"
            :checked="searchQuery.landSearch.cornerPlot === true"
            @change="searchQuery.landSearch.cornerPlot = ($event.target as HTMLInputElement).checked ? true : undefined" />
          <span class="custom-checkbox-square"></span>
          <span class="label-caption-string">Corner Plot</span>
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

      <div class="borderless-flat-radio-row mobile-wrapping-radio-row">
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

    <div class="flat-form-field animate-fade-in">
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