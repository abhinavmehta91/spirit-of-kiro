import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia, defineStore } from 'pinia'
import ForgotPasswordView from '../ForgotPasswordView.vue'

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
      { path: '/forgot-password', component: ForgotPasswordView },
      { path: '/signin', component: { template: '<div>signin</div>' } },
      { path: '/reset-password', component: { template: '<div>reset-password</div>' } },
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
  await router.push('/forgot-password')

  const wrapper = mount(ForgotPasswordView, {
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

describe('ForgotPasswordView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  it('renders the email input and submit button', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.find('input#email').exists()).toBe(true)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Submit button disabled state — invalid emails
  // -------------------------------------------------------------------------

  it('submit button is disabled when email is empty', async () => {
    const { wrapper } = await mountView()
    const btn = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    expect(btn.disabled).toBe(true)
    wrapper.unmount()
  })

  it('submit button is disabled when email is missing @', async () => {
    const { wrapper } = await mountView()
    await wrapper.find('input#email').setValue('invalidemail.com')
    const btn = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    expect(btn.disabled).toBe(true)
    wrapper.unmount()
  })

  it('submit button is enabled when email is valid', async () => {
    const { wrapper } = await mountView()
    await wrapper.find('input#email').setValue('user@example.com')
    const btn = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    expect(btn.disabled).toBe(false)
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // isSubmitting disables all controls
  // -------------------------------------------------------------------------

  it('all inputs and submit button are disabled when isSubmitting is true', async () => {
    const { wrapper } = await mountView()

    // Enter a valid email and submit — ws.send is mocked so no response arrives,
    // leaving isSubmitting = true
    await wrapper.find('input#email').setValue('user@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const input = wrapper.find('input#email').element as HTMLInputElement
    const submitBtn = wrapper.find('button[type="submit"]').element as HTMLButtonElement

    expect(input.disabled).toBe(true)
    expect(submitBtn.disabled).toBe(true)
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Event: forgot_password_success
  // -------------------------------------------------------------------------

  it('forgot_password_success event triggers router.push to /reset-password with email in state', async () => {
    const { wrapper, router, mock } = await mountView()

    // Submit to register listeners
    await wrapper.find('input#email').setValue('user@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    mock.emit('forgot_password_success', { email: 'user@example.com' })
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/reset-password')
    // Vue Router's memory history stores state on the route's history state
    const historyState = router.currentRoute.value.meta ?? {}
    const routerState = (router.options.history as any).state ?? window.history.state
    // The email is passed via router push state — check via window.history.state or router state
    const emailInState =
      (window.history.state && window.history.state.email) ||
      (routerState && routerState.email)
    expect(emailInState).toBe('user@example.com')
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // No WebSocket connection
  // -------------------------------------------------------------------------

  it('shows connection error and calls reconnect when ws is null on submit', async () => {
    const { wrapper, mock } = await mountView(false)

    await wrapper.find('input#email').setValue('user@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mock.reconnect).toHaveBeenCalled()
    expect(wrapper.find('.error-message').exists()).toBe(true)
    wrapper.unmount()
  })
})
