import { test } from '@japa/runner'
import type { HttpContext, HttpRequest, Router } from '@adonisjs/core/http'
import type { I18n, I18nManager } from '@adonisjs/i18n'
import { defineConfig } from '../src/define_config.ts'
import LocalizedRoutingMiddleware from '../src/localized_routing_middleware.ts'

function makeConfig(
  options: { localeParam?: string; preserveQueryString?: boolean; shareI18n?: boolean } = {}
) {
  return defineConfig({
    localeParam: options.localeParam ?? 'locale',
    redirect: { preserveQueryString: options.preserveQueryString },
    preference: {
      refererFallbackUrl: (locale) => '/' + locale,
    },
    edge: { shareI18n: options.shareI18n },
  })
}

test.group('localized routing config', () => {
  test('provides defaults for redirects, cookies, and Edge helpers', ({ assert }) => {
    const config = makeConfig()

    assert.equal(config.localeParam, 'locale')
    assert.isTrue(config.redirect.enabled)
    assert.deepEqual(config.redirect.methods, ['GET', 'HEAD'])
    assert.isTrue(config.redirect.preserveQueryString)
    assert.equal(config.preference.cookieName, 'locale')
    assert.equal(config.preference.cookie.sameSite, 'lax')
    assert.equal(config.edge.routeHelperName, 'localizedUrlFor')
    assert.isTrue(config.edge.shareI18n)
    assert.isFalse(makeConfig({ shareI18n: false }).edge.shareI18n)
  })
})

test.group('localized routing middleware', () => {
  test('reads a locale from the first URL segment', ({ assert }) => {
    const middleware = new LocalizedRoutingMiddleware(
      makeConfig(),
      {} as I18nManager,
      /^(en|fr)$/i,
      {} as Router
    )

    assert.equal(
      middleware.getUrlLocale({ url: () => '/FR/about' } as unknown as HttpRequest),
      'fr'
    )
    assert.isNull(middleware.getUrlLocale({ url: () => '/about' } as unknown as HttpRequest))
  })

  test('redirects a locale-less request to a matching localized route', async ({ assert }) => {
    const harness = makeMiddlewareHarness({ matched: true })

    await harness.middleware.handle(harness.context as unknown as HttpContext, async () => {})

    assert.equal(harness.matchedPath, '/en/about')
    assert.equal(harness.redirectedTo, '/fr/about')
    assert.isTrue(harness.preservedQueryString)
  })

  test('can skip preserving the query string on locale redirects', async ({ assert }) => {
    const harness = makeMiddlewareHarness({ matched: true }, { preserveQueryString: false })

    await harness.middleware.handle(harness.context as unknown as HttpContext, async () => {})

    assert.isFalse(harness.preservedQueryString)
  })

  test('continues when no localized route matches', async ({ assert }) => {
    const harness = makeMiddlewareHarness(null)
    let nextCalled = false

    await harness.middleware.handle(harness.context as unknown as HttpContext, async () => {
      nextCalled = true
    })

    assert.isTrue(nextCalled)
  })

  test('shares locale-aware normal and signed route helpers', async ({ assert }) => {
    const harness = makeMiddlewareHarness(
      { matched: true },
      {
        url: '/fr/about',
        shareI18n: false,
        withView: true,
      }
    )

    await harness.middleware.handle(harness.context as unknown as HttpContext, async () => {})

    const routeHelper = harness.shared.localizedUrlFor as (...args: unknown[]) => unknown
    const signedRouteHelper = harness.shared.localizedSignedUrlFor as (
      ...args: unknown[]
    ) => unknown

    assert.isUndefined(harness.shared.i18n)
    assert.deepEqual(routeHelper('users.show', { id: 42 }), [
      'users.show',
      { id: 42, locale: 'fr' },
    ])
    assert.deepEqual(signedRouteHelper('users.show', { id: 42 }), [
      'users.show',
      { id: 42, locale: 'fr' },
    ])
  })
})

function makeMiddlewareHarness(
  matchResult: unknown,
  options: {
    url?: string
    preserveQueryString?: boolean
    shareI18n?: boolean
    withView?: boolean
  } = {}
) {
  let matchedPath: string | undefined
  let redirectedTo: string | undefined
  let preservedQueryString = false
  const shared: Record<string, unknown> = {}

  const redirect = {
    withQs() {
      preservedQueryString = true
      return this
    },
    toPath(path: string) {
      redirectedTo = path
      return path
    },
  }

  const context = {
    request: {
      method: () => 'GET',
      url: () => options.url ?? '/about',
      parsedUrl: { shouldDecodeParam: true },
      hostname: () => 'example.test',
      cookie: () => undefined,
      languages: () => ['fr'],
    },
    response: { redirect: () => redirect },
    ...(options.withView
      ? { view: { share: (values: Record<string, unknown>) => Object.assign(shared, values) } }
      : {}),
  }

  const router = {
    usingDomains: false,
    match: (path: string) => {
      matchedPath = path
      return matchResult
    },
    urlBuilder: {
      urlFor: (...args: unknown[]) => args,
      signedUrlFor: (...args: unknown[]) => args,
    },
  } as unknown as Router

  const i18nManager = {
    defaultLocale: 'en',
    getSupportedLocaleFor: (locales: string | string[]) =>
      Array.isArray(locales) ? locales[0] : locales,
    locale: (locale: string) => ({ locale }) as I18n,
  } as unknown as I18nManager

  return {
    middleware: new LocalizedRoutingMiddleware(
      makeConfig({
        preserveQueryString: options.preserveQueryString,
        shareI18n: options.shareI18n,
      }),
      i18nManager,
      /^(en|fr)$/i,
      router
    ),
    context,
    shared,
    get matchedPath() {
      return matchedPath
    },
    get redirectedTo() {
      return redirectedTo
    },
    get preservedQueryString() {
      return preservedQueryString
    },
  }
}
