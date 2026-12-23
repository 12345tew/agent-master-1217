import { useState, useRef, useEffect, FormEvent } from 'react'
import { Send, Trash2, MessageSquare, Sparkles, AlertCircle } from 'lucide-react'
import { assistantService, type BackendChatMessage, type BackendSession } from '@/services/assistant'

export default function Chat() {
  const [sessions, setSessions] = useState<BackendSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null)
  const [messages, setMessages] = useState<BackendChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // 加载会话列表
  useEffect(() => {
    loadSessions()
  }, [])

  // 切换会话时加载消息
  useEffect(() => {
    if (currentSessionId) {
      loadMessages(currentSessionId)
    } else {
      setMessages([])
    }
  }, [currentSessionId])

  // 自动滚动到底部
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  async function loadSessions() {
    try {
      const list = await assistantService.listSessions()
      setSessions(list)
      if (list.length > 0 && currentSessionId === null) {
        setCurrentSessionId(list[0].id)
      }
    } catch {
      // 后端未启动时不阻断页面
    }
  }

  async function loadMessages(sessionId: number) {
    try {
      const msgs = await assistantService.getSessionMessages(sessionId)
      setMessages(msgs)
    } catch {
      setMessages([])
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    if (!input.trim() || loading) return

    const text = input.trim()
    setInput('')
    setLoading(true)
    setError(null)

    // 乐观更新：先把用户消息加上去
    const tempUserMsg: BackendChatMessage = {
      id: Date.now(),
      session_id: currentSessionId ?? 0,
      role: 'user',
      content: text,
      tool_calls: null,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])

    // 占位 assistant 消息（流式填充）
    const tempAssistantId = Date.now() + 1
    const tempAssistantMsg: BackendChatMessage = {
      id: tempAssistantId,
      session_id: currentSessionId ?? 0,
      role: 'assistant',
      content: '',
      tool_calls: null,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempAssistantMsg])

    try {
      // 优先尝试流式接口
      let streamed = false
      const streamService = assistantService as typeof assistantService & {
        chatStream?: (msg: string, sid: number | undefined, onChunk: (c: string) => void) => Promise<void>
      }

      if (streamService.chatStream) {
        try {
          await streamService.chatStream(text, currentSessionId ?? undefined, (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, content: m.content + chunk } : m,
              ),
            )
          })
          streamed = true
        } catch {
          // 流式失败，降级到普通接口
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId))
        }
      }

      if (!streamed) {
        const resp = await assistantService.chat(text, currentSessionId ?? undefined)
        setCurrentSessionId(resp.session_id)
        setMessages(resp.messages)
      }

      loadSessions()
    } catch {
      setError('助手暂时不可用，请检查后端服务是否启动')
      // 清理乐观更新的消息
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id && m.id !== tempAssistantId))
    } finally {
      setLoading(false)
    }
  }

  async function handleDeleteSession(sessionId: number) {
    try {
      await assistantService.deleteSession(sessionId)
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null)
        setMessages([])
      }
    } catch {
      // ignore
    }
  }

  function handleNewSession() {
    setCurrentSessionId(null)
    setMessages([])
  }

  return (
    <div className="flex h-full bg-gray-50">
      {/* 左侧会话列表 */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-3 border-b border-gray-200">
          <button
            onClick={handleNewSession}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            新对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 ? (
            <div className="text-sm text-gray-400 text-center py-8">暂无会话</div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                  currentSessionId === s.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                onClick={() => setCurrentSessionId(s.id)}
              >
                <MessageSquare className="h-4 w-4 flex-shrink-0" />
                <span className="flex-1 text-sm truncate">{s.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleDeleteSession(s.id)
                  }}
                  className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 右侧聊天区 */}
      <div className="flex-1 flex flex-col">
        {/* 消息列表 */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <Sparkles className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">智能助手</p>
              <p className="text-sm mt-2">试试问我：列出我的Agent、有哪些模型、知识库有哪些？</p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[70%] px-4 py-2 rounded-lg ${
                    m.role === 'user'
                      ? 'bg-blue-500 text-white'
                      : 'bg-white border border-gray-200 text-gray-900'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-gray-200 px-4 py-2 rounded-lg">
                <p className="text-sm text-gray-500">正在思考...</p>
              </div>
            </div>
          )}
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="mx-6 mb-2 flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}

        {/* 输入框 */}
        <form onSubmit={handleSend} className="p-4 border-t border-gray-200 bg-white">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="输入你的问题..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
