import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia, defineStore } from 'pinia'
import VerificationView from '../VerificationView.vue'

// ---------------------------------------------------------------------------
// Store mock factory
// ---------------------------------------------------------------------------

type EventCallback = (data: unknown) => void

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
      { path: '/verify-email', component: VerificationView },
      { path: '/signin', component: { template: '<div>signin</div>' } },
    ],
  })
}

// ---------------------------------------------------------------------------
// Mount helper
// ---------------------------------------------------------------------------

async function mountView(
  historyEmail: string | undefined,
  wsAvailable = true,
) {
  const pinia = createPinia()
  setActivePinia(pinia)

  const mock = createMockGameStore(wsAvailable)
  // Register the mock store so useGameStore() inside the component resolves to it
  mock.useGameStore()

  const router = makeRouter()
  await router.push('/verify-email')

  // Seed window.history.state before mount
  Object.defineProperty(window, 'history', {
    value: { ...window.history, state: historyEmail ? { email: historyEmail } : {} },
    writable: true,
    configurable: true,
  })

  const wrapper = mount(VerificationView, {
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

describe('VerificationView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // -------------------------------------------------------------------------
  // Redirect guard
  // -------------------------------------------------------------------------

  it('redirects to /signin when window.history.state.email is absent', async () => {
    const { router, wrapper } = await mountView(undefined)
    expect(router.currentRoute.value.path).toBe('/signin')
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  it('renders the code input and both action buttons when email is present', async () => {
    const { wrapper } = await mountView('user@example.com')
    expect(wrapper.find('input#code').exists()).toBe(true)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
    expect(wrapper.find('button.resend-button').exists()).toBe(true)
    wrapper.unmount()
  })

  it('"Resend Code" button is present in the rendered template', async () => {
    const { wrapper } = await mountView('user@example.com')
    expect(wrapper.find('button.resend-button').exists()).toBe(true)
    expect(wrapper.find('button.resend-button').text()).toBe('Resend Code')
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Submit button disabled state
  // -------------------------------------------------------------------------

  it('submit button is disabled when code is empty', async () => {
    const { wrapper } = await mountView('user@example.com')
    const btn = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    expect(btn.disabled).toBe(true)
    wrapper.unmount()
  })

  it('submit button is enabled when code is non-empty', async () => {
    const { wrapper } = await mountView('user@example.com')
    await wrapper.find('input#code').setValue('123456')
    const btn = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    expect(btn.disabled).toBe(false)
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // isSubmitting disables all controls
  // -------------------------------------------------------------------------

  it('all inputs and buttons are disabled when isSubmitting is true', async () => {
    const { wrapper } = await mountView('user@example.com')

    // Enter a valid code and submit — ws.send is mocked so no response arrives,
    // leaving isSubmitting = true
    await wrapper.find('input#code').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const input = wrapper.find('input#code').element as HTMLInputElement
    const submitBtn = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    const resendBtn = wrapper.find('button.resend-button').element as HTMLButtonElement

    expect(input.disabled).toBe(true)
    expect(submitBtn.disabled).toBe(true)
    expect(resendBtn.disabled).toBe(true)
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Event: verify_email_success
  // -------------------------------------------------------------------------

  it('verify_email_success event triggers navigation to /signin', async () => {
    const { wrapper, router, mock } = await mountView('user@example.com')

    // Submit to register listeners
    await wrapper.find('input#code').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    mock.emit('verify_email_success')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/signin')
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Event: verify_email_failure
  // -------------------------------------------------------------------------

  it('verify_email_failure event sets error message', async () => {
    const { wrapper, mock } = await mountView('user@example.com')

    await wrapper.find('input#code').setValue('000000')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    mock.emit('verify_email_failure', 'Invalid verification code')
    await flushPromises()

    expect(wrapper.find('.error-message').text()).toBe('Invalid verification code')
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // Event: resend_verification_code_success
  // -------------------------------------------------------------------------

  it('resend_verification_code_success event sets successMessage', async () => {
    const { wrapper, mock } = await mountView('user@example.com')

    await wrapper.find('button.resend-button').trigger('click')
    await flushPromises()

    mock.emit('resend_verification_code_success')
    await flushPromises()

    expect(wrapper.find('.success-message').text()).toBe('A new code has been sent to your email')
    wrapper.unmount()
  })

  // -------------------------------------------------------------------------
  // No WebSocket connection
  // -------------------------------------------------------------------------

  it('shows connection error and calls reconnect when ws is null on submit', async () => {
    const { wrapper, mock } = await mountView('user@example.com', false)

    await wrapper.find('input#code').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mock.reconnect).toHaveBeenCalled()
    expect(wrapper.find('.error-message').exists()).toBe(true)
    wrapper.unmount()
  })
})
