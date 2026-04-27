<template>
  <div class="auth-screen">
    <div class="auth-wrapper">
      <router-link to="/signin" class="back-link">← Back to Sign In</router-link>
      <div class="auth-container">
        <h1>Reset Password</h1>
        <p class="subtitle">Enter the reset code sent to <strong>{{ email }}</strong></p>

        <form @submit.prevent="handleSubmit" class="auth-form">
          <div class="form-group">
            <label for="code">Reset Code</label>
            <input
              type="text"
              id="code"
              v-model="code"
              placeholder="Enter your reset code"
              autocomplete="one-time-code"
              :disabled="isSubmitting"
            />
          </div>

          <div class="form-group">
            <label for="newPassword">New Password</label>
            <input
              type="password"
              id="newPassword"
              v-model="newPassword"
              placeholder="Enter your new password"
              autocomplete="new-password"
              :disabled="isSubmitting"
            />
            <div class="password-requirements">
              <div class="requirement" :class="{ met: passwordValidation.length }">
                ✓ At least 8 characters
              </div>
              <div class="requirement" :class="{ met: passwordValidation.lowercase }">
                ✓ Contains lowercase letter
              </div>
              <div class="requirement" :class="{ met: passwordValidation.uppercase }">
                ✓ Contains uppercase letter
              </div>
              <div class="requirement" :class="{ met: passwordValidation.number }">
                ✓ Contains number
              </div>
              <div class="requirement" :class="{ met: passwordValidation.symbol }">
                ✓ Contains symbol
              </div>
            </div>
          </div>

          <div class="form-group">
            <label for="confirmPassword">Confirm Password</label>
            <input
              type="password"
              id="confirmPassword"
              v-model="confirmPassword"
              placeholder="Confirm your new password"
              autocomplete="new-password"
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
            Reset Password
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../stores/game'
import { useRouter } from 'vue-router'
import { validatePassword, isResetFormValid } from '../utils/auth-validation'

const gameStore = useGameStore()
const router = useRouter()

const email = ref<string>('')
const code = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const error = ref('')
const isSubmitting = ref(false)

const passwordValidation = computed(() => validatePassword(newPassword.value))

const isFormValid = computed(() =>
  isResetFormValid({
    code: code.value,
    password: newPassword.value,
    confirmation: confirmPassword.value,
  }),
)

// Store listener IDs
let resetSuccessId: string | null = null
let resetFailureId: string | null = null

const removeListeners = () => {
  if (resetSuccessId) {
    gameStore.removeEventListener('reset_password_success', resetSuccessId)
    resetSuccessId = null
  }
  if (resetFailureId) {
    gameStore.removeEventListener('reset_password_failure', resetFailureId)
    resetFailureId = null
  }
}

const setupListeners = () => {
  removeListeners()

  resetSuccessId = gameStore.addEventListener('reset_password_success', () => {
    isSubmitting.value = false
    router.push('/signin')
  })

  resetFailureId = gameStore.addEventListener('reset_password_failure', (data) => {
    isSubmitting.value = false
    error.value = data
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
      type: 'reset-password',
      body: {
        email: email.value,
        code: code.value,
        newPassword: newPassword.value,
      },
    }),
  )
}

onMounted(() => {
  const stateEmail = window.history.state?.email
  if (!stateEmail) {
    router.push('/signin')
    return
  }
  email.value = stateEmail
})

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

.subtitle strong {
  color: #fff;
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

.password-requirements {
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: #666;
}

.requirement {
  margin: 0.2rem 0;
  color: #666;
}

.requirement.met {
  color: #4caf50;
}
</style>
