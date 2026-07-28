import type Configure from '@adonisjs/core/commands/configure'
import { stubsRoot } from './stubs/main.ts'

export async function configure(command: Configure) {
  const codemods = await command.createCodemods()

  /**
   * Add i18n package if not already installed
   */
  await codemods.installPackages([
    {name: '@adonisjs/i18n', isDevDependency: false}
  ])

  /**
   * Publish config file
   */
  await codemods.makeUsingStub(stubsRoot, 'config/localized_routing.stub', {})

  /**
   * Register provider
   */
  await codemods.updateRcFile((rcFile) => {
    rcFile.addProvider('adonisjs-localized-routing/localized_routing_provider')
  })

  /**
   * Register middleware
   */
  await codemods.registerMiddleware('router', [
    {
      path: 'adonisjs-localized-routing/localized_routing_middleware',
    },
  ])
}
