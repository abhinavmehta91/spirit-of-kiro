<template>
  <div class="auth-screen">
    <div class="auth-wrapper">
      <router-link to="/signin" class="back-link">← Back to Sign In</router-link>
      <div class="auth-container">
        <h1>Forgot Password</h1>
        <p class="subtitle">Enter your email address and we'll send you a reset code.</p>

        <form @submit.prevent="handleSubmit" class="auth-form">
          <div class="form-group">
            <label for="email">Email Address</label>
            <input
              type="email"
              id="email"
              v-model="emailInput"
              placeholder="Enter your email address"
              autocomplete="email"
              :disabled="isSubmitting"
            />
          </div>

          <div v-if="error" class="error-message">
            {{ error }}
          </div>

          <button
            type="submit"
            class="submit-button"
            :disabled="!isFormValid || isSubmitting"
            :class="{ disabled: !isFormValid || isSubmitting }"
          >
            Send Reset Code
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { useGameStore } from '../stores/game'
import { useRouter } from 'vue-router'
import { isValidEmail } from '../utils/auth-validation'

const gameStore = useGameStore()
const router = useRouter()

const emailInput = ref('')
const error = ref('')
const isSubmitting = ref(false)

const isFormValid = computed(() => isValidEmail(emailInput.value))

// Store listener IDs
let forgotPasswordSuccessId: string | null = null

const removeListeners = () => {
  if (forgotPasswordSuccessId) {
    gameStore.removeEventListener('forgot_password_success', forgotPasswordSuccessId)
    forgotPasswordSuccessId = null
  }
}

const setupListeners = () => {
  removeListeners()

  forgotPasswordSuccessId = gameStore.addEventListener('forgot_password_success', (data) => {
    isSubmitting.value = false
    router.push({ path: '/reset-password', state: { email: data.email } })
  })
}

const handleSubmit = () => {
  error.value = ''

  if (!gameStore.ws) {
    gameStore.reconnect()
    error.value = 'No WebSocket connection available. Attempting to reconnect...'
    return
  }

  isSubmitting.value = true
  setupListeners()

  gameStore.ws.send(
    JSON.stringify({
      type: 'forgot-password',
      body: { email: emailInput.value },
    }),
  )
}

onUnmounted(() => {
  removeListeners()
})
</script>

<style scoped>
.auth-screen {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.auth-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 400px;
}

.back-link {
  color: #4caf50;
  text-decoration: none;
  font-size: 0.9rem;
  transition: color 0.3s;
  margin-bottom: 1rem;
  align-self: flex-start;
}

.back-link:hover {
  color: #45a049;
}

.auth-container {
  background: #1a1a1a;
  padding: 2rem;
  border-radius: 8px;
  width: 100%;
  max-width: 400px;
  box-shadow: 0 0 20px rgba(0, 0, 0, 0.5);
}

h1 {
  color: #fff;
  text-align: center;
  margin-bottom: 0.5rem;
}

.subtitle {
  color: #aaa;
  text-align: center;
  font-size: 0.9rem;
  margin-bottom: 1.5rem;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

label {
  color: #fff;
  font-size: 0.9rem;
}

input {
  padding: 0.75rem;
  border-radius: 4px;
  border: 1px solid #333;
  background: #222;
  color: #fff;
  font-size: 1rem;
}

input:focus {
  outline: none;
  border-color: #4caf50;
}

input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.submit-button {
  padding: 0.75rem;
  background: #4caf50;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  cursor: pointer;
  transition: background-color 0.3s;
}

.submit-button:hover:not(:disabled) {
  background: #45a049;
}

.submit-button.disabled {
  background: #666;
  cursor: not-allowed;
  opacity: 0.7;
}

.error-message {
  color: #ff4444;
  text-align: center;
  font-size: 0.9rem;
  margin-top: 0.5rem;
}
</style>
