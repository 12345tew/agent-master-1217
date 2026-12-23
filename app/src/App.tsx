import { BrowserRouter, Routes, Route } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import AuthGuard from './components/AuthGuard'
import PermissionRoute from './components/PermissionRoute'
import { PermissionProvider } from './contexts/PermissionContext'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import { AgentList, AgentCreate, AgentDetail, AgentTest, AgentVersions, AgentMonitor } from './pages/agent'
import { ModelList, ModelProviders, ModelCreate, ModelTest } from './pages/model'
import { PromptList, PromptCreate, PromptVersions } from './pages/prompt'
import { KnowledgeList, KnowledgeCreate, KnowledgeDetail, KnowledgeDocuments, KnowledgeSegments, KnowledgeTest } from './pages/knowledge'
import { ToolList, ToolCreate, ToolDetail } from './pages/tool'
import { ConversationList, ConversationDetail } from './pages/conversation'
import Chat from './pages/assistant/Chat'
import { AnalyticsUsage, AnalyticsCosts, AnalyticsEvaluation } from './pages/analytics'
import { SystemUsers, SystemRoles, SystemPermissions, SystemApiKeys, SystemAudit, SystemAlerts, SystemSettings } from './pages/system'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Login Route - Outside DashboardLayout */}
        <Route path="/login" element={<Login />} />
        
        {/* Main App Routes - Inside DashboardLayout, protected by AuthGuard */}
        <Route path="/" element={<AuthGuard><PermissionProvider><DashboardLayout /></PermissionProvider></AuthGuard>}>
          <Route index element={<Dashboard />} />

          {/* Assistant Route */}
          <Route path="assistant" element={<PermissionRoute permission="assistant:execute"><Chat /></PermissionRoute>} />

          {/* User Routes */}
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          
          {/* Agent Routes */}
          <Route path="agents" element={<PermissionRoute permission="agent:read"><AgentList /></PermissionRoute>} />
          <Route path="agents/create" element={<PermissionRoute permission="agent:read"><AgentCreate /></PermissionRoute>} />
          <Route path="agents/:id" element={<PermissionRoute permission="agent:read"><AgentDetail /></PermissionRoute>} />
          <Route path="agents/:id/edit" element={<PermissionRoute permission="agent:read"><AgentCreate /></PermissionRoute>} />
          <Route path="agents/:id/test" element={<PermissionRoute permission="agent:read"><AgentTest /></PermissionRoute>} />
          <Route path="agents/:id/versions" element={<PermissionRoute permission="agent:read"><AgentVersions /></PermissionRoute>} />
          <Route path="agents/:id/monitor" element={<PermissionRoute permission="agent:read"><AgentMonitor /></PermissionRoute>} />
          
          {/* Model Routes */}
          <Route path="models" element={<PermissionRoute permission="model:read"><ModelList /></PermissionRoute>} />
          <Route path="models/create" element={<PermissionRoute permission="model:read"><ModelCreate /></PermissionRoute>} />
          <Route path="models/:id/edit" element={<PermissionRoute permission="model:read"><ModelCreate /></PermissionRoute>} />
          <Route path="models/:id/test" element={<PermissionRoute permission="model:read"><ModelTest /></PermissionRoute>} />
          <Route path="models/providers" element={<PermissionRoute permission="model:read"><ModelProviders /></PermissionRoute>} />
          
          {/* Prompt Routes */}
          <Route path="prompts" element={<PermissionRoute permission="prompt:read"><PromptList /></PermissionRoute>} />
          <Route path="prompts/create" element={<PermissionRoute permission="prompt:read"><PromptCreate /></PermissionRoute>} />
          <Route path="prompts/:id/edit" element={<PermissionRoute permission="prompt:read"><PromptCreate /></PermissionRoute>} />
          <Route path="prompts/:id/versions" element={<PermissionRoute permission="prompt:read"><PromptVersions /></PermissionRoute>} />
          
          {/* Knowledge Routes */}
          <Route path="knowledge" element={<PermissionRoute permission="knowledge:read"><KnowledgeList /></PermissionRoute>} />
          <Route path="knowledge/create" element={<PermissionRoute permission="knowledge:read"><KnowledgeCreate /></PermissionRoute>} />
          <Route path="knowledge/:id" element={<PermissionRoute permission="knowledge:read"><KnowledgeDetail /></PermissionRoute>} />
          <Route path="knowledge/:id/documents" element={<PermissionRoute permission="knowledge:read"><KnowledgeDocuments /></PermissionRoute>} />
          <Route path="knowledge/:id/segments" element={<PermissionRoute permission="knowledge:read"><KnowledgeSegments /></PermissionRoute>} />
          <Route path="knowledge/:id/test" element={<PermissionRoute permission="knowledge:read"><KnowledgeTest /></PermissionRoute>} />
          
          {/* Tool Routes */}
          <Route path="tools" element={<PermissionRoute permission="tool:read"><ToolList /></PermissionRoute>} />
          <Route path="tools/create" element={<PermissionRoute permission="tool:read"><ToolCreate /></PermissionRoute>} />
          <Route path="tools/:id" element={<PermissionRoute permission="tool:read"><ToolDetail /></PermissionRoute>} />
          
          {/* Conversation Routes */}
          <Route path="conversations" element={<PermissionRoute permission="conversation:read"><ConversationList /></PermissionRoute>} />
          <Route path="conversations/:id" element={<PermissionRoute permission="conversation:read"><ConversationDetail /></PermissionRoute>} />
          
          {/* Analytics Routes */}
          <Route path="analytics" element={<PermissionRoute permission="analytics:read"><AnalyticsUsage /></PermissionRoute>} />
          <Route path="analytics/costs" element={<PermissionRoute permission="analytics:read"><AnalyticsCosts /></PermissionRoute>} />
          <Route path="analytics/evaluation" element={<PermissionRoute permission="analytics:read"><AnalyticsEvaluation /></PermissionRoute>} />
          
          {/* System Routes */}
          <Route path="system/users" element={<PermissionRoute permission="user:read"><SystemUsers /></PermissionRoute>} />
          <Route path="system/roles" element={<PermissionRoute permission="role:read"><SystemRoles /></PermissionRoute>} />
          <Route path="system/permissions" element={<PermissionRoute permission="permission:read"><SystemPermissions /></PermissionRoute>} />
          <Route path="system/api-keys" element={<PermissionRoute permission="system:apikey"><SystemApiKeys /></PermissionRoute>} />
          <Route path="system/audit" element={<PermissionRoute permission="system:audit"><SystemAudit /></PermissionRoute>} />
          <Route path="system/alerts" element={<PermissionRoute permission="system:alert"><SystemAlerts /></PermissionRoute>} />
          <Route path="system/settings" element={<PermissionRoute permission="system:settings"><SystemSettings /></PermissionRoute>} />
          <Route path="*" element={<div className="p-6 text-center text-muted-foreground">页面开发中...</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
