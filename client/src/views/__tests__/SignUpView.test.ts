import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia, defineStore } from 'pinia'
import SignUpView from '../SignUpView.vue'

// ---------------------------------------------------------------------------
// Store mock factory
// ---------------------------------------------------------------------------

type EventCallback = (data: any) => void

function createMockGameStore(wsAvailable = true) {
  const listeners: Record<string, Map<string, EventCallback>> = {}
  const wsSend = vi.fn()
  const reconnect = vi.fn()

  const addEventListener = vi.fn((event: string, cb: EventCallback): string => {
    if (!listeners[event]) listeners[event] = new Map()
    const id = `${event}-${Date.now()}-${Math.random()}`
    listeners[event].set(id, cb)
    return id
  })

  const removeEventListener = vi.fn((event: string, id: string) => {
    listeners[event]?.delete(id)
  })

  /** Trigger all registered callbacks for an event */
  const emit = (event: string, data?: unknown) => {
    listeners[event]?.forEach((cb) => cb(data))
  }

  const useGameStore = defineStore('game', () => ({
    ws: wsAvailable ? ({ send: wsSend } as unknown as WebSocket) : null,
    wsConnected: wsAvailable,
    isAuthenticated: false,
    userId: null as string | null,
    addEventListener,
    removeEventListener,
    reconnect,
  }))

  return { useGameStore, emit, wsSend, reconnect, addEventListener, removeEventListener }
}

// ---------------------------------------------------------------------------
// Router factory
// ---------------------------------------------------------------------------

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/signup', name: 'signup', component: SignUpView },
      { path: '/signin', name: 'signin', component: { template: '<div>signin</div>' } },
      { path: '/verify-email', name: 'verify-email', component: { template: '<div>verify-email</div>' } },
    ],
  })
}

// ---------------------------------------------------------------------------
// Mount helper
// ---------------------------------------------------------------------------

async function mountView(wsAvailable = true) {
  const pinia = createPinia()
  setActivePinia(pinia)

  const mock = createMockGameStore(wsAvailable)
  mock.useGameStore()

  const router = makeRouter()
  await router.push('/signup')

  const wrapper = mount(SignUpView, {
    global: {
      plugins: [pinia, router],
      stubs: { 'router-link': true },
    },
  })

  await flushPromises()

  return { wrapper, router, mock }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('SignUpView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // -------------------------------------------------------------------------
  // Event: signup_verify_required
  // -------------------------------------------------------------------------

  it('signup_verify_required event navigates to /verify-email with email in state', async () => {
    const { wrapper, router, mock } = await mountView()

    // Fill in a valid form to trigger setupListeners on submit
    await wrapper.find('input#username').setValue('user@example.com')
    // Set a strong password that meets all requirements
    const passwordInput = wrapper.find('input#password')
    await passwordInput.setValue('StrongPass1!')
    await passwordInput.trigger('input')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    // Emit the signup_verify_required event with email in data
    mock.emit('signup_verify_required', { email: 'user@example.com' })
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/verify-email')
    // Verify the email was passed in the router/history state
    // Vue Router with createMemoryHistory stores state on the history object
    const state = window.history.state ?? (router.options.history as any).state
    expect(state?.email ?? (router.options.history as any).state?.email).toBe('user@example.com')

    wrapper.unmount()
  })
})
