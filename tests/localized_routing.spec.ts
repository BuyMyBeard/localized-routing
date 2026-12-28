import { test } from '@japa/runner'
import type { HttpContext, HttpRequest, Router } from '@adonisjs/core/http'
import type { I18n, I18nManager } from '@adonisjs/i18n'
import { defineConfig } from '../src/define_config.ts'
import LocalizedRoutingMiddleware from '../src/localized_routing_middleware.ts'

function makeConfig() {
  return defineConfig({
    localeParam: 'locale',
    redirect: {},
    preference: {
      refererFallbackUrl: (locale) => '/' + locale,
    },
    edge: {},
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

  test('continues when no localized route matches', async ({ assert }) => {
    const harness = makeMiddlewareHarness(null)
    let nextCalled = false

    await harness.middleware.handle(harness.context as unknown as HttpContext, async () => {
      nextCalled = true
    })

    assert.isTrue(nextCalled)
  })
})

function makeMiddlewareHarness(matchResult: unknown) {
  let matchedPath: string | undefined
  let redirectedTo: string | undefined
  let preservedQueryString = false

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
      url: () => '/about',
      parsedUrl: { shouldDecodeParam: true },
      hostname: () => 'example.test',
      cookie: () => undefined,
      languages: () => ['fr'],
    },
    response: { redirect: () => redirect },
  }

  const router = {
    usingDomains: false,
    match: (path: string) => {
      matchedPath = path
      return matchResult
    },
  } as unknown as Router

  const i18nManager = {
    defaultLocale: 'en',
    getSupportedLocaleFor: (locales: string | string[]) =>
      Array.isArray(locales) ? locales[0] : locales,
    locale: (locale: string) => ({ locale }) as I18n,
  } as unknown as I18nManager

  return {
    middleware: new LocalizedRoutingMiddleware(makeConfig(), i18nManager, /^(en|fr)$/i, router),
    context,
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
