import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia, defineStore } from 'pinia'
import VerificationView from '../../views/VerificationView.vue'
import ForgotPasswordView from '../../views/ForgotPasswordView.vue'
import ResetPasswordView from '../../views/ResetPasswordView.vue'

// ---------------------------------------------------------------------------
// Store mock factory
// ---------------------------------------------------------------------------

function createMockGameStore(isAuthenticated = false) {
  const useGameStore = defineStore('game', () => ({
    ws: null as WebSocket | null,
    wsConnected: false,
    isAuthenticated,
    userId: null as string | null,
    addEventListener: vi.fn((event: string, _cb: unknown): string => `${event}-id`),
    removeEventListener: vi.fn(),
    reconnect: vi.fn(),
  }))
  return { useGameStore }
}

// ---------------------------------------------------------------------------
// Router factory — mirrors the real router's beforeEnter guards
// ---------------------------------------------------------------------------

function makeRouter(isAuthenticated = false) {
  const { useGameStore } = createMockGameStore(isAuthenticated)
  // Ensure the store is registered before the router guards run
  useGameStore()

  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/verify-email',
        component: VerificationView,
        beforeEnter: (_to, _from, next) => {
          if (!window.history.state?.email) {
            next('/signin')
          } else {
            next()
          }
        },
      },
      {
        path: '/reset-password',
        component: ResetPasswordView,
        beforeEnter: (_to, _from, next) => {
          if (!window.history.state?.email) {
            next('/signin')
          } else {
            next()
          }
        },
      },
      {
        path: '/forgot-password',
        component: ForgotPasswordView,
        beforeEnter: (_to, _from, next) => {
          const gameStore = useGameStore()
          if (gameStore.isAuthenticated) {
            next('/play')
          } else {
            next()
          }
        },
      },
      { path: '/signin', component: { template: '<div>signin</div>' } },
      { path: '/play', component: { template: '<div>play</div>' } },
    ],
  })
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Router guards', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset history state to empty by default
    Object.defineProperty(window, 'history', {
      value: { ...window.history, state: {} },
      writable: true,
      configurable: true,
    })
  })

  // -------------------------------------------------------------------------
  // /verify-email guard
  // -------------------------------------------------------------------------

  it('beforeEnter on /verify-email redirects to /signin when window.history.state.email is absent', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    // Ensure no email in history state
    Object.defineProperty(window, 'history', {
      value: { ...window.history, state: {} },
      writable: true,
      configurable: true,
    })

    const router = makeRouter()
    await router.push('/verify-email')

    expect(router.currentRoute.value.path).toBe('/signin')
  })

  it('beforeEnter on /verify-email allows navigation when window.history.state.email is present', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    // Seed email in history state
    Object.defineProperty(window, 'history', {
      value: { ...window.history, state: { email: 'user@example.com' } },
      writable: true,
      configurable: true,
    })

    const router = makeRouter()
    await router.push('/verify-email')

    expect(router.currentRoute.value.path).toBe('/verify-email')
  })

  // -------------------------------------------------------------------------
  // /reset-password guard
  // -------------------------------------------------------------------------

  it('beforeEnter on /reset-password redirects to /signin when window.history.state.email is absent', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    Object.defineProperty(window, 'history', {
      value: { ...window.history, state: {} },
      writable: true,
      configurable: true,
    })

    const router = makeRouter()
    await router.push('/reset-password')

    expect(router.currentRoute.value.path).toBe('/signin')
  })

  it('beforeEnter on /reset-password allows navigation when window.history.state.email is present', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    Object.defineProperty(window, 'history', {
      value: { ...window.history, state: { email: 'user@example.com' } },
      writable: true,
      configurable: true,
    })

    const router = makeRouter()
    await router.push('/reset-password')

    expect(router.currentRoute.value.path).toBe('/reset-password')
  })

  // -------------------------------------------------------------------------
  // /forgot-password guard
  // -------------------------------------------------------------------------

  it('beforeEnter on /forgot-password redirects to /play when isAuthenticated is true', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    // isAuthenticated = true
    const router = makeRouter(true)
    await router.push('/forgot-password')

    expect(router.currentRoute.value.path).toBe('/play')
  })

  it('beforeEnter on /forgot-password allows navigation when isAuthenticated is false', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    // isAuthenticated = false
    const router = makeRouter(false)
    await router.push('/forgot-password')

    expect(router.currentRoute.value.path).toBe('/forgot-password')
  })
})
