import type { LocalizedRoutingConfig, ResolvedLocalizedRoutingConfig } from './types.ts'

export function defineConfig(config: LocalizedRoutingConfig): ResolvedLocalizedRoutingConfig {
  const { redirect, preference, edge, validation } = config
  const cookie = preference?.cookie
  return {
    localeParam: config.localeParam ?? 'locale',
    validation: {
      enabled: validation.enabled ?? false,
    },
    redirect: {
      enabled: redirect.enabled ?? true,
      methods: redirect.methods ?? ['GET', 'HEAD'],
      preserveQueryString: redirect.preserveQueryString ?? true,
    },
    preference: {
      cookieName: preference.cookieName ?? 'locale',
      cookie: {
        sameSite: cookie?.sameSite ?? 'lax',
        secure: cookie?.secure ?? false,
        path: cookie?.path ?? '/',
        httpOnly: cookie?.httpOnly ?? true,
        maxAge: '1 year',
        domain: cookie?.domain ?? '',
        partitioned: cookie?.partitioned,
        priority: cookie?.priority,
      },
      refererFallbackUrl: preference.refererFallbackUrl,
    },
    edge: {
      routeHelperName: edge.routeHelperName ?? 'localizedUrlFor',
      signedRouteHelperName: edge.signedRouteHelperName ?? 'localizedSignedUrlFor',
      shareI18n: edge.shareI18n ?? true,
    },
  } satisfies ResolvedLocalizedRoutingConfig
}
