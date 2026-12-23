import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PermissionProvider, usePermission } from '@/contexts/PermissionContext'
import { systemService } from '@/services/system'

function Probe() {
  const { has, isSuperuser, roles, permissions } = usePermission()
  return (
    <div>
      <span data-testid="super">{String(isSuperuser)}</span>
      <span data-testid="roles">{roles.join(',')}</span>
      <span data-testid="count">{permissions.size}</span>
      <span data-testid="agent-read">{String(has('agent:read'))}</span>
      <span data-testid="agent-create">{String(has('agent:create'))}</span>
      <span data-testid="system-settings">{String(has('system:settings'))}</span>
    </div>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('PermissionContext 权限上下文', () => {
  it('加载期间显示加载占位，加载完成后按权限集计算 has()', async () => {
    let resolveFn!: (value: { roles: string[]; permissions: string[]; is_superuser: boolean }) => void
    vi.spyOn(systemService, 'getMyPermissions').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFn = resolve
        })
    )

    render(
      <PermissionProvider>
        <Probe />
      </PermissionProvider>
    )

    expect(screen.getByText('正在加载权限…')).toBeInTheDocument()
    expect(screen.queryByTestId('agent-read')).not.toBeInTheDocument()

    resolveFn({
      roles: ['viewer'],
      permissions: ['agent:read', 'model:read'],
      is_superuser: false,
    })

    await screen.findByTestId('agent-read')
    expect(screen.getByTestId('agent-read')).toHaveTextContent('true')
    expect(screen.getByTestId('agent-create')).toHaveTextContent('false')
    expect(screen.getByTestId('system-settings')).toHaveTextContent('false')
    expect(screen.getByTestId('roles')).toHaveTextContent('viewer')
    expect(screen.getByTestId('count')).toHaveTextContent('2')
  })

  it('超管短路：即使 permissions 为空集，has() 仍恒为 true（双保险）', async () => {
    vi.spyOn(systemService, 'getMyPermissions').mockResolvedValue({
      roles: ['super_admin'],
      permissions: [],
      is_superuser: true,
    })

    render(
      <PermissionProvider>
        <Probe />
      </PermissionProvider>
    )

    await screen.findByTestId('agent-read')
    expect(screen.getByTestId('super')).toHaveTextContent('true')
    expect(screen.getByTestId('agent-read')).toHaveTextContent('true')
    expect(screen.getByTestId('agent-create')).toHaveTextContent('true')
    expect(screen.getByTestId('system-settings')).toHaveTextContent('true')
  })

  it('拉取权限失败时显示错误与重试按钮，重试成功后恢复渲染', async () => {
    const spy = vi
      .spyOn(systemService, 'getMyPermissions')
      .mockRejectedValueOnce(new Error('网络异常'))
      .mockResolvedValueOnce({
        roles: ['operator'],
        permissions: ['agent:read'],
        is_superuser: false,
      })

    render(
      <PermissionProvider>
        <Probe />
      </PermissionProvider>
    )

    expect(await screen.findByText('无法获取权限信息')).toBeInTheDocument()
    expect(screen.getByText('网络异常')).toBeInTheDocument()
    expect(screen.queryByTestId('agent-read')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '重试' }))
    await screen.findByTestId('agent-read')
    expect(screen.getByTestId('agent-read')).toHaveTextContent('true')
    expect(screen.getByTestId('roles')).toHaveTextContent('operator')
    expect(spy).toHaveBeenCalledTimes(2)
  })
})
