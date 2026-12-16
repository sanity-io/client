import type {FetchFunction, FetchInit} from 'get-it'
import {firstValueFrom} from 'rxjs'
import {afterEach, beforeEach, describe, expect, test} from 'vitest'

import {_observe} from '../src/data/dataMethods'
import {defineRequester} from '../src/http/request'
import {clientConfig, createClient, projectHost} from './client/helpers'
import {getActiveFetch, getActiveMock} from './helpers/mockFetch'

// Safari 17.0-17.3 ship `AbortSignal` without the static `any`. Every runtime
// this suite runs on has it, so that case is simulated by shadowing the static
// with an own `undefined` property for the duration of a test. Shadowed rather
// than deleted because happy-dom's global `AbortSignal` is a subclass that
// inherits `any` from its parent, where a delete would not reach it.
const nativeAny = Object.getOwnPropertyDescriptor(AbortSignal, 'any')

function pendingRun() {
  const signals: AbortSignal[] = []
  const run = (signal: AbortSignal): Promise<never> => {
    signals.push(signal)
    return new Promise<never>(() => {})
  }
  return {run, signals}
}

// Resolves `reached` once the transport is called, so a test can abort after
// the request is in flight instead of racing it on a timer.
function trackedFetch(): {fetch: FetchFunction; reached: Promise<FetchInit | undefined>} {
  let onReached: (init: FetchInit | undefined) => void = () => {}
  const reached = new Promise<FetchInit | undefined>((resolve) => {
    onReached = resolve
  })
  const fetch: FetchFunction = (input, init) => {
    onReached(init)
    return getActiveFetch()(input, init)
  }
  return {fetch, reached}
}

describe.each([
  {environment: 'Safari 17.0 (no native AbortSignal.any)', hasNativeAny: false},
  {environment: 'Safari 18 (native AbortSignal.any)', hasNativeAny: true},
])('combining abort signals on $environment', ({hasNativeAny}) => {
  beforeEach(() => {
    if (!hasNativeAny) {
      Object.defineProperty(AbortSignal, 'any', {
        value: undefined,
        configurable: true,
        writable: true,
      })
    }
  })

  afterEach(() => {
    if (nativeAny) {
      Object.defineProperty(AbortSignal, 'any', nativeAny)
    } else {
      Reflect.deleteProperty(AbortSignal, 'any')
    }
  })

  test('the simulated environment is in effect', () => {
    expect(typeof AbortSignal.any).toBe(hasNativeAny ? 'function' : 'undefined')
  })

  test('_observe aborts the request when the caller signal aborts', () => {
    const caller = new AbortController()
    const {run, signals} = pendingRun()
    const subscription = _observe(caller.signal, run).subscribe()

    expect(signals).toHaveLength(1)
    const [requestSignal] = signals
    expect(requestSignal.aborted).toBe(false)

    const reason = new Error('caller cancelled')
    caller.abort(reason)
    expect(requestSignal.aborted).toBe(true)
    expect(requestSignal.reason).toBe(reason)
    subscription.unsubscribe()
  })

  test('_observe aborts the request on unsubscribe without aborting the caller signal', () => {
    const caller = new AbortController()
    const {run, signals} = pendingRun()
    const subscription = _observe(caller.signal, run).subscribe()

    subscription.unsubscribe()
    const [requestSignal] = signals
    expect(requestSignal.aborted).toBe(true)
    expect(caller.signal.aborted).toBe(false)
  })

  test('_observe does not abort a settled request, even when the caller signal aborts later', async () => {
    const caller = new AbortController()
    let requestSignal: AbortSignal | undefined
    const run = (signal: AbortSignal) => {
      requestSignal = signal
      return Promise.resolve('done')
    }

    await firstValueFrom(_observe(caller.signal, run))
    caller.abort()

    expect(requestSignal?.aborted).toBe(false)
  })

  test('_observe does not abort a settled request when the caller aborts on its value', async () => {
    const caller = new AbortController()
    let requestSignal: AbortSignal | undefined
    const run = (signal: AbortSignal) => {
      requestSignal = signal
      return Promise.resolve('done')
    }

    await new Promise<void>((resolve) => {
      _observe(caller.signal, run).subscribe(() => {
        caller.abort()
        resolve()
      })
    })

    expect(requestSignal?.aborted).toBe(false)
  })

  test('_observe leaves no listener on the caller signal when the request throws synchronously', () => {
    const caller = new AbortController()
    let requestSignal: AbortSignal | undefined
    const run = (signal: AbortSignal): Promise<never> => {
      requestSignal = signal
      throw new Error('invalid request')
    }

    _observe(caller.signal, run).subscribe({error: () => {}})
    caller.abort()

    expect(requestSignal?.aborted).toBe(false)
  })

  test('_observe aborts the request when the caller signal aborts while the request starts', () => {
    const caller = new AbortController()
    let requestSignal: AbortSignal | undefined
    const run = (signal: AbortSignal) => {
      requestSignal = signal
      caller.abort()
      return new Promise<never>(() => {})
    }

    const subscription = _observe(caller.signal, run).subscribe()

    expect(requestSignal?.aborted).toBe(true)
    subscription.unsubscribe()
  })

  test('the observable requester aborts the fetch when the caller signal aborts', async () => {
    getActiveMock()
      .scope(projectHost())
      .on('GET', '/v1/ping')
      .respond({status: 200, body: {}, delay: 60_000})

    const {fetch, reached} = trackedFetch()
    const {observable} = defineRequester({middleware: [], fetch})
    const caller = new AbortController()
    const response = firstValueFrom(
      observable({url: `${projectHost()}/v1/ping`, signal: caller.signal}),
    )

    const init = await reached
    expect(init?.signal?.aborted).toBe(false)
    caller.abort()
    expect(init?.signal?.aborted).toBe(true)
    await expect(response).rejects.toHaveProperty('name', 'AbortError')
  })

  test('client.observable.fetch() aborts the fetch when the caller signal aborts', async () => {
    getActiveMock()
      .scope(projectHost())
      .on('GET', '/v1/data/query/foo?query=*&returnQuery=false')
      .respond({status: 200, body: {result: []}, delay: 60_000})

    const {fetch, reached} = trackedFetch()
    const client = createClient({...clientConfig, resolveFetch: () => fetch})
    const caller = new AbortController()
    const result = firstValueFrom(client.observable.fetch('*', {}, {signal: caller.signal}))

    const init = await reached
    expect(init?.signal?.aborted).toBe(false)
    caller.abort()
    expect(init?.signal?.aborted).toBe(true)
    await expect(result).rejects.toHaveProperty('name', 'AbortError')
  })
})
