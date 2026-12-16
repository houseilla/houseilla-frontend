<script setup lang="ts">
withDefaults(
  defineProps<{
    validationError: boolean;
    errorMessage: string;
    isSubmitting: boolean;
    submitLabel?: string;
    submittingLabel?: string;
  }>(),
  {
    submitLabel: 'Save & Proceed to Media',
    submittingLabel: 'Saving Specifications...'
  }
);

const emit = defineEmits<{
  (e: 'submit'): void;
}>();
</script>

<template>
  <div v-if="validationError" class="filter-vertical-row remove-bottom-gap">
    <span class="flat-error-descriptor-text shake-error-cue">
      {{ errorMessage }}
    </span>
  </div>

  <div class="divider-line-container"><span class="horizontal-hairline-divider"></span></div>

  <div class="flat-btn-row-wrapper">
    <button @click="emit('submit')" :disabled="isSubmitting" class="flat-full-width-action-btn" type="button">
      <svg class="flat-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
        stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 11 12 14 22 4"></polyline>
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
      </svg>
      <span class="btn-label-text">
        {{ isSubmitting ? submittingLabel : submitLabel }}
      </span>
    </button>
  </div>
</template>
