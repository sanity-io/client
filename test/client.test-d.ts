import {
  type Action,
  type ContentSourceMap,
  createClient,
  type CreateVariantDefinitionAction,
  type MultipleMutationResult,
  type QueryOptions,
  type QueryParams,
  type QueryWithoutParams,
  type RawQueryResponse,
  type SanityDocument,
  type SingleMutationResult,
  type VideoPlaybackInfoSigned,
} from '@sanity/client'
import {firstValueFrom} from 'rxjs'
import {describe, expectTypeOf, test} from 'vitest'

import {getPlaybackTokens} from '../src/media-library'

describe('client.request', () => {
  const client = createClient({})
  test('exactly one of `url` or the deprecated `uri` alias is required', async () => {
    expectTypeOf(await client.request({url: '/ping'})).toExtend<any>()
    expectTypeOf(await client.request({uri: '/ping'})).toExtend<any>()
    client.observable.request({url: '/ping'})
    client.observable.request({uri: '/ping'})
    // @ts-expect-error -- should fail: one of `url` or `uri` is required
    await client.request({})
    // @ts-expect-error -- should fail: `url` and `uri` are mutually exclusive
    await client.request({url: '/ping', uri: '/ping'})
  })
})

describe('client.action', () => {
  const client = createClient({})
  test('variant definition create types conditions as an array', async () => {
    const create: CreateVariantDefinitionAction = {
      actionType: 'sanity.action.variant.definition.create',
      variantId: 'variant1',
      conditions: [{name: 'locale', value: 'en-US'}],
    }
    const actions: Action[] = [create]
    await client.action(actions)
    client.observable.action(create)

    const legacy: CreateVariantDefinitionAction = {
      actionType: 'sanity.action.variant.definition.create',
      variantId: 'variant1',
      // @ts-expect-error -- should fail: object-form conditions are only accepted by the deprecated overload
      conditions: {locale: 'en-US'},
    }
    expectTypeOf(legacy).toExtend<Action>()
  })

  test('the deprecated overload still accepts object-form conditions', async () => {
    await client.action({
      actionType: 'sanity.action.variant.definition.create',
      variantId: 'variant1',
      conditions: {locale: 'en-US'},
    })
    client.observable.action([
      {actionType: 'sanity.action.variant.definition.delete', variantId: 'variant2'},
      {
        actionType: 'sanity.action.variant.definition.create',
        variantId: 'variant1',
        conditions: {locale: 'en-US'},
      },
    ])
    // @ts-expect-error -- should fail: conditions must be an array or an object of strings
    await client.action({
      actionType: 'sanity.action.variant.definition.create',
      variantId: 'variant1',
      conditions: {locale: 1},
    })
  })
})

describe('client.fetch', () => {
  const client = createClient({})
  test('params', async () => {
    // Detect if there are any QueryOptions that are not handled by QueryParams
    type QueryParamsKeys = {
      [
        K in keyof QueryOptions as QueryParams[K] extends never
          ? Exclude<K, 'cache' | 'next'>
          : never
      ]-?: QueryParams[K] extends never ? true : never
    }
    expectTypeOf<QueryParamsKeys>().toExtend<Record<string, never>>()
    // Any params not conflicting with QueryOptions should be allowed
    expectTypeOf({type: 'post'}).toExtend<QueryParams>()
    // While those conflicting should error
    expectTypeOf({filterResponse: true}).not.toExtend<QueryParams>()
  })
  test('simple query', async () => {
    expectTypeOf(await client.fetch('*')).toExtend<any>()
    expectTypeOf(await client.fetch('*', undefined)).toExtend<any>()
    expectTypeOf(await client.fetch('*', {})).toExtend<any>()
    expectTypeOf(await client.fetch('*[_type == $type]', {type: 'post'})).toExtend<any>()
    expectTypeOf(await client.fetch('*', undefined, {filterResponse: false})).toExtend<
      RawQueryResponse<any>
    >()
    expectTypeOf(
      await client.fetch<any, {filterResponse?: undefined}>('*', {} satisfies QueryParams, {
        filterResponse: false,
      }),
    ).toExtend<RawQueryResponse<any>>()
    expectTypeOf(
      await client.fetch('*[_type == $type]', {type: 'post'}, {filterResponse: false}),
    ).toExtend<RawQueryResponse<any>>()
  })
  test('generics', async () => {
    expectTypeOf(await client.fetch<number>('count(*)')).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {type: string}>('count(*[_type == $type])', {type: 'post'}),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {type: string}>('count(*[_type == $type])', {
        // @ts-expect-error -- should fail
        _type: 'post',
      }),
    ).toExtend<number>()
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch<number, never>('count(*[_type == $type])', {type: 'post'}),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, undefined>(
        'count(*[_type == $type])',
        // @ts-expect-error -- should fail
        {type: 'post'},
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, Record<string, never>>(
        'count(*[_type == $type])',
        // @ts-expect-error -- should fail
        {type: 'post'},
      ),
    ).toExtend<number>()
    expectTypeOf(await client.fetch<number, never>('count(*[_type == $type])')).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, never>('count(*[_type == $type])', undefined),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, never>('count(*[_type == $type])', {}),
    ).toExtend<number>()
    expectTypeOf(await client.fetch<number, never>('count(*[_type == $type])')).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, never>('count(*[_type == $type])', undefined),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, never>('count(*[_type == $type])', {}),
    ).toExtend<number>()
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch<number, never>('count(*[_type == $type])', {type: 'post'}),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, Record<string, never>>('count(*[_type == $type])'),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, Record<string, never>>('count(*[_type == $type])', undefined),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, Record<string, never>>('count(*[_type == $type])', {}),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, Record<string, never>>(
        'count(*[_type == $type])',
        // @ts-expect-error -- should fail
        {type: 'post'},
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number>('count(*[_type == $type])', {
        // @ts-expect-error -- should fail
        filterResponse: false,
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<
        number,
        // @ts-expect-error -- should fail
        {filterResponse: boolean}
      >('count(*[_type == $type])', {
        filterResponse: false,
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number>('count(*[_type == $type])', {
        type: 'post',
        // @ts-expect-error -- should fail
        filterResponse: true,
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<
        number,
        // @ts-expect-error -- should fail
        {filterResponse: boolean; type: string}
      >('count(*[_type == $type])', {
        filterResponse: true,
        type: 'post',
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, QueryWithoutParams>('count(*[_type == $type])', undefined, {
        filterResponse: true,
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, QueryWithoutParams>(
        'count(*[_type == $type])',
        {},
        {filterResponse: true},
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, QueryWithoutParams>(
        'count(*[_type == $type])',
        // @ts-expect-error -- should fail
        {type: 'post'},
        {filterResponse: true},
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, QueryWithoutParams>('count(*[_type == $type])', undefined, {
        filterResponse: false,
      }),
    ).toExtend<RawQueryResponse<number>>()
    expectTypeOf(
      await client.fetch<number, QueryWithoutParams>(
        'count(*[_type == $type])',
        {},
        {filterResponse: false},
      ),
    ).toExtend<RawQueryResponse<number>>()
    expectTypeOf(
      await client.fetch<number, QueryWithoutParams>(
        'count(*[_type == $type])',
        // @ts-expect-error -- should fail
        {type: 'post'},
        {filterResponse: false},
      ),
    ).not.toExtend<RawQueryResponse<number>>()
  })
  test('filterResponse: false', async () => {
    expectTypeOf(
      await client.fetch<number>('count(*)', {}, {filterResponse: true}),
    ).toExtend<number>()
    expectTypeOf(await client.fetch<number>('count(*)', {}, {filterResponse: false})).toExtend<{
      result: number
      ms: number
      query: string
      resultSourceMap?: ContentSourceMap
    }>()
    expectTypeOf(
      await client.fetch<number, {type: string}>(
        'count(*[_type == $type])',
        {type: 'post'},
        {filterResponse: true},
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {type: string}>(
        'count(*[_type == $type])',
        {type: 'post'},
        {filterResponse: false},
      ),
    ).toExtend<{
      result: number
      ms: number
      query: string
      resultSourceMap?: ContentSourceMap
    }>()
  })
  test('stega: false', async () => {
    expectTypeOf(await client.fetch('*', {}, {stega: false})).toExtend<any>()
  })
  test('params can use properties that conflict with Next.js-defined properties', async () => {
    // `client.fetch` has type checking to prevent the common mistake of passing `cache` and `next` options as params (2nd parameter) in Next.js projects, where they should be passed as options (the 3rd parameter)
    // the below checks ensures that the type guard doesn't prevent valid calls in non-Next.js projects
    expectTypeOf(await client.fetch('count(*[cache == $cache])', {})).toExtend<any>()
    expectTypeOf(
      await client.fetch<number>('count(*[cache == $cache])', {
        cache: 'no-store',
      }),
    ).toExtend<number>()

    expectTypeOf(
      await client.fetch<number, {cache: RequestInit['cache']}>('count(*[cache == $cache])', {
        cache: 'no-store',
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number>(
        'count(*)',
        {},
        {
          // @ts-expect-error -- should fail as it's not a Next.js project
          cache: 'no-store',
        },
      ),
    ).toExtend<number>()

    expectTypeOf(
      await client.fetch('count(*[next.revalidate == $next.revalidate])', {next: {revalidate: 60}}),
    ).toExtend<any>()
    expectTypeOf(
      await client.fetch<number, {next: any}>('count(*[next.revalidate == $next.revalidate])', {
        next: {revalidate: 60},
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {next: {revalidate: number}}>(
        'count(*[next.revalidate == $next.revalidate])',
        {next: {revalidate: 60}},
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {next: {revalidate: number}}>(
        'count(*[next.revalidate == $next.revalidate])',
        {
          // @ts-expect-error -- should fail
          next: {revalidate: false},
        },
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {next: {revalidate: number}}>(
        'count(*[next.revalidate == $next.revalidate])',
        {
          // @ts-expect-error -- should fail
          'invalid-key': 'no-store',
        },
      ),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number>(
        'count(*)',
        {},
        {
          // @ts-expect-error -- should fail as it's not a Next.js project
          next: {revalidate: 60},
        },
      ),
    ).toExtend<number>()

    expectTypeOf(
      await client.fetch('count(*[next.tags == $next.tags])', {next: {tags: ['post']}}),
    ).toExtend<any>()
    expectTypeOf(
      await client.fetch<number>('count(*[next.tags == $next.tags])', {
        next: {tags: ['post']},
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {next: {tags: string[]}}>('count(*[next.tags == $next.tags])', {
        next: {tags: ['post']},
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {next: {tags: string[]}}>('count(*[next.tags == $next.tags])', {
        // @ts-expect-error -- should fail
        next: {tags: 'post'},
      }),
    ).toExtend<number>()
    expectTypeOf(
      await client.fetch<number, {next: {tags: string[]}}>('count(*[next.tags == $next.tags])', {
        // @ts-expect-error -- should fail
        'invalid-key': 'no-store',
      }),
    ).toExtend<number>()
  })

  test('options for Next.js App Router are not allowed outside Next.js', async () => {
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch('*[_type == $type]', {type: 'post'}, {cache: 'no-store'}),
    ).toExtend<any>()
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch('*[_type == $type]', {type: 'post'}, {next: {}}),
    ).toExtend<any>()
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch('*[_type == $type]', {type: 'post'}, {next: {revalidate: 60}}),
    ).toExtend<any>()
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch('*[_type == $type]', {type: 'post'}, {next: {revalidate: false}}),
    ).toExtend<any>()
    expectTypeOf(
      // @ts-expect-error -- should fail
      await client.fetch('*[_type == $type]', {type: 'post'}, {next: {tags: ['post']}}),
    ).toExtend<any>()
    expectTypeOf(
      await client.fetch(
        '*[_type == $type]',
        {type: 'post'},
        // @ts-expect-error -- should fail
        {next: {revalidate: 60, tags: ['post']}},
      ),
    ).toExtend<any>()
    expectTypeOf(
      await client.fetch(
        '*[_type == $type]',
        {type: 'post'},
        // @ts-expect-error -- should fail
        {next: {revalidate: false, tags: ['post']}},
      ),
    ).toExtend<any>()
  })
})

describe('client.delete', () => {
  const client = createClient({})

  test('with no options resolves to a mutation result, not a document', async () => {
    expectTypeOf(await client.delete('some-id')).toEqualTypeOf<MultipleMutationResult>()
    expectTypeOf(
      await firstValueFrom(client.observable.delete('some-id')),
    ).toEqualTypeOf<MultipleMutationResult>()

    expectTypeOf(
      await client.delete({query: '*[_type == "post"]'}),
    ).toEqualTypeOf<MultipleMutationResult>()
    expectTypeOf(
      await firstValueFrom(client.observable.delete({query: '*[_type == "post"]'})),
    ).toEqualTypeOf<MultipleMutationResult>()
  })

  test('with `returnFirst: true, returnDocuments: true` still resolves to a document', async () => {
    expectTypeOf(
      await client.delete('some-id', {returnFirst: true, returnDocuments: true}),
    ).toEqualTypeOf<SanityDocument>()
    expectTypeOf(
      await firstValueFrom(
        client.observable.delete('some-id', {returnFirst: true, returnDocuments: true}),
      ),
    ).toEqualTypeOf<SanityDocument>()
  })

  test('with `returnDocuments: false` resolves to a mutation result', async () => {
    expectTypeOf(
      await client.delete('some-id', {returnDocuments: false}),
    ).toEqualTypeOf<SingleMutationResult>()
    expectTypeOf(
      await firstValueFrom(client.observable.delete('some-id', {returnDocuments: false})),
    ).toEqualTypeOf<SingleMutationResult>()
  })
})

describe('client.mutate', () => {
  const client = createClient({})

  test('with no options resolves to a mutation result, not a document', async () => {
    expectTypeOf(await client.mutate([])).toEqualTypeOf<MultipleMutationResult>()
    expectTypeOf(
      await firstValueFrom(client.observable.mutate([])),
    ).toEqualTypeOf<MultipleMutationResult>()
  })
})

describe('mediaLibrary', () => {
  const client = createClient({})
  test('video.getPlaybackInfo with signed/secured response', async () => {
    const result = await client.mediaLibrary.video.getPlaybackInfo('video-secured123')
    const tokens = getPlaybackTokens(result)

    // Type assertions - check that tokens are present
    if (tokens && 'token' in result.stream) {
      // Result is a signed response, cast it for type checking
      const signedResult = result as VideoPlaybackInfoSigned
      expectTypeOf(signedResult.stream.token).toBeString()
      expectTypeOf(signedResult.thumbnail.token).toBeString()
      expectTypeOf(signedResult.storyboard.token).toBeString()
      expectTypeOf(signedResult.animated.token).toBeString()
    }
  })
})
