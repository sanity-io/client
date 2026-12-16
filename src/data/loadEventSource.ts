import type {EventSourceConstructor} from 'eventsource'

import {ensureEventSourceGlobals} from './ensureEventSourceGlobals'

/** Globals the transport needs before the package can be evaluated. */
const REQUIRED_GLOBALS = [
  'Event',
  'EventTarget',
  'MessageEvent',
  'AbortController',
  'URL',
  'TextEncoder',
  'TextDecoder',
]

/**
 * Loads the `eventsource` package on first use, instead of when the client is imported.
 * Most consumers never listen, and the package can't even be evaluated in some runtimes,
 * so importing the client must not depend on it. When the environment lacks what the
  * package needs (and we're not in an environment we're polyfilling),
  * rejects with an error naming the missing globals.
 *
 * @internal
 */
export async function loadEventSource(): Promise<EventSourceConstructor> {
  // React Native lacks event globals; do a naive check against its navigator setup
  // https://github.com/facebook/react-native/blob/main/packages/react-native/Libraries/Core/setUpNavigator.js#L14-L25
  if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
    await ensureEventSourceGlobals()
  }

  const missing = REQUIRED_GLOBALS.filter(
    (name) => typeof Reflect.get(globalThis, name) !== 'function',
  )
  if (missing.length > 0) {
    throw new Error(
      `Server-sent events (used by \`client.listen()\` and \`client.live.events()\`) are not supported in this environment: missing global ${missing.map((name) => `\`${name}\``).join(', ')}. Add polyfills for ${missing.length === 1 ? 'it' : 'them'} before calling these methods.`,
    )
  }
  const {EventSource} = await import('eventsource')
  return EventSource
}
