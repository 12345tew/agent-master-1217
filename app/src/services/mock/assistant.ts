import type { ChatRequest, ChatResponse, ModelOption } from '../api/assistant'

export const mockAssistantService = {
  async chat(req: ChatRequest): Promise<ChatResponse> {
    await new Promise(r => setTimeout(r, 300))
    return {
      reply: `这是 Mock 回复（使用模型 ${req.model ?? 'default'}）。你刚才说的是：「${req.message}」`,
    }
  },

  async listModels(): Promise<ModelOption[]> {
    return [
      { id: 'deepseek-chat', name: 'DeepSeek Chat' },
      { id: 'glm-4-flash', name: '智谱 GLM-4 Flash' },
      { id: 'qwen-turbo', name: '通义千问 Turbo' },
    ]
  },
}
