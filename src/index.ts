import * as core from '@actions/core'
import { failureMessage } from './errors.js'
import { run } from './main.js'

try {
  await run()
} catch (error) {
  core.setFailed(failureMessage(error))
}
