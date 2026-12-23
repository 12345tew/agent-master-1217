import { USE_MOCK } from './config'
import { mockAssistantService } from './mock/assistant'
import { apiAssistantService } from './api/assistant'

export const assistantService = USE_MOCK ? mockAssistantService : apiAssistantService

export type {
  BackendChatMessage,
  BackendChatResponse,
  BackendSession,
} from './api/assistant'
