import { type HttpContext, type HttpRequest, type Router } from '@adonisjs/core/http'
import type { ResolvedLocalizedRoutingConfig } from './types.ts'
import type { I18n, I18nManager } from '@adonisjs/i18n'
import type { NextFn } from '@adonisjs/core/types/http'

interface ViewRenderer {
  share(data: Record<string, unknown>): void
}

declare module '@adonisjs/core/http' {
  export interface HttpContext {
    i18n: I18n
  }
}

export default class LocalizedRoutingMiddleware {
  #config: ResolvedLocalizedRoutingConfig

  #regex: RegExp

  #i18nManager: I18nManager

  #router: Router

  constructor(
    config: ResolvedLocalizedRoutingConfig,
    i18nManager: I18nManager,
    regex: RegExp,
    router: Router
  ) {
    this.#config = config
    this.#regex = regex
    this.#i18nManager = i18nManager
    this.#router = router
  }

  async handle(ctx: HttpContext, next: NextFn) {
    const config = this.#config
    const { request } = ctx
    const router = this.#router
    const method = request.method()
    const url = ctx.request.url()
    const hostname = router.usingDomains ? ctx.request.hostname() : undefined
    const defaultLocale = this.#i18nManager.defaultLocale
    let locale = this.getUrlLocale(request)
    if (config.redirect.enabled && isIn(config.redirect.methods, method) && !locale) {
      const fakeRoute = `/${defaultLocale}${url}`
      const res = router.match(fakeRoute, method, request.parsedUrl.shouldDecodeParam, hostname)
      if (res) {
        const redirect = ctx.response.redirect()
        if (config.redirect.preserveQueryString) {
          return redirect.withQs().toPath(`/${this.getFallbackLocale(request)}${url}`)
        }
        return redirect.toPath(`/${this.getFallbackLocale(request)}${url}`)
      }
    }
    if (!locale) {
      locale = this.getFallbackLocale(request)
    }

    ctx.i18n = this.#i18nManager.locale(locale)

    if ('view' in ctx) {
      const view = ctx.view as ViewRenderer
      if (config.edge.shareI18n) {
        view.share({ i18n: ctx.i18n })
      }
      view.share({
        [config.edge.routeHelperName]: (...args: any[]) =>
          localizedUrlFor(
            locale,
            config.localeParam,
            router.urlBuilder.urlFor.bind(router.urlBuilder),
            ...args
          ),
        [config.edge.signedRouteHelperName]: (...args: any[]) =>
          localizedUrlFor(
            locale,
            config.localeParam,
            router.urlBuilder.signedUrlFor.bind(router.urlBuilder),
            ...args
          ),
      })
    }

    return next()
  }

  getUrlLocale(request: HttpRequest): string | null {
    const firstUrlSegment = request.url().split('/').find(Boolean)

    if (!firstUrlSegment) return null

    const match = this.#regex.exec(firstUrlSegment)
    if (match) {
      return match[1].toLowerCase()
    }
    return null
  }

  getFallbackLocale(request: HttpRequest): string {
    const localeOverride = request.cookie(this.#config.preference.cookieName)
    const defaultLocale = this.#i18nManager.defaultLocale
    if (typeof localeOverride === 'string') {
      return this.#i18nManager.getSupportedLocaleFor(localeOverride) ?? defaultLocale
    }
    const userLanguages = request.languages()
    return this.#i18nManager.getSupportedLocaleFor(userLanguages) ?? defaultLocale
  }
}

function isIn<T>(values: readonly T[], x: any): x is T {
  return values.includes(x)
}

function localizedUrlFor(
  locale: string,
  localeParam: string,
  func: (...args: any[]) => any,
  ...args: any[]
) {
  let routeParams: any = args[1]

  if (Array.isArray(routeParams)) {
    routeParams = [locale, ...routeParams]
  } else if (routeParams && typeof routeParams === 'object') {
    routeParams = { ...routeParams, [localeParam]: locale }
  } else {
    routeParams = [locale]
  }

  args[1] = routeParams
  return func(...args)
}
