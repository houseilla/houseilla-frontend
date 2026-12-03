<script setup lang="ts">
import { ref } from 'vue';
import PropertySearchFilterForm from '../../../components/PropertySearchFilterForm.vue';

const filterFormRef = ref<InstanceType<typeof PropertySearchFilterForm> | null>(null);

defineExpose({
  focusInput: () => filterFormRef.value?.focusInput()
});
</script>

<template>
  <PropertySearchFilterForm
    ref="filterFormRef"
    scope="all"
    radio-group-name="buyCategory"
    submit-label="Search Properties"
  />
</template>