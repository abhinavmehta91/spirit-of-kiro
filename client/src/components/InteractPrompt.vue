<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  show: boolean
  text?: string
  position?: 'top-center' | 'top-left' | 'top-right' | 'custom'
  tileSize?: number
  customTop?: string
  customLeft?: string
  customRight?: string
}

const props = withDefaults(defineProps<Props>(), {
  text: 'E',
  position: 'top-center',
  tileSize: 50
})

const positionStyles = computed(() => {
  if (props.position === 'custom') {
    return {
      top: props.customTop,
      left: props.customLeft,
      right: props.customRight
    }
  }

  const baseStyles: Record<string, string> = {
    top: `calc(-1.1 * ${props.tileSize}px)`
  }

  switch (props.position) {
    case 'top-center':
      baseStyles.left = '50%'
      baseStyles.transform = 'translateX(-50%)'
      break
    case 'top-left':
      baseStyles.left = `calc(2 * ${props.tileSize}px)`
      break
    case 'top-right':
      baseStyles.right = `calc(2 * ${props.tileSize}px)`
      break
  }

  return baseStyles
})
</script>

<template>
  <div v-if="show" class="interact-prompt" :style="positionStyles">
    {{ text }}
  </div>
</template>

<style scoped>
.interact-prompt {
  position: absolute;
  font-size: calc(0.5 * v-bind(tileSize) * 1px);
  font-weight: bold;
  color: white;
  text-shadow: 0 0 5px white;
  animation: pulse 1s infinite;
  background-color: black;
  padding: calc(0.1 * v-bind(tileSize) * 1px) calc(0.1 * v-bind(tileSize) * 1px);
  border-radius: calc(0.08 * v-bind(tileSize) * 1px);
  z-index: 1;
  line-height: 1;
  pointer-events: none;
}

@keyframes pulse {
  0% { opacity: 0.5; }
  50% { opacity: 1; }
  100% { opacity: 0.5; }
}
</style>
