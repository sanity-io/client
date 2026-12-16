/**
 * Installs missing event globals before the EventSource module is evaluated.
 *
 * This changes application globals. It does not provide streaming fetch or
 * address React Native's networking memory usage.
 *
 * @internal
 */
export async function ensureEventSourceGlobals(): Promise<void> {
  if (typeof globalThis.Event === 'undefined' || typeof globalThis.EventTarget === 'undefined') {
    const {Event, EventTarget} = await import('event-target-shim')
    // Recheck after the import: another subscription or application setup may
    // have supplied these while the module was loading.
    const needsEvent = typeof globalThis.Event === 'undefined'
    if (needsEvent) {
      Object.defineProperty(globalThis, 'Event', {
        configurable: true,
        writable: true,
        value: Event,
      })
    }
    // A native EventTarget may reject the shim's Event. Install the matching
    // target whenever Event is replaced, even if a target already exists.
    if (needsEvent || typeof globalThis.EventTarget === 'undefined') {
      Object.defineProperty(globalThis, 'EventTarget', {
        configurable: true,
        writable: true,
        value: EventTarget,
      })
    }
  }

  if (typeof globalThis.MessageEvent === 'undefined') {
    // Define this after Event has been installed above or by the env.
    // We extend the environment's effective Event so existing EventTarget implementations can accept it.
    // We supply the constructor and fields EventSource uses, instead of
    // the deprecated initMessageEvent API.
    class MessageEvent<T = unknown> extends Event {
      readonly data: T | null
      readonly origin: string
      readonly lastEventId: string
      readonly source: MessageEventSource | null
      readonly ports: readonly MessagePort[]

      constructor(type: string, init: MessageEventInit<T> = {}) {
        super(type, init)
        this.data = init.data ?? null
        this.origin = init.origin ?? ''
        this.lastEventId = init.lastEventId ?? ''
        this.source = init.source ?? null
        this.ports = init.ports ?? []
      }
    }

    Object.defineProperty(globalThis, 'MessageEvent', {
      configurable: true,
      writable: true,
      value: MessageEvent,
    })
  }
}
