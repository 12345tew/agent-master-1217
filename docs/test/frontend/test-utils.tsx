import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { systemService } from '@/services/system'
import { PermissionProvider } from '@/contexts/PermissionContext'

export interface PermissionsPayload {
  roles: string[]
  permissions: string[]
  is_superuser: boolean
}

export function mockMyPermissions(payload: Partial<PermissionsPayload> = {}) {
  return vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
    roles: payload.roles ?? [],
    permissions: payload.permissions ?? [],
    is_superuser: payload.is_superuser ?? false,
  })
}

/**
 * 在 MemoryRouter + PermissionProvider 下渲染页面，注入指定权限上下文。
 * 权限上下文来自被 spy 的 systemService.getMyPermissions（Mock 模式）。
 */
export function renderWithAccess(
  ui: ReactElement,
  options: {
    permissions?: string[]
    isSuperuser?: boolean
    roles?: string[]
    initialEntry?: string
  } = {}
) {
  mockMyPermissions({
    permissions: options.permissions,
    is_superuser: options.isSuperuser,
    roles: options.roles,
  })
  return render(
    <MemoryRouter initialEntries={[options.initialEntry ?? '/']}>
      <PermissionProvider>{ui}</PermissionProvider>
    </MemoryRouter>
  )
}
