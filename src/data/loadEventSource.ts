import type {EventSourceConstructor} from 'eventsource'

import {ensureEventSourceGlobals} from './ensureEventSourceGlobals'

/**
 * Globals the transport needs beyond the event APIs supplied by
 * `ensureEventSourceGlobals`.
 */
const REQUIRED_GLOBALS = ['AbortController', 'URL', 'TextEncoder', 'TextDecoder']

/**
 * Loads the `eventsource` package on first use, instead of when the client is imported.
 * Most consumers never listen, and the package can't even be evaluated in some runtimes,
 * so importing the client must not depend on it. Installs missing event globals
 * before evaluating the package, and names any remaining missing requirements.
 *
 * @internal
 */
export async function loadEventSource(): Promise<EventSourceConstructor> {
  const missing = REQUIRED_GLOBALS.filter(
    (name) => typeof Reflect.get(globalThis, name) !== 'function',
  )
  if (missing.length > 0) {
    throw new Error(
      `Server-sent events (used by \`client.listen()\` and \`client.live.events()\`) are not supported in this environment: missing global ${missing.map((name) => `\`${name}\``).join(', ')}. Add polyfills for ${missing.length === 1 ? 'it' : 'them'} before calling these methods.`,
    )
  }
  await ensureEventSourceGlobals()
  const {EventSource} = await import('eventsource')
  return EventSource
}
