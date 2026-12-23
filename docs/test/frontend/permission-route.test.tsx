import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PermissionProvider } from '@/contexts/PermissionContext'
import PermissionRoute from '@/components/PermissionRoute'
import { systemService } from '@/services/system'

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/system/settings']}>
      <PermissionProvider>
        <Routes>
          <Route path="/login" element={<div>登录页</div>} />
          <Route
            path="/system/settings"
            element={
              <PermissionRoute permission="system:settings">
                <div>系统配置内容</div>
              </PermissionRoute>
            }
          />
        </Routes>
      </PermissionProvider>
    </MemoryRouter>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('PermissionRoute 路由级权限拦截', () => {
  it('无权限时渲染无权限页（停留原页，不跳登录）', async () => {
    vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
      roles: ['viewer'],
      permissions: ['agent:read'],
      is_superuser: false,
    })

    renderProtectedRoute()

    expect(await screen.findByText('无权限访问此页面')).toBeInTheDocument()
    expect(screen.queryByText('系统配置内容')).not.toBeInTheDocument()
    expect(screen.queryByText('登录页')).not.toBeInTheDocument()
  })

  it('具备所需权限时渲染目标页面', async () => {
    vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
      roles: ['admin'],
      permissions: ['system:settings'],
      is_superuser: false,
    })

    renderProtectedRoute()

    expect(await screen.findByText('系统配置内容')).toBeInTheDocument()
    expect(screen.queryByText('无权限访问此页面')).not.toBeInTheDocument()
  })

  it('超管即使 permissions 为空集也放行（双保险）', async () => {
    vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
      roles: ['super_admin'],
      permissions: [],
      is_superuser: true,
    })

    renderProtectedRoute()

    expect(await screen.findByText('系统配置内容')).toBeInTheDocument()
  })

  it('权限加载中不提前渲染无权限页', async () => {
    vi.spyOn(systemService, 'getMyPermissions').mockImplementation(
      () =>
        new Promise(() => {
          /* 保持加载中 */
        })
    )

    renderProtectedRoute()

    expect(screen.getByText('正在加载权限…')).toBeInTheDocument()
    expect(screen.queryByText('无权限访问此页面')).not.toBeInTheDocument()
  })
})
