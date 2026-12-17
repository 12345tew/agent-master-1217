import type { ReactNode } from 'react'
import { usePermission } from '@/contexts/PermissionContext'
import Forbidden from '@/pages/Forbidden'

/**
 * 路由级权限判断。
 *
 * 子路由一律继承其顶层模块的 read 权限（PROJECT_SPEC_V2 §2.5.7(4)），
 * 包括 /agents/:id/test 这类已注册但页面尚空的路径 —— 否则会出现
 * 「无权用户输入 URL 仍能进入空壳页」的缝隙。
 */
export default function PermissionRoute({
  permission,
  children,
}: {
  permission: string
  children: ReactNode
}) {
  const { has, loading } = usePermission()

  // 权限还在拉取时不渲染，避免先闪一下「无权限」再显示正常内容
  if (loading) return null
  if (!has(permission)) return <Forbidden />
  return <>{children}</>
}
