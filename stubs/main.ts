import { basename, join } from 'node:path'

/**
 * Path to the root directory where the stubs are stored. We use
 * this path within commands and the configure hook
 */
export const stubsRoot =
  basename(import.meta.dirname) === 'stubs'
    ? import.meta.dirname
    : join(import.meta.dirname, 'stubs')
