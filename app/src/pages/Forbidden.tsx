import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'

/**
 * 无权限提示页。
 *
 * 刻意**不跳转登录页**：403 的含义是「你的身份没问题，但这件事不归你做」，
 * 跳登录会让用户以为自己的账号出了问题，而实际只需要换个人来做。
 */
export default function Forbidden() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <ShieldAlert className="h-12 w-12 text-gray-300 mb-4" />
      <h2 className="text-lg font-medium text-gray-900 mb-1">无权限访问此页面</h2>
      <p className="text-sm text-gray-500 mb-6">
        当前账号的角色不包含访问该页面所需的权限，请联系管理员分配。
      </p>
      <Link
        to="/"
        className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm hover:bg-blue-600 transition-all"
      >
        返回工作台
      </Link>
    </div>
  )
}
