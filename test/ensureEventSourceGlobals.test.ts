import {encode} from 'eventsource-encoder'
import {firstValueFrom} from 'rxjs'
import {afterEach, describe, expect, test, vi} from 'vitest'

import {createClient} from '../src'
import {ensureEventSourceGlobals} from '../src/data/ensureEventSourceGlobals'
import {getActiveMock, streamBody, streamStall, testResolveFetch} from './helpers/mockFetch'

describe('automatic EventSource event globals', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('listen and live receive events without application setup when event globals are missing', async () => {
    vi.stubGlobal('navigator', {product: 'ReactNative'})
    vi.stubGlobal('Event', undefined)
    vi.stubGlobal('EventTarget', undefined)
    vi.stubGlobal('MessageEvent', undefined)

    const client = createClient({
      projectId: 'abc123',
      dataset: 'prod',
      apiVersion: '2025-02-19',
      useCdn: false,
      resolveFetch: testResolveFetch,
    })

    // Constructing a client does not install application globals; the first
    // actual event subscription supplies them before EventSource is loaded.
    expect(globalThis.Event).toBeUndefined()
    expect(globalThis.EventTarget).toBeUndefined()
    expect(globalThis.MessageEvent).toBeUndefined()

    getActiveMock()
      .scope('https://abc123.api.sanity.io')
      .on('GET', '/v2025-02-19/data/listen/prod')
      .respond({
        status: 200,
        headers: {'Content-Type': 'text/event-stream'},
        body: streamBody(
          encode({event: 'mutation', id: 'listen-position', data: '{"documentId":"example"}'}),
          streamStall(),
        ),
      })

    expect(await firstValueFrom(client.listen('*'))).toMatchObject({
      type: 'mutation',
      documentId: 'example',
    })

    getActiveMock()
      .scope('https://abc123.api.sanity.io')
      .on('GET', '/v2025-02-19/data/live/events/prod')
      .respond({
        status: 200,
        headers: {'Content-Type': 'text/event-stream'},
        body: streamBody(
          encode({event: 'welcome', id: 'live-position', data: '{}'}),
          streamStall(),
        ),
      })

    expect(await firstValueFrom(client.live.events())).toMatchObject({type: 'welcome'})

    const constructors = [Event, EventTarget, MessageEvent]
    await ensureEventSourceGlobals()
    expect([Event, EventTarget, MessageEvent]).toEqual(constructors)
  })

  test('preserves existing globals, including fetch', async () => {
    const constructors = [Event, EventTarget, MessageEvent, fetch]
    await ensureEventSourceGlobals()
    expect([Event, EventTarget, MessageEvent, fetch]).toEqual(constructors)
  })

  test('extends the existing Event when only MessageEvent is missing', async () => {
    const existingEvent = Event
    const existingEventTarget = EventTarget
    vi.stubGlobal('MessageEvent', undefined)

    await ensureEventSourceGlobals()

    expect(Event).toBe(existingEvent)
    expect(EventTarget).toBe(existingEventTarget)
    const event = new MessageEvent('message', {data: 'hello', lastEventId: 'position'})
    expect(event).toBeInstanceOf(existingEvent)
    expect(event.data).toBe('hello')
    expect(event.lastEventId).toBe('position')
    expect(new EventTarget().dispatchEvent(event)).toBe(true)
  })

  test('preserves Event when only EventTarget is missing', async () => {
    const existingEvent = Event
    const existingMessageEvent = MessageEvent
    vi.stubGlobal('EventTarget', undefined)

    await ensureEventSourceGlobals()

    expect(Event).toBe(existingEvent)
    expect(MessageEvent).toBe(existingMessageEvent)
    expect(new EventTarget().dispatchEvent(new Event('example'))).toBe(true)
  })

  test('installs a compatible EventTarget when Event is missing', async () => {
    const existingEventTarget = EventTarget
    vi.stubGlobal('Event', undefined)
    // Restore the original target after the helper replaces it.
    vi.stubGlobal('EventTarget', existingEventTarget)

    await ensureEventSourceGlobals()

    expect(EventTarget).not.toBe(existingEventTarget)
    const target = new EventTarget()
    const listener = vi.fn()
    target.addEventListener('example', listener)
    expect(target.dispatchEvent(new Event('example'))).toBe(true)
    expect(listener).toHaveBeenCalledOnce()
  })
})
