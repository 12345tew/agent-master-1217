import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PermissionProvider } from '@/contexts/PermissionContext'
import DashboardLayout from '@/layouts/DashboardLayout'
import { systemService } from '@/services/system'

const BUSINESS_MENUS = [
  '工作台',
  'Agent管理',
  '模型管理',
  'Prompt管理',
  '知识库',
  '工具管理',
  '对话日志',
  '数据统计',
]

const SYSTEM_MENUS = [
  '用户管理',
  '角色管理',
  '权限管理',
  'API密钥',
  '审计日志',
  '告警规则',
  '系统配置',
]

const VIEWER_CODES = [
  'agent:read',
  'model:read',
  'provider:read',
  'prompt:read',
  'knowledge:read',
  'tool:read',
  'user:read',
  'role:read',
  'permission:read',
  'analytics:read',
  'conversation:read',
]

function renderLayout(options: { permissions?: string[]; isSuperuser?: boolean } = {}) {
  vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
    roles: options.isSuperuser ? ['super_admin'] : ['custom'],
    permissions: options.permissions ?? [],
    is_superuser: options.isSuperuser ?? false,
  })

  return render(
    <MemoryRouter initialEntries={['/']}>
      <PermissionProvider>
        <Routes>
          <Route path="/" element={<DashboardLayout />}>
            <Route index element={<div>页面内容</div>} />
            <Route path="*" element={<div>页面内容</div>} />
          </Route>
        </Routes>
      </PermissionProvider>
    </MemoryRouter>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DashboardLayout 菜单权限过滤', () => {
  it('admin（超管）即使 permissions 为空集也能看到全部业务菜单与系统管理分组', async () => {
    renderLayout({ isSuperuser: true })
    await screen.findByText('工作台')

    for (const label of BUSINESS_MENUS) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    expect(screen.getByText('系统设置')).toBeInTheDocument()
    expect(screen.getByText('系统管理')).toBeInTheDocument()

    await userEvent.click(screen.getByText('系统管理'))
    for (const label of SYSTEM_MENUS) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it('只拥有业务 read 权限时只显示对应业务菜单，系统管理分组整体隐藏', async () => {
    renderLayout({ permissions: ['agent:read', 'model:read'] })
    await screen.findByText('工作台')

    expect(screen.getByText('Agent管理')).toBeInTheDocument()
    expect(screen.getByText('模型管理')).toBeInTheDocument()
    expect(screen.queryByText('Prompt管理')).not.toBeInTheDocument()
    expect(screen.queryByText('知识库')).not.toBeInTheDocument()
    expect(screen.queryByText('工具管理')).not.toBeInTheDocument()
    expect(screen.queryByText('对话日志')).not.toBeInTheDocument()
    expect(screen.queryByText('数据统计')).not.toBeInTheDocument()
    expect(screen.queryByText('系统设置')).not.toBeInTheDocument()
    expect(screen.queryByText('系统管理')).not.toBeInTheDocument()
  })

  it('viewer 只读模板：显示全部业务菜单与可读的系统管理子项，不显示预留系统页', async () => {
    renderLayout({ permissions: VIEWER_CODES })
    await screen.findByText('工作台')

    for (const label of BUSINESS_MENUS) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }

    await userEvent.click(screen.getByText('系统管理'))
    expect(screen.getByText('用户管理')).toBeInTheDocument()
    expect(screen.getByText('角色管理')).toBeInTheDocument()
    expect(screen.getByText('权限管理')).toBeInTheDocument()
    expect(screen.queryByText('API密钥')).not.toBeInTheDocument()
    expect(screen.queryByText('审计日志')).not.toBeInTheDocument()
    expect(screen.queryByText('告警规则')).not.toBeInTheDocument()
    expect(screen.queryByText('系统配置')).not.toBeInTheDocument()
  })

  it('仅有 user:read 时系统管理分组内只显示用户管理', async () => {
    renderLayout({ permissions: ['user:read'] })
    await screen.findByText('工作台')

    expect(screen.queryByText('Agent管理')).not.toBeInTheDocument()
    expect(screen.getByText('系统管理')).toBeInTheDocument()

    await userEvent.click(screen.getByText('系统管理'))
    expect(screen.getByText('用户管理')).toBeInTheDocument()
    expect(screen.queryByText('角色管理')).not.toBeInTheDocument()
    expect(screen.queryByText('权限管理')).not.toBeInTheDocument()
    expect(screen.queryByText('系统配置')).not.toBeInTheDocument()
  })
})
