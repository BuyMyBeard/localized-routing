# AdonisJS Localized Routing

Localized route groups and locale-aware redirects for AdonisJS 7. This package uses `@adonisjs/i18n` to determine supported locales and the request's preferred locale.

## Install

```sh
node ace add @adonisjs/i18n
node ace add adonisjs-localized-routing
```

## Define localized routes

Wrap routes in `router.localeGroup()` to add the locale prefix:

```ts
import router from '@adonisjs/core/services/router'

router.localeGroup(() => {
  router.get('/').render('pages/home').as('home')
})

router.post('set-locale', router.setLocaleAction).as('set-locale')
```

With the default `localeParam: 'locale'`, the home route is available at `/en` or `/fr`, assuming those locales are configured in `config/i18n.ts`.

The locale switch action reads a `locale` field from the request, stores a supported locale in the `locale` cookie, and redirects back to the referring URL with the new locale prefix.

## Configuration

Edit `config/localized_routing.ts`, created by the configure command. The generated config enables redirects for `GET` and `HEAD`, preserves query strings, and uses the `locale` cookie. Set `preference.refererFallbackUrl` to choose where the locale switch action redirects when there is no referrer.

The middleware selects the locale from the URL first, then the locale cookie, then the request's accepted languages, and finally the i18n default locale. Locale-less requests redirect when a matching locale-prefixed route exists.
