import type { CookieOptions } from '@adonisjs/core/types/http'

type ResolvedLocalePreferenceConfig = {
  cookieName: string
  cookie: Omit<CookieOptions, 'expires'>
  refererFallbackUrl: (locale: string) => string
}

type LocalePreferenceConfig = {
  cookieName?: string
  cookie?: Omit<Partial<CookieOptions>, 'maxAge' | 'expires'>
  refererFallbackUrl: (locale: string) => string
}

export type ValidationConfig = {
  enabled: boolean
}

type RedirectConfig = {
  enabled: boolean
  methods: readonly ('GET' | 'HEAD')[]
  preserveQueryString: boolean
}

type EdgeConfig = {
  shareI18n: boolean
  routeHelperName: string
  signedRouteHelperName: string
}

export type ResolvedLocalizedRoutingConfig = {
  localeParam: string
  validation: ValidationConfig
  redirect: RedirectConfig
  preference: ResolvedLocalePreferenceConfig
  edge: EdgeConfig
}

export type LocalizedRoutingConfig = {
  localeParam: string
  validation: Partial<ValidationConfig>
  redirect: Partial<RedirectConfig>
  preference: LocalePreferenceConfig
  edge: Partial<EdgeConfig>
}
