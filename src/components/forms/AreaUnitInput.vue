<script setup lang="ts">
import { computed } from 'vue';
import { toSqFt, formatSqFt } from '@/utils/propertyFormatters';

export interface AreaUnitOption {
  label: string;
  multiplier: number;
}

const props = withDefaults(
  defineProps<{
    modelValue: number | null;
    unitMultiplier: number;
    unitOptions: AreaUnitOption[];
    label: string;
    readoutPrefix?: string;
    placeholder?: string;
    min?: number;
    step?: string;
    invalid?: boolean;
    iconType?: 'grid' | 'home';
  }>(),
  {
    readoutPrefix: 'Standardized Area',
    placeholder: 'e.g. 5',
    min: 0.01,
    step: 'any',
    invalid: false,
    iconType: 'grid'
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | null): void;
  (e: 'update:unitMultiplier', value: number): void;
}>();

const computedSqFt = computed<number>(() => toSqFt(props.modelValue, props.unitMultiplier));
const formattedReadout = computed<string>(() => formatSqFt(computedSqFt.value));

const onValueInput = (event: Event) => {
  const raw = (event.target as HTMLInputElement).value;
  emit('update:modelValue', raw === '' ? null : Number(raw));
};

const onUnitChange = (event: Event) => {
  emit('update:unitMultiplier', Number((event.target as HTMLSelectElement).value));
};
</script>

<template>
  <div class="vertical-input-group">
    <div class="split-field-flex-wrapper">
      <div class="flat-form-field split-primary-flex-cell" :class="{ 'is-invalid-field': invalid }">
        <svg v-if="iconType === 'home'" class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
          <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
        <svg v-else class="flat-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
          <line x1="3" y1="9" x2="21" y2="9"></line>
          <line x1="9" y1="21" x2="9" y2="9"></line>
        </svg>

        <div class="flat-field-labeled-stack">
          <span class="flat-field-top-label">{{ label }}</span>
          <input
            type="number"
            class="flat-raw-input"
            :placeholder="placeholder"
            :value="modelValue ?? ''"
            :min="min"
            :step="step"
            @input="onValueInput"
          />
        </div>
      </div>

      <div class="flat-form-field split-unit-flex-cell">
        <div class="flat-field-labeled-stack no-icon">
          <span class="flat-field-top-label">Unit</span>
          <select class="flat-raw-select" :value="unitMultiplier" @change="onUnitChange">
            <option v-for="unit in unitOptions" :key="unit.multiplier" :value="unit.multiplier">
              {{ unit.label }}
            </option>
          </select>
        </div>
        <svg class="flat-dropdown-indicator-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2.5">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
    </div>

    <span v-if="formattedReadout" class="live-conversion-readout animate-fade-in">
      {{ readoutPrefix }}: <strong>{{ formattedReadout }}</strong>
    </span>
  </div>
</template>
