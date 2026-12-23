import { apiClient } from './client'

export interface ChatResponse {
  reply: string
}

export interface ChatRequest {
  message: string
  model?: string
}

export interface ModelOption {
  id: string
  name: string
}

export const apiAssistantService = {
  async chat(req: ChatRequest): Promise<ChatResponse> {
    return apiClient.post('/assistant/chat', req)
  },

  async listModels(): Promise<ModelOption[]> {
    return apiClient.get('/assistant/models')
  },
}
