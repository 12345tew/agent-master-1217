import { afterEach, describe, expect, it, vi } from 'vitest'
import { USE_MOCK } from '@/services/config'
import { systemService } from '@/services/system'
import { mockSystemService } from '@/services/mock/system'
import { mockPermissions } from '@/services/mock/data/system'
import { mockAuthService } from '@/services/mock/auth'
import { tokenStorage } from '@/services/api/client'

const EXPECTED_CODES = [
  'agent:read', 'agent:create', 'agent:update', 'agent:delete', 'agent:publish',
  'knowledge:read', 'knowledge:create', 'knowledge:update', 'knowledge:delete', 'knowledge:upload', 'knowledge:test',
  'prompt:read', 'prompt:create', 'prompt:update', 'prompt:delete', 'prompt:publish',
  'tool:read', 'tool:create', 'tool:update', 'tool:delete', 'tool:execute',
  'provider:read', 'provider:create', 'provider:update', 'provider:delete', 'provider:test',
  'model:read', 'model:create', 'model:update', 'model:delete',
  'user:read', 'user:create', 'user:delete', 'user:assign-role',
  'role:read', 'role:create', 'role:update', 'role:delete', 'role:assign-permission',
  'permission:read', 'permission:create', 'permission:update', 'permission:delete',
  'analytics:read', 'conversation:read',
  'system:apikey', 'system:audit', 'system:alert', 'system:settings',
]

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('Mock 模式权限数据契约', () => {
  it('测试环境运行在 Mock 模式且 systemService 指向 mockSystemService', () => {
    expect(USE_MOCK).toBe(true)
    expect(systemService).toBe(mockSystemService)
  })

  it('Mock 权限码表为 49 条、无重复、数字 id 1-49，与后端权限码一致', () => {
    expect(mockPermissions).toHaveLength(49)
    expect(new Set(mockPermissions.map((p) => p.code)).size).toBe(49)
    expect(new Set(mockPermissions.map((p) => p.code))).toEqual(new Set(EXPECTED_CODES))
    expect(mockPermissions.map((p) => p.id)).toEqual(
      Array.from({ length: 49 }, (_, i) => i + 1)
    )
    for (const perm of mockPermissions) {
      expect(typeof perm.id).toBe('number')
      expect(perm.code).not.toContain('*')
      expect(perm.code).toMatch(/^[a-z-]+:[a-z-]+$/)
    }
  })

  it('Mock getMyPermissions 返回超管语义（is_superuser=true + 全部 49 条），has() 恒为 true', async () => {
    const result = await mockSystemService.getMyPermissions()
    expect(result.is_superuser).toBe(true)
    expect(result.roles).toEqual(['super_admin'])
    expect(new Set(result.permissions)).toEqual(new Set(EXPECTED_CODES))
    expect(result.permissions).toHaveLength(49)
  })

  it('Mock 登录写入 token、isLoggedIn 为 true，登出后清理 token', async () => {
    await mockAuthService.login({
      username: 'admin',
      password: '123456',
      captcha_key: 'mock-captcha-key',
      captcha_code: 'ABCD',
    })
    expect(mockAuthService.isLoggedIn()).toBe(true)
    expect(tokenStorage.get()).toMatch(/^mock-token-/)

    mockAuthService.logout()
    expect(mockAuthService.isLoggedIn()).toBe(false)
    expect(tokenStorage.get()).toBeNull()
  })
})
