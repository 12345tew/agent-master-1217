import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import App from '@/App'
import AuthGuard from '@/components/AuthGuard'
import { tokenStorage } from '@/services/api/client'
import { systemService } from '@/services/system'

afterEach(() => {
  localStorage.clear()
  window.history.pushState({}, '', '/')
  vi.restoreAllMocks()
})

describe('AuthGuard 登录守卫', () => {
  it('未登录访问受保护路由时跳转 /login', async () => {
    render(
      <MemoryRouter initialEntries={['/agents']}>
        <Routes>
          <Route path="/login" element={<div>登录页</div>} />
          <Route
            path="/agents"
            element={
              <AuthGuard>
                <div>受保护内容</div>
              </AuthGuard>
            }
          />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByText('登录页')).toBeInTheDocument()
    expect(screen.queryByText('受保护内容')).not.toBeInTheDocument()
  })

  it('已登录（存在 token）时正常渲染受保护内容', async () => {
    tokenStorage.set('mock-token')

    render(
      <MemoryRouter initialEntries={['/agents']}>
        <Routes>
          <Route path="/login" element={<div>登录页</div>} />
          <Route
            path="/agents"
            element={
              <AuthGuard>
                <div>受保护内容</div>
              </AuthGuard>
            }
          />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByText('受保护内容')).toBeInTheDocument()
    expect(screen.queryByText('登录页')).not.toBeInTheDocument()
  })
})

describe('App 路由权限集成（BrowserRouter）', () => {
  it('未登录访问 /agents 时重定向到 /login', async () => {
    window.history.pushState({}, '', '/agents')
    render(<App />)

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
    })
  })

  it('已登录但无权限访问 /system/settings 时显示无权限页并保留 token', async () => {
    tokenStorage.set('mock-token')
    vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
      roles: ['viewer'],
      permissions: ['agent:read'],
      is_superuser: false,
    })
    window.history.pushState({}, '', '/system/settings')

    render(<App />)

    expect(await screen.findByText('无权限访问此页面')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/system/settings')
    expect(tokenStorage.get()).toBe('mock-token')
  })

  it('超管访问 /system/settings 时不被无权限页拦截', async () => {
    tokenStorage.set('mock-token')
    vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
      roles: ['super_admin'],
      permissions: [],
      is_superuser: true,
    })
    window.history.pushState({}, '', '/system/settings')

    render(<App />)

    expect(await screen.findByText('工作台')).toBeInTheDocument()
    expect(screen.queryByText('无权限访问此页面')).not.toBeInTheDocument()
  })
})
