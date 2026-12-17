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

  useEffect(() => {
    let cancelled = false
    systemService
      .getMyPermissions()
      .then((res) => {
        if (cancelled) return
        setPermissions(new Set(res.permissions))
        setRoles(res.roles)
        setIsSuperuser(res.is_superuser)
      })
      .catch(() => {
        // 拉取失败（如 token 过期）时保持空权限；client.ts 已经处理了跳登录
        if (cancelled) return
        setPermissions(new Set())
        setRoles([])
        setIsSuperuser(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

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
    // has 依赖 isSuperuser / permissions，故一并放入依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permissions, roles, isSuperuser, loading]
  )

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}

export function usePermission(): PermissionContextValue {
  const ctx = useContext(PermissionContext)
  if (!ctx) {
    throw new Error('usePermission 必须在 PermissionProvider 内使用')
  }
  return ctx
}
