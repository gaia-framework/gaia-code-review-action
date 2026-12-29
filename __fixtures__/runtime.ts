import { jest } from '@jest/globals'
import type { ActionRuntime } from '../src/main.js'

export interface RuntimeFixture {
  readonly runtime: ActionRuntime
  readonly getInput: ReturnType<typeof jest.fn<(name: string) => string>>
  readonly getIDToken: ReturnType<typeof jest.fn<(audience: string) => Promise<string>>>
  readonly setSecret: ReturnType<typeof jest.fn<(secret: string) => void>>
  readonly setOutput: ReturnType<typeof jest.fn<(name: string, value: string) => void>>
  readonly info: ReturnType<typeof jest.fn<(message: string) => void>>
}

export function createRuntimeFixture(
  inputs: Readonly<Record<string, string>> = {}
): RuntimeFixture {
  const getInput = jest.fn((name: string) => inputs[name] ?? '')
  const getIDToken = jest
    .fn<(audience: string) => Promise<string>>()
    .mockResolvedValue('signed-oidc-token')
  const setSecret = jest.fn((_secret: string) => undefined)
  const setOutput = jest.fn((_name: string, _value: string) => undefined)
  const info = jest.fn((_message: string) => undefined)
  return {
    runtime: {
      getInput,
      getIDToken,
      setSecret,
      setOutput,
      info
    },
    getInput,
    getIDToken,
    setSecret,
    setOutput,
    info
  }
}
