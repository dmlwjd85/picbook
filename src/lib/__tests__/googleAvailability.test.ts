// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('does not contact production providers while testing authentication locally', async () => {
  const { googleAvailable } = await import('../googleAvailability')
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  expect(await googleAvailable('demo', true)).toBe(true)
  expect(request).not.toHaveBeenCalled()
})

it('handles disabled providers without posting an identifier or attempting a login', async () => {
  const { googleAvailable } = await import('../googleAvailability')
  const request = vi.fn().mockResolvedValue({
    status: 400, json: async () => ({ error: { message: 'OPERATION_NOT_ALLOWED : missing provider' } }),
  })
  vi.stubGlobal('fetch', request)
  expect(await googleAvailable('test', false)).toBe(false)
  expect(await googleAvailable('test', false)).toBe(false)
  expect(request).toHaveBeenCalledTimes(1)
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    providerId: 'google.com', continueUri: location.origin + '/__/auth/handler',
  })
})

it('leaves Google sign-in available for an enabled provider', async () => {
  const { googleAvailable } = await import('../googleAvailability')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 200 }))
  expect(await googleAvailable('test', false)).toBe(true)
})
