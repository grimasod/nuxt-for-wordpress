<template>
  <button class="px-2 py-1 b-0 bg-none text-zinc-800">
    <SvgIcon :icon="props.icon" />
  </button>
</template>

<script setup lang="ts">
import type { IconName } from '@/types/wordpress'

const props = defineProps<{
  icon: IconName
}>()
</script>
