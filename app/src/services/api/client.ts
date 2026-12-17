import { API_BASE } from '../config'

// Token 管理
export const tokenStorage = {
  get: () => localStorage.getItem('access_token'),
  set: (token: string) => localStorage.setItem('access_token', token),
  remove: () => localStorage.removeItem('access_token'),
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const token = tokenStorage.get()
    if (token) headers['Authorization'] = `Bearer ${token}`
    return headers
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    if (res.status === 401) {
      tokenStorage.remove()
      window.location.href = '/login'
      throw new Error('Unauthorized')
    }
    if (!res.ok) throw new Error(`API Error: ${res.status}`)
    const json = await res.json()

    // 后端约定恒定返回 HTTP 200，错误码放在 body.code 里，
    // 所以 token 失效（401）必须在此拦截，否则「token 过期」这条最常见的
    // 路径不会跳登录页，只会原地报一个错。
    if (json.code === 401) {
      tokenStorage.remove()
      window.location.href = '/login'
      throw new Error(json.message || '登录已过期，请重新登录')
    }
    // 403：已登录但无权限。不能跳登录页 —— 否则表现为「点一下就退出登录」，
    // 用户会以为是登录坏了，而实际是他的角色没有这个权限。
    if (json.code === 403) {
      throw new Error(json.message || '无权限执行该操作')
    }

    // 业务错误码
    if (json.code !== undefined && json.code !== 200 && json.code !== 0) {
      throw new Error(json.message || '请求失败')
    }
    return json.data !== undefined ? json.data : json
  }

  async get<T>(path: string, options?: { params?: Record<string, unknown> }): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`)
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value))
        }
      })
    }
    const res = await fetch(url.toString(), { headers: this.getHeaders() })
    return this.handleResponse<T>(res)
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    const isFormData = body instanceof FormData
    const headers = this.getHeaders()
    if (isFormData) delete headers['Content-Type'] // let browser set multipart boundary
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async delete<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    })
    return this.handleResponse<T>(res)
  }
}

export const apiClient = new ApiClient(API_BASE)
