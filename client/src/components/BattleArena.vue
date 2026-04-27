<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../stores/game'
import BattleFullscreen from './BattleFullscreen.vue'
import InteractPrompt from './InteractPrompt.vue'

const props = defineProps<{
  row: number
  col: number
  tileSize: number
  width: number
  depth: number
  height: number
  playerIsNear: boolean
}>()

const gameStore = useGameStore()
const showFullscreen = ref(false)

function handlePlayerInteraction() {
  if (!props.playerIsNear) return
  if (gameStore.heldItemId) {
    // Drop held item before opening
    gameStore.emitEvent('drop-item', { itemId: gameStore.heldItemId })
    gameStore.heldItemId = null
  }
  showFullscreen.value = true
}

let interactionListenerId: string

onMounted(() => {
  interactionListenerId = gameStore.addEventListener('player-interaction', handlePlayerInteraction)
})

onUnmounted(() => {
  gameStore.removeEventListener('player-interaction', interactionListenerId)
})
</script>

<template>
  <div>
    <!-- World object -->
    <div
      :style="{
        position: 'absolute',
        top: `${row * tileSize}px`,
        left: `${col * tileSize}px`,
        width: `${width * tileSize}px`,
        height: `${depth * tileSize}px`,
        border: gameStore.debug ? '1px solid red' : 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }"
    >
      <InteractPrompt :show="playerIsNear" :tile-size="tileSize" />

      <!-- Portal visual -->
      <div class="portal-wrap" :class="{ 'portal-active': playerIsNear }">
        <div class="portal-ring portal-ring-outer" />
        <div class="portal-ring portal-ring-mid" />
        <div class="portal-ring portal-ring-inner" />
        <div class="portal-core">⚔️</div>
      </div>

      <div class="arena-label" :class="{ 'arena-label-active': playerIsNear }">
        Battle Arena
      </div>
    </div>

    <BattleFullscreen :show="showFullscreen" @close="showFullscreen = false" />
  </div>
</template>

<style scoped>
.portal-wrap {
  position: relative;
  width: calc(v-bind(tileSize) * v-bind(width) * 0.7px);
  height: calc(v-bind(tileSize) * v-bind(width) * 0.7px);
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.6));
  transition: filter 0.3s ease;
}

.portal-wrap.portal-active {
  filter: drop-shadow(0 0 20px rgba(168, 85, 247, 0.8));
}

.portal-ring {
  position: absolute;
  border-radius: 50%;
  border-style: solid;
  animation: spin linear infinite;
}

.portal-ring-outer {
  inset: 0;
  border-width: 4px;
  border-color: rgba(168, 85, 247, 0.7) transparent rgba(168, 85, 247, 0.7) transparent;
  animation-duration: 4s;
}

.portal-ring-mid {
  inset: 14%;
  border-width: 3px;
  border-color: transparent rgba(192, 132, 252, 0.8) transparent rgba(192, 132, 252, 0.8);
  animation-duration: 3s;
  animation-direction: reverse;
}

.portal-ring-inner {
  inset: 28%;
  border-width: 2px;
  border-color: rgba(216, 180, 254, 0.9) transparent rgba(216, 180, 254, 0.9) transparent;
  animation-duration: 2s;
}

.portal-core {
  position: relative;
  font-size: calc(v-bind(tileSize) * v-bind(width) * 0.22px);
  z-index: 2;
  animation: pulse 2s ease-in-out infinite;
}

.arena-label {
  margin-top: 4px;
  font-size: calc(v-bind(tileSize) * 0.18px);
  color: rgba(192, 132, 252, 0.7);
  text-align: center;
  text-shadow: 0 0 6px rgba(168, 85, 247, 0.5);
  font-weight: bold;
  letter-spacing: 0.05em;
  transition: color 0.3s, text-shadow 0.3s;
  white-space: nowrap;
}

.arena-label-active {
  color: #c084fc;
  text-shadow: 0 0 12px rgba(192, 132, 252, 0.9);
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50%       { transform: scale(1.12); }
}
</style>
