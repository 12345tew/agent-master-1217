import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient, tokenStorage } from '@/services/api/client'

function mockFetchResponse(status: number, body: unknown) {
  const ok = status >= 200 && status < 300
  return vi.fn().mockResolvedValue({
    status,
    ok,
    json: vi.fn().mockResolvedValue(body),
  })
}

const originalLocation = window.location

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn())
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { href: 'http://localhost/' },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
  })
})

describe('ApiClient 401 / 403 错误契约', () => {
  it('业务码 401：清除 token 并跳转 /login', async () => {
    tokenStorage.set('expired-token')
    vi.stubGlobal('fetch', mockFetchResponse(200, { code: 401, message: '未登录或 token 已过期', data: null }))

    await expect(apiClient.get('/users/me')).rejects.toThrow('未登录或 token 已过期')

    expect(tokenStorage.get()).toBeNull()
    expect(window.location.href).toBe('/login')
  })

  it('业务码 403：保留 token、不跳转，抛出无权限错误', async () => {
    tokenStorage.set('valid-token')
    vi.stubGlobal(
      'fetch',
      mockFetchResponse(200, { code: 403, message: '无权限执行该操作（缺少 agent:delete）', data: null })
    )

    await expect(apiClient.delete('/agents/1')).rejects.toThrow('无权限执行该操作（缺少 agent:delete）')

    expect(tokenStorage.get()).toBe('valid-token')
    expect(window.location.href).toBe('http://localhost/')
  })

  it('HTTP 401：清除 token 并跳转 /login', async () => {
    tokenStorage.set('expired-token')
    vi.stubGlobal('fetch', mockFetchResponse(401, { detail: 'Not authenticated' }))

    await expect(apiClient.get('/roles/')).rejects.toThrow('Unauthorized')

    expect(tokenStorage.get()).toBeNull()
    expect(window.location.href).toBe('/login')
  })

  it('其他业务错误码：保留 token 并抛出后端 message', async () => {
    tokenStorage.set('valid-token')
    vi.stubGlobal('fetch', mockFetchResponse(200, { code: 30001, message: '角色已存在', data: null }))

    await expect(apiClient.post('/roles', { code: 'x' })).rejects.toThrow('角色已存在')

    expect(tokenStorage.get()).toBe('valid-token')
    expect(window.location.href).toBe('http://localhost/')
  })

  it('请求头自动注入 Authorization: Bearer token，成功响应返回 data', async () => {
    tokenStorage.set('valid-token')
    const fetchMock = mockFetchResponse(200, { code: 200, data: { ok: true } })
    vi.stubGlobal('fetch', fetchMock)

    const data = await apiClient.get('/users/me/permissions')

    expect(data).toEqual({ ok: true })
    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers.Authorization).toBe('Bearer valid-token')
  })
})
