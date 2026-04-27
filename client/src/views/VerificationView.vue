<template>
  <div class="auth-screen">
    <div class="auth-wrapper">
      <router-link to="/signin" class="back-link">← Back to Sign In</router-link>
      <div class="auth-container">
        <h1>Verify Email</h1>
        <p class="subtitle">Enter the verification code sent to <strong>{{ email }}</strong></p>

        <form @submit.prevent="handleSubmit" class="auth-form">
          <div class="form-group">
            <label for="code">Verification Code</label>
            <input
              type="text"
              id="code"
              v-model="code"
              placeholder="Enter your 6-digit code"
              autocomplete="one-time-code"
              :disabled="isSubmitting"
            />
          </div>

          <div v-if="error" class="error-message">
            {{ error }}
          </div>

          <div v-if="successMessage" class="success-message">
            {{ successMessage }}
          </div>

          <button
            type="submit"
            class="submit-button"
            :disabled="!isFormValid || isSubmitting"
            :class="{ disabled: !isFormValid || isSubmitting }"
          >
            Verify Email
          </button>

          <button
            type="button"
            class="resend-button"
            :disabled="isSubmitting"
            :class="{ disabled: isSubmitting }"
            @click="handleResend"
          >
            Resend Code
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
import { isVerifyFormValid } from '../utils/auth-validation'

const gameStore = useGameStore()
const router = useRouter()

const email = ref<string>('')
const code = ref('')
const error = ref('')
const successMessage = ref('')
const isSubmitting = ref(false)

const isFormValid = computed(() => isVerifyFormValid(code.value))

// Store listener IDs
let verifySuccessId: string | null = null
let verifyFailureId: string | null = null
let resendSuccessId: string | null = null
let resendFailureId: string | null = null
let connectionListenerId: string | null = null
let reconnectFailedId: string | null = null

const removeListeners = () => {
  if (verifySuccessId) {
    gameStore.removeEventListener('verify_email_success', verifySuccessId)
    verifySuccessId = null
  }
  if (verifyFailureId) {
    gameStore.removeEventListener('verify_email_failure', verifyFailureId)
    verifyFailureId = null
  }
  if (resendSuccessId) {
    gameStore.removeEventListener('resend_verification_code_success', resendSuccessId)
    resendSuccessId = null
  }
  if (resendFailureId) {
    gameStore.removeEventListener('resend_verification_code_failure', resendFailureId)
    resendFailureId = null
  }
}

const setupListeners = () => {
  removeListeners()

  verifySuccessId = gameStore.addEventListener('verify_email_success', () => {
    isSubmitting.value = false
    router.push('/signin')
  })

  verifyFailureId = gameStore.addEventListener('verify_email_failure', (data) => {
    isSubmitting.value = false
    error.value = data || 'Verification failed'
  })

  resendSuccessId = gameStore.addEventListener('resend_verification_code_success', () => {
    isSubmitting.value = false
    successMessage.value = 'A new code has been sent to your email'
  })

  resendFailureId = gameStore.addEventListener('resend_verification_code_failure', (data) => {
    isSubmitting.value = false
    error.value = data || 'Failed to resend code'
  })
}

const handleSubmit = () => {
  error.value = ''
  successMessage.value = ''

  if (!gameStore.ws) {
    gameStore.reconnect()
    error.value = 'No WebSocket connection available. Attempting to reconnect...'
    return
  }

  isSubmitting.value = true
  setupListeners()

  gameStore.ws.send(
    JSON.stringify({
      type: 'verify-email',
      body: { email: email.value, code: code.value },
    }),
  )
}

const handleResend = () => {
  error.value = ''
  successMessage.value = ''

  if (!gameStore.ws) {
    gameStore.reconnect()
    error.value = 'No WebSocket connection available. Attempting to reconnect...'
    return
  }

  isSubmitting.value = true
  setupListeners()

  gameStore.ws.send(
    JSON.stringify({
      type: 'resend-verification-code',
      body: { email: email.value },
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

  connectionListenerId = gameStore.addEventListener('reconnect-attempt', (data) => {
    error.value = `Connection lost. Reconnecting... (${data.attempt}/${data.maxAttempts})`
  })

  reconnectFailedId = gameStore.addEventListener('reconnect-failed', () => {
    error.value = 'Failed to reconnect. Please try again later.'
  })
})

onUnmounted(() => {
  removeListeners()

  if (connectionListenerId) {
    gameStore.removeEventListener('reconnect-attempt', connectionListenerId)
    connectionListenerId = null
  }
  if (reconnectFailedId) {
    gameStore.removeEventListener('reconnect-failed', reconnectFailedId)
    reconnectFailedId = null
  }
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

.resend-button {
  background: none;
  border: 1px solid #4caf50;
  color: #4caf50;
  padding: 0.6rem;
  border-radius: 4px;
  font-size: 0.9rem;
  cursor: pointer;
  transition:
    background-color 0.3s,
    color 0.3s;
}

.resend-button:hover:not(:disabled) {
  background: #4caf50;
  color: #fff;
}

.resend-button.disabled {
  border-color: #666;
  color: #666;
  cursor: not-allowed;
  opacity: 0.7;
}

.error-message {
  color: #ff4444;
  text-align: center;
  font-size: 0.9rem;
  margin-top: 0.5rem;
}

.success-message {
  color: #4caf50;
  text-align: center;
  font-size: 0.9rem;
  margin-top: 0.5rem;
}
</style>
