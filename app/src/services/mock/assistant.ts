import type { BackendChatMessage, BackendChatResponse, BackendSession } from '../api/assistant'

const mockMessages: BackendChatMessage[] = [
  {
    id: 1,
    session_id: 1,
    role: 'assistant',
    content: '你好！我是智能助手，可以帮你查询平台数据。试试问我：列出我的Agent、有哪些模型、知识库有哪些？',
    tool_calls: null,
    created_at: new Date().toISOString(),
  },
]

export const mockAssistantService = {
  async chat(message: string, sessionId?: number): Promise<BackendChatResponse> {
    const userMsg: BackendChatMessage = {
      id: Date.now(),
      session_id: sessionId ?? 1,
      role: 'user',
      content: message,
      tool_calls: null,
      created_at: new Date().toISOString(),
    }
    const assistantMsg: BackendChatMessage = {
      id: Date.now() + 1,
      session_id: sessionId ?? 1,
      role: 'assistant',
      content: `这是 Mock 回复。你刚才说的是：「${message}」`,
      tool_calls: { intent: 'mock' },
      created_at: new Date().toISOString(),
    }
    return {
      session_id: sessionId ?? 1,
      reply: assistantMsg.content,
      tool_calls: [{ intent: 'mock' }],
      messages: [...mockMessages, userMsg, assistantMsg],
    }
  },

  async listSessions(): Promise<BackendSession[]> {
    return [
      {
        id: 1,
        title: 'Mock 会话',
        status: 'active',
        created_at: new Date().toISOString(),
        message_count: 3,
      },
    ]
  },

  async getSessionMessages(_sessionId: number): Promise<BackendChatMessage[]> {
    return mockMessages
  },

  async deleteSession(_sessionId: number): Promise<void> {
    await new Promise(r => setTimeout(r, 200))
  },

  async chatStream(
    message: string,
    _sessionId: number | undefined,
    onChunk: (chunk: string) => void,
  ): Promise<void> {
    // Mock 模式：模拟逐字输出
    const reply = `这是 Mock 回复。你刚才说的是：「${message}」`
    for (const ch of reply) {
      await new Promise(r => setTimeout(r, 30))
      onChunk(ch)
    }
  },
}
