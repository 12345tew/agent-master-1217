import { apiClient, tokenStorage } from './client'
import { API_BASE } from '../config'

export interface BackendChatMessage {
  id: number
  session_id: number
  role: string
  content: string
  tool_calls: Record<string, unknown> | null
  created_at: string
}

export interface BackendChatResponse {
  session_id: number
  reply: string
  tool_calls: Record<string, unknown>[]
  messages: BackendChatMessage[]
}

export interface BackendSession {
  id: number
  title: string
  status: string
  created_at: string
  message_count: number
}

export const apiAssistantService = {
  async chat(message: string, sessionId?: number): Promise<BackendChatResponse> {
    return apiClient.post('/assistant/chat', {
      message,
      session_id: sessionId ?? null,
    })
  },

  async listSessions(): Promise<BackendSession[]> {
    return apiClient.get('/assistant/sessions')
  },

  async getSessionMessages(sessionId: number): Promise<BackendChatMessage[]> {
    return apiClient.get(`/assistant/sessions/${sessionId}`)
  },

  async deleteSession(sessionId: number): Promise<void> {
    return apiClient.delete(`/assistant/sessions/${sessionId}`)
  },

  /** 流式对话：逐 token 回调 */
  async chatStream(
    message: string,
    sessionId: number | undefined,
    onChunk: (chunk: string) => void,
  ): Promise<void> {
    const token = tokenStorage.get()
    const res = await fetch(`${API_BASE}/assistant/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ message, session_id: sessionId ?? null }),
    })

    if (!res.ok || !res.body) {
      throw new Error(`流式请求失败: ${res.status}`)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      // 按 SSE 事件分割（\n\n）
      const events = buffer.split('\n\n')
      buffer = events.pop() || ''

      for (const event of events) {
        const line = event.trim()
        if (line.startsWith('data: ')) {
          onChunk(line.slice(6))
        }
      }
    }
  },
}
