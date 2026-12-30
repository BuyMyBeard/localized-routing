import type { ApplicationService } from '@adonisjs/core/types'
import LocalizedRoutingMiddleware from '../src/localized_routing_middleware.ts'
import type { ResolvedLocalizedRoutingConfig } from '../src/types.ts'
import { type HttpContext, RequestValidator, type RouteGroup, Router } from '@adonisjs/core/http'
import { RuntimeException } from '@adonisjs/core/exceptions'
import type { I18nManager } from '@adonisjs/i18n'
import type { RouteMatcher } from '@adonisjs/core/types/http'

/**
 * HttpContext and Redirect augmentations
 */
declare module '@adonisjs/core/http' {
  export interface Router {
    localeGroup(this: Router, callback: () => void): RouteGroup
    localePrefix: string
    localeParam: string
    setLocaleAction(ctx: HttpContext): Promise<void>
    localeMatcher(): {
      match: RegExp
      cast: (value: string) => string
    }
  }
}

declare module '@adonisjs/core/types' {
  export interface ContainerBindings {
    i18n: I18nManager
  }
}

// declare module '@adonisjs/core/types/http' {
//   export interface RouteMatchers {
//     locale(): {
//         match: RegExp;
//         cast: (value: string) => number;
//     };
//   }
// }

/**
 * ShieldProvider is responsible for registering the Shield security middleware
 * with the AdonisJS container. It handles the configuration and initialization
 * of security features like CSRF protection, content security policy, and more.
 *
 * @example
 * ```ts
 * // Provider is automatically registered in providers array
 * const providers = [
 *   () => import('adonisjs-localized-routing/localized_routing_provider')
 * ]
 * ```
 */
export default class LocalizedRoutingProvider {
  #regex?: RegExp
  #config?: ResolvedLocalizedRoutingConfig
  #i18nManager?: I18nManager
  /**
   * Creates a new instance of LocalizedRoutingProvider
   *
   * @param app - The AdonisJS application service instance
   */
  constructor(protected app: ApplicationService) {}

  /**
   * Registers LocalizedRoutingMiddleware to the container with proper configuration
   * and dependencies. This method binds the middleware to the IoC container
   * and computes the locale matcher regex.
   */
  async register() {
    const config = this.app.config.get<ResolvedLocalizedRoutingConfig | undefined>(
      'localized_routing'
    )
    this.#config = config

    if (!config) {
      throw new RuntimeException(
        'Invalid default export from "config/localized_routing.ts" file. Make sure to use defineConfig method'
      )
    }

    Router.getter('localeParam', function () {
      return config.localeParam
    })
    Router.getter('localePrefix', function () {
      return `/:${config.localeParam}`
    })

    Router.macro('localeMatcher', () => this.#localeMatcher())

    Router.macro('localeGroup', function (this: Router, callback: () => void) {
      return this.group(callback)
        .prefix(this.localePrefix)
        .where(config.localeParam, this.localeMatcher())
    })

    Router.macro('setLocaleAction', async (ctx: HttpContext) => {
      const locale = ctx.request.input('locale')
      this.#setLocalePreferenceCookie(ctx, locale)
      return this.#redirectToNewLocale(ctx, locale)
    })

    if (config.validation.enabled) {
      RequestValidator.messagesProvider = (ctx) => {
        return ctx.i18n.createMessagesProvider()
      }
    }
  }

  async boot() {
    const i18nManager = await this.app.container.make('i18n')
    await i18nManager.loadTranslations()
    this.#i18nManager = i18nManager

    this.#regex = new RegExp(`^(${i18nManager.supportedLocales().join('|')})$`, 'i')

    const router = await this.app.container.make('router')

    this.app.container.bind(LocalizedRoutingMiddleware, async () => {
      return new LocalizedRoutingMiddleware(this.#config!, i18nManager, this.#regex!, router)
    })
  }

  #localeMatcher() {
    return {
      match: this.#regex!,
      cast: (value) => value.toLowerCase(),
    } satisfies RouteMatcher
  }

  #setLocalePreferenceCookie(ctx: HttpContext, locale: string) {
    const i18nManager = this.#i18nManager!
    const config = this.#config!
    const supportedLocales = i18nManager.supportedLocales()
    if (supportedLocales.includes(locale)) {
      ctx.response.cookie(config.preference.cookieName, locale, config.preference.cookie)
    }
  }

  #redirectToNewLocale(ctx: HttpContext, locale: string) {
    const i18nManager = this.#i18nManager!
    const config = this.#config!
    const supportedLocales = i18nManager.supportedLocales()
    if (!supportedLocales.includes(locale)) {
      const redirect = ctx.response.redirect()
      if (config.redirect.preserveQueryString) {
        return redirect.withQs().back()
      }
      return redirect.back()
    }

    const fallback = config.preference.refererFallbackUrl(locale)
    const referer = new URL(ctx.request.header('referer') || fallback)
    const firstUrlSegment = referer.pathname.split('/').find(Boolean)
    let newUrl = referer.pathname
    if (firstUrlSegment && this.#regex!.exec(firstUrlSegment)) {
      newUrl = referer.pathname.replace(firstUrlSegment, locale)
    }

    const redirect = ctx.response.redirect()
    if (config.redirect.preserveQueryString) {
      return redirect.withQs().toPath(newUrl)
    }
    return redirect.toPath(newUrl)
  }
}
