import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia, defineStore } from 'pinia'
import SignInView from '../SignInView.vue'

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

  const useGameStore = defineStore('game', () => ({
    ws: wsAvailable ? ({ send: wsSend } as unknown as WebSocket) : null,
    wsConnected: wsAvailable,
    isAuthenticated: false,
    userId: null as string | null,
    addEventListener,
    removeEventListener,
    reconnect,
  }))

  return { useGameStore, wsSend, reconnect, addEventListener, removeEventListener }
}

// ---------------------------------------------------------------------------
// Router factory
// ---------------------------------------------------------------------------

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/signin', component: SignInView },
      { path: '/', component: { template: '<div>home</div>' } },
      { path: '/signup', component: { template: '<div>signup</div>' } },
      { path: '/forgot-password', component: { template: '<div>forgot-password</div>' } },
      { path: '/play', component: { template: '<div>play</div>' } },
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
  await router.push('/signin')

  const wrapper = mount(SignInView, {
    global: {
      plugins: [pinia, router],
    },
  })

  await flushPromises()

  return { wrapper, router, mock }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('SignInView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // -------------------------------------------------------------------------
  // "Forgot Password?" link
  // -------------------------------------------------------------------------

  it('"Forgot Password?" link is present in the rendered template', async () => {
    const { wrapper } = await mountView()

    // Find the router-link pointing to /forgot-password
    const forgotLink = wrapper.find('a[href="/forgot-password"]')
    expect(forgotLink.exists()).toBe(true)
    expect(forgotLink.text()).toBe('Forgot Password?')

    wrapper.unmount()
  })
})
