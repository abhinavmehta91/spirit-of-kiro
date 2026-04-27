<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../stores/game'
import { useEscapeKeyHandler } from '../composables/useEscapeKeyHandler'
import ItemPreview from './ItemPreview.vue'
import { getRarityClass } from '../utils/items'

const gameStore = useGameStore()

const props = defineProps<{
  show: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

// ── State ──────────────────────────────────────────────────────────────────
type BattlePhase = 'equip' | 'fighting' | 'result'

const phase = ref<BattlePhase>('equip')
const selectedItemIds = ref<string[]>([])
const monster = ref<any>(null)
const narrative = ref('')
const outcome = ref<any>(null)
const hoveredItem = ref<any>(null)
const hoveredItemPosition = ref({ x: 0, y: 0 })

// ── Inventory ──────────────────────────────────────────────────────────────
const mainInventoryIds = gameStore.useInventory(`${gameStore.userId}:main`)
const mainInventory = computed(() =>
  mainInventoryIds.value.map(id => gameStore.useItem(id).value).filter(Boolean)
)

// ── Computed ───────────────────────────────────────────────────────────────
const canFight = computed(() => selectedItemIds.value.length > 0 && phase.value === 'equip')

const selectedItems = computed(() =>
  selectedItemIds.value.map(id => gameStore.useItem(id).value).filter(Boolean)
)

const outcomeIsWin = computed(() => outcome.value?.result === 'win')

// ── Item selection ─────────────────────────────────────────────────────────
function toggleItem(item: any) {
  if (phase.value !== 'equip') return
  const idx = selectedItemIds.value.indexOf(item.id)
  if (idx !== -1) {
    selectedItemIds.value.splice(idx, 1)
  } else if (selectedItemIds.value.length < 3) {
    selectedItemIds.value.push(item.id)
  }
}

// ── Battle ─────────────────────────────────────────────────────────────────
let battleMonsterListenerId: string
let battleNarrativeListenerId: string
let battleOutcomeListenerId: string
let battleDoneListenerId: string

function sendToBattle() {
  if (!canFight.value) return
  phase.value = 'fighting'
  narrative.value = ''
  monster.value = null
  outcome.value = null

  battleMonsterListenerId = gameStore.addEventListener('battle-monster', (data) => {
    monster.value = data?.monster ?? null
  })

  battleNarrativeListenerId = gameStore.addEventListener('battle-narrative', (data) => {
    if (data?.chunk) narrative.value += data.chunk
  })

  battleOutcomeListenerId = gameStore.addEventListener('battle-outcome', (data) => {
    outcome.value = data
    // If we won, refresh main inventory to show the new loot
    if (data?.result === 'win') {
      gameStore.listInventory(`${gameStore.userId}:main`)
    }
    // If we lost, refresh items so damage updates are reflected
    if (data?.result === 'lose' && data.damagedItems?.length) {
      for (const item of data.damagedItems) {
        gameStore.upsertItem(item)
      }
    }
    // Update gold
    if (data?.gold !== undefined) {
      gameStore.emitEvent('gold-update', { gold: data.gold })
    }
  })

  battleDoneListenerId = gameStore.addEventListener('battle-done', () => {
    phase.value = 'result'
    cleanup()
  })

  gameStore.startBattle(selectedItemIds.value)
}

function cleanup() {
  if (battleMonsterListenerId) gameStore.removeEventListener('battle-monster', battleMonsterListenerId)
  if (battleNarrativeListenerId) gameStore.removeEventListener('battle-narrative', battleNarrativeListenerId)
  if (battleOutcomeListenerId) gameStore.removeEventListener('battle-outcome', battleOutcomeListenerId)
  if (battleDoneListenerId) gameStore.removeEventListener('battle-done', battleDoneListenerId)
}

function reset() {
  phase.value = 'equip'
  selectedItemIds.value = []
  monster.value = null
  narrative.value = ''
  outcome.value = null
}

function handleClose() {
  cleanup()
  reset()
  emit('close')
}

// ── Tooltip ────────────────────────────────────────────────────────────────
function handleItemMouseEnter(event: MouseEvent, item: any) {
  hoveredItem.value = item
  const target = event.currentTarget as HTMLElement
  if (!target) return
  const rect = target.getBoundingClientRect()
  const tooltipWidth = 500
  const tooltipHeight = 350
  let x = rect.left - tooltipWidth / 2 - 10
  let y = rect.bottom + 10
  if (x + tooltipWidth > window.innerWidth) x = window.innerWidth - tooltipWidth - 10
  if (x < 0) x = 10
  if (y + tooltipHeight > window.innerHeight) y = rect.top - tooltipHeight - 10
  hoveredItemPosition.value = { x, y }
}

function handleItemMouseLeave() {
  hoveredItem.value = null
}

// ── Focus / escape ─────────────────────────────────────────────────────────
watch(
  () => props.show,
  (val) => {
    if (val) gameStore.pushFocus('battle-fullscreen')
    else gameStore.popFocus()
  }
)

useEscapeKeyHandler('battle-fullscreen', (event) => {
  if (event.key === 'Escape' && props.show) {
    handleClose()
    return true
  }
  return false
})

onUnmounted(cleanup)
</script>

<template>
  <div v-if="show" class="battle-overlay">
    <div class="battle-container">

      <!-- Header -->
      <div class="battle-header">
        <div class="battle-title">⚔️ Battle Arena</div>
        <button class="close-btn" @click="handleClose">Back</button>
      </div>

      <!-- EQUIP PHASE -->
      <div v-if="phase === 'equip'" class="equip-phase">
        <p class="phase-hint">Select up to 3 items from your inventory to equip your champion.</p>

        <div class="inventory-grid">
          <div
            v-for="item in mainInventory"
            :key="item.id"
            class="inv-slot"
            :class="{
              'selected': selectedItemIds.includes(item.id),
              [getRarityClass(item.value)]: true
            }"
            @click="toggleItem(item)"
            @mouseenter="handleItemMouseEnter($event, item)"
            @mouseleave="handleItemMouseLeave"
          >
            <img :src="item.imageUrl" :alt="item.name" class="inv-img" />
            <div class="inv-name">{{ item.name }}</div>
            <div v-if="selectedItemIds.includes(item.id)" class="selected-badge">✓</div>
          </div>

          <div v-if="mainInventory.length === 0" class="empty-hint">
            Your inventory is empty. Pull some items from the dispenser first!
          </div>
        </div>

        <!-- Selected loadout preview -->
        <div v-if="selectedItems.length > 0" class="loadout-preview">
          <div class="loadout-label">Champion's Loadout</div>
          <div class="loadout-items">
            <div v-for="item in selectedItems" :key="item.id" class="loadout-item">
              <img :src="item.imageUrl" :alt="item.name" class="loadout-img" />
              <span class="loadout-name">{{ item.name }}</span>
            </div>
          </div>
        </div>

        <button
          class="fight-btn"
          :disabled="!canFight"
          @click="sendToBattle"
        >
          ⚔️ Send to Battle!
        </button>
      </div>

      <!-- FIGHTING PHASE -->
      <div v-else-if="phase === 'fighting'" class="fighting-phase">
        <div class="battle-columns">

          <!-- Left: Loadout -->
          <div class="column loadout-column">
            <div class="column-title">Your Champion</div>
            <div class="loadout-list">
              <div v-for="item in selectedItems" :key="item.id" class="loadout-card">
                <img :src="item.imageUrl" :alt="item.name" class="loadout-card-img" />
                <div class="loadout-card-name">{{ item.name }}</div>
              </div>
            </div>
          </div>

          <!-- Center: Narrative -->
          <div class="column narrative-column">
            <div class="column-title">Battle</div>
            <div class="narrative-box">
              <span class="narrative-text">{{ narrative }}</span>
              <span v-if="!narrative" class="narrative-waiting">
                <span class="dot-pulse">Entering the arena</span>
              </span>
            </div>
          </div>

          <!-- Right: Monster -->
          <div class="column monster-column">
            <div class="column-title">The Monster</div>
            <div v-if="monster" class="monster-card">
              <div class="monster-name">{{ monster.name }}</div>
              <div class="monster-power">Power: {{ monster.power_level }}/100</div>
              <div class="monster-desc">{{ monster.description }}</div>
              <div v-if="monster.abilities?.length" class="monster-abilities">
                <div class="abilities-label">Abilities</div>
                <ul>
                  <li v-for="(ab, i) in monster.abilities" :key="i">{{ ab }}</li>
                </ul>
              </div>
              <div v-if="monster.weakness" class="monster-weakness">
                ⚡ Weak against: {{ monster.weakness }}
              </div>
            </div>
            <div v-else class="monster-waiting">
              <span class="dot-pulse">Summoning monster</span>
            </div>
          </div>

        </div>
      </div>

      <!-- RESULT PHASE -->
      <div v-else-if="phase === 'result'" class="result-phase">
        <div class="battle-columns">

          <!-- Left: Loadout (with damage if lost) -->
          <div class="column loadout-column">
            <div class="column-title">Your Champion</div>
            <div class="loadout-list">
              <div v-for="item in selectedItems" :key="item.id" class="loadout-card">
                <img :src="item.imageUrl" :alt="item.name" class="loadout-card-img" />
                <div class="loadout-card-name">{{ item.name }}</div>
                <div
                  v-if="!outcomeIsWin && outcome?.damagedItems?.find((d: any) => d.id === item.id)"
                  class="damage-badge"
                >
                  💥 Damaged
                </div>
              </div>
            </div>
          </div>

          <!-- Center: Narrative + Outcome -->
          <div class="column narrative-column">
            <div class="column-title">Battle</div>
            <div class="narrative-box">
              <span class="narrative-text">{{ narrative }}</span>
            </div>

            <!-- Outcome banner -->
            <div v-if="outcome" class="outcome-banner" :class="outcomeIsWin ? 'outcome-win' : 'outcome-lose'">
              <div class="outcome-title">{{ outcomeIsWin ? '🏆 Victory!' : '💀 Defeated!' }}</div>
              <div class="outcome-reason">{{ outcome.reason }}</div>
              <div v-if="outcomeIsWin && outcome.gold_reward" class="outcome-gold">
                +{{ outcome.gold_reward }} gold
              </div>
            </div>
          </div>

          <!-- Right: Monster + Loot -->
          <div class="column monster-column">
            <div class="column-title">{{ outcomeIsWin ? 'Monster Slain' : 'The Monster' }}</div>
            <div v-if="monster" class="monster-card" :class="{ 'monster-defeated': outcomeIsWin }">
              <div class="monster-name">{{ monster.name }}</div>
              <div class="monster-power">Power: {{ monster.power_level }}/100</div>
            </div>

            <!-- Loot -->
            <div v-if="outcomeIsWin && outcome?.loot" class="loot-card">
              <div class="loot-label">🎁 Loot Dropped!</div>
              <img
                v-if="outcome.loot.imageUrl"
                :src="outcome.loot.imageUrl"
                :alt="outcome.loot.name"
                class="loot-img"
              />
              <div class="loot-name">{{ outcome.loot.name }}</div>
              <div class="loot-desc">{{ outcome.loot.description }}</div>
            </div>
          </div>

        </div>

        <div class="result-actions">
          <button class="fight-btn" @click="reset">Fight Again</button>
          <button class="close-btn-large" @click="handleClose">Leave Arena</button>
        </div>
      </div>

    </div>

    <!-- Item tooltip -->
    <ItemPreview
      v-if="hoveredItem"
      :item="hoveredItem"
      position="fixed"
      :style="{
        left: hoveredItemPosition.x + 'px',
        top: hoveredItemPosition.y + 'px',
        maxHeight: '80vh',
        overflowY: 'auto'
      }"
    />
  </div>
</template>

<style scoped>
/* ── Overlay ── */
.battle-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.92);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.battle-container {
  width: min(95vw, 1100px);
  max-height: 90vh;
  background: linear-gradient(160deg, #0d0d1a 0%, #1a0d2e 100%);
  border: 1px solid rgba(150, 80, 255, 0.4);
  border-radius: 16px;
  box-shadow: 0 0 60px rgba(120, 40, 255, 0.3), inset 0 0 40px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ── Header ── */
.battle-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid rgba(150, 80, 255, 0.25);
  background: rgba(0, 0, 0, 0.3);
}

.battle-title {
  font-size: 1.4rem;
  font-weight: bold;
  color: #c084fc;
  text-shadow: 0 0 12px rgba(192, 132, 252, 0.6);
  letter-spacing: 0.05em;
}

.close-btn {
  background: none;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.7);
  padding: 6px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}
.close-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: white;
}

/* ── Equip Phase ── */
.equip-phase {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
  max-height: calc(90vh - 70px);
}

.phase-hint {
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.9rem;
  margin: 0;
}

.inventory-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 10px;
}

.inv-slot {
  position: relative;
  background: rgba(255, 255, 255, 0.05);
  border: 2px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  padding: 8px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.inv-slot:hover {
  border-color: rgba(192, 132, 252, 0.6);
  background: rgba(192, 132, 252, 0.1);
  transform: translateY(-2px);
}
.inv-slot.selected {
  border-color: #c084fc;
  background: rgba(192, 132, 252, 0.2);
  box-shadow: 0 0 12px rgba(192, 132, 252, 0.4);
}

.inv-img {
  width: 60px;
  height: 60px;
  object-fit: cover;
  border-radius: 6px;
}

.inv-name {
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.7);
  text-align: center;
  line-height: 1.2;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  background: #c084fc;
  color: white;
  border-radius: 50%;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: bold;
}

.empty-hint {
  grid-column: 1 / -1;
  color: rgba(255, 255, 255, 0.4);
  text-align: center;
  padding: 32px;
  font-size: 0.9rem;
}

/* ── Loadout Preview ── */
.loadout-preview {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(150, 80, 255, 0.3);
  border-radius: 10px;
  padding: 12px 16px;
}

.loadout-label {
  font-size: 0.8rem;
  color: rgba(192, 132, 252, 0.8);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.loadout-items {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.loadout-item {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 6px 10px;
}

.loadout-img {
  width: 32px;
  height: 32px;
  object-fit: cover;
  border-radius: 4px;
}

.loadout-name {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.8);
}

/* ── Fight Button ── */
.fight-btn {
  align-self: center;
  background: linear-gradient(135deg, #7c3aed, #a855f7);
  border: none;
  color: white;
  font-size: 1.1rem;
  font-weight: bold;
  padding: 14px 40px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 20px rgba(168, 85, 247, 0.4);
  letter-spacing: 0.05em;
}
.fight-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 28px rgba(168, 85, 247, 0.6);
}
.fight-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ── Battle Columns ── */
.fighting-phase,
.result-phase {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
  max-height: calc(90vh - 70px);
}

.battle-columns {
  display: grid;
  grid-template-columns: 1fr 2fr 1fr;
  gap: 16px;
  flex: 1;
}

.column {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.column-title {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: rgba(192, 132, 252, 0.7);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 8px;
}

/* ── Loadout Column ── */
.loadout-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.loadout-card {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 6px 8px;
  position: relative;
}

.loadout-card-img {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 6px;
}

.loadout-card-name {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.8);
  line-height: 1.3;
}

.damage-badge {
  font-size: 0.65rem;
  color: #f87171;
  margin-top: 2px;
}

/* ── Narrative Column ── */
.narrative-column {
  border-color: rgba(150, 80, 255, 0.2);
}

.narrative-box {
  flex: 1;
  overflow-y: auto;
  max-height: 340px;
  line-height: 1.7;
  font-size: 0.88rem;
  color: rgba(255, 255, 255, 0.85);
}

.narrative-text {
  white-space: pre-wrap;
}

.narrative-waiting,
.monster-waiting {
  color: rgba(255, 255, 255, 0.4);
  font-style: italic;
}

/* ── Monster Column ── */
.monster-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.monster-name {
  font-size: 1rem;
  font-weight: bold;
  color: #f87171;
  text-shadow: 0 0 8px rgba(248, 113, 113, 0.5);
}

.monster-power {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.5);
}

.monster-desc {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.5;
}

.monster-abilities {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
}

.abilities-label {
  font-weight: bold;
  color: rgba(255, 200, 100, 0.8);
  margin-bottom: 4px;
}

.monster-abilities ul {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.monster-weakness {
  font-size: 0.75rem;
  color: rgba(100, 220, 255, 0.8);
}

.monster-defeated {
  opacity: 0.5;
  text-decoration: line-through;
  text-decoration-color: #f87171;
}

/* ── Outcome Banner ── */
.outcome-banner {
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.outcome-win {
  background: rgba(34, 197, 94, 0.15);
  border: 1px solid rgba(34, 197, 94, 0.4);
}

.outcome-lose {
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.4);
}

.outcome-title {
  font-size: 1.2rem;
  font-weight: bold;
}

.outcome-win .outcome-title { color: #4ade80; }
.outcome-lose .outcome-title { color: #f87171; }

.outcome-reason {
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.75);
  line-height: 1.5;
}

.outcome-gold {
  font-size: 1rem;
  font-weight: bold;
  color: #fbbf24;
}

/* ── Loot Card ── */
.loot-card {
  background: rgba(251, 191, 36, 0.1);
  border: 1px solid rgba(251, 191, 36, 0.35);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}

.loot-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #fbbf24;
}

.loot-img {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 8px;
  box-shadow: 0 0 16px rgba(251, 191, 36, 0.4);
}

.loot-name {
  font-size: 0.85rem;
  font-weight: bold;
  color: rgba(255, 255, 255, 0.9);
}

.loot-desc {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
  line-height: 1.4;
}

/* ── Result Actions ── */
.result-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  padding-top: 4px;
}

.close-btn-large {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.8);
  font-size: 1rem;
  padding: 12px 32px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.close-btn-large:hover {
  background: rgba(255, 255, 255, 0.15);
  color: white;
}

/* ── Dot pulse animation ── */
.dot-pulse::after {
  content: '...';
  animation: dots 1.4s infinite;
}

@keyframes dots {
  0%, 20%  { content: '.'; }
  40%      { content: '..'; }
  60%, 100%{ content: '...'; }
}

/* ── Rarity borders on inv slots ── */
.inv-slot.item-uncommon  { border-color: rgba(76, 175, 80, 0.4); }
.inv-slot.item-rare      { border-color: rgba(33, 150, 243, 0.4); }
.inv-slot.item-epic      { border-color: rgba(156, 39, 176, 0.4); }
.inv-slot.item-legendary { border-color: rgba(255, 152, 0, 0.5); box-shadow: 0 0 8px rgba(255, 152, 0, 0.3); }
</style>
