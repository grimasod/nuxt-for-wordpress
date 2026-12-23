<template>
  <button class="underline decoration-sky-200 hover:decoration-sky-400" @click="toggleSim">
    The Simulation Experiment
  </button>
  <ModalPopup v-show="isOpen" @close-modal="toggleSim">
    <iframe
      src="https://sim.nazcasolution.com/"
      title="Simulation Experiment"
      width="400"
      height="300"
      class="w-full h-full"
    />
  </ModalPopup>
</template>

<script setup lang="ts">
const isOpen = ref(false)
const toggleSim = () => {
  isOpen.value = !isOpen.value
}
</script>
