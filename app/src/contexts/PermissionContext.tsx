import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { systemService } from '@/services/system'

interface PermissionContextValue {
  /** 当前用户拥有的权限码（超管为全部权限码，由后端展开） */
  permissions: Set<string>
  isSuperuser: boolean
  roles: string[]
  loading: boolean
  has: (code: string) => boolean
}

const PermissionContext = createContext<PermissionContextValue | null>(null)

export function PermissionProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<Set<string>>(new Set())
  const [roles, setRoles] = useState<string[]>([])
  const [isSuperuser, setIsSuperuser] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    systemService
      .getMyPermissions()
      .then((res) => {
        if (cancelled) return
        setPermissions(new Set(res.permissions))
        setRoles(res.roles)
        setIsSuperuser(res.is_superuser)
      })
      .catch((err) => {
        // token 过期时 client.ts 已负责跳登录，这里只管真实失败
        if (cancelled) return
        setError(err instanceof Error ? err.message : '无法获取权限信息')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const value = useMemo<PermissionContextValue>(
    () => ({
      permissions,
      roles,
      isSuperuser,
      loading,
      // 超管短路是**必须**的，不是优化：
      // 后端对超管返回全部权限码，但即使那个契约被破坏（返回空集），
      // 这里也必须让管理员看到完整界面 —— 见 PROJECT_SPEC_V2 反目标 2。
      has: (code: string) => isSuperuser || permissions.has(code),
    }),
    [permissions, roles, isSuperuser, loading]
  )

  // 权限未就绪时**不渲染业务界面**。
  // 否则菜单与按钮会在权限到达前先按「无权限」渲染一遍，再刷地冒出来；
  // 更糟的是拉取失败时会停在一个「只剩工作台」的界面里，用户完全不知道
  // 发生了什么（client.ts 只在 401/403 时清 token，网络错误不会跳登录）。
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen text-sm text-gray-500">
        正在加载权限…
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-3 text-center">
        <p className="text-sm text-gray-900">无法获取权限信息</p>
        <p className="text-xs text-gray-500 max-w-md">{error}</p>
        <button
          className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm hover:bg-blue-600 transition-all"
          onClick={() => setReloadKey((k) => k + 1)}
        >
          重试
        </button>
      </div>
    )
  }

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}

export function usePermission(): PermissionContextValue {
  const ctx = useContext(PermissionContext)
  if (!ctx) {
    throw new Error('usePermission 必须在 PermissionProvider 内使用')
  }
  return ctx
}
