import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PermissionProvider } from '@/contexts/PermissionContext'
import { renderWithAccess, mockMyPermissions } from './test-utils'
import SystemUsers from '@/pages/system/Users'
import SystemRoles from '@/pages/system/Roles'
import SystemPermissions from '@/pages/system/Permissions'
import AgentList from '@/pages/agent/List'
import AgentDetail from '@/pages/agent/Detail'
import AgentVersions from '@/pages/agent/Versions'
import AgentCreate from '@/pages/agent/Create'
import ToolList from '@/pages/tool/List'
import ToolDetail from '@/pages/tool/Detail'
import ToolCreate from '@/pages/tool/Create'
import ModelList from '@/pages/model/List'
import ModelProviders from '@/pages/model/Providers'
import ModelCreate from '@/pages/model/Create'
import PromptList from '@/pages/prompt/List'
import PromptVersions from '@/pages/prompt/Versions'
import PromptCreate from '@/pages/prompt/Create'
import KnowledgeDetail from '@/pages/knowledge/Detail'
import KnowledgeDocuments from '@/pages/knowledge/Documents'
import KnowledgeSegments from '@/pages/knowledge/Segments'
import KnowledgeTest from '@/pages/knowledge/Test'
import KnowledgeCreate from '@/pages/knowledge/Create'
import { mockSystemService } from '@/services/mock/system'
import { agentService } from '@/services/agent'
import { toolService } from '@/services/tool'
import { modelService } from '@/services/model'
import { promptService } from '@/services/prompt'
import { knowledgeService } from '@/services/knowledge'

function renderAt(
  element: ReactElement,
  routePath: string,
  initialEntry: string,
  permissions: string[]
) {
  mockMyPermissions({ permissions })
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <PermissionProvider>
        <Routes>
          <Route path={routePath} element={element} />
        </Routes>
      </PermissionProvider>
    </MemoryRouter>
  )
}

const mockUser = {
  id: 'user-001',
  username: 'admin',
  email: 'admin@example.com',
  name: '管理员',
  avatar: '',
  role: 'admin',
  status: 'active',
  department: '',
  createdAt: '2024-01-01T00:00:00Z',
}

const mockRole = {
  id: 'role-001',
  name: 'admin',
  displayName: '系统管理员',
  description: '系统角色',
  permissions: ['*'],
  userCount: 1,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

const mockPerm = { id: 1, code: 'agent:read', name: 'Agent查看', description: null }

const mockAgent = {
  id: 1,
  name: '测试Agent',
  description: '用于测试',
  type: 'conversation',
  status: 'active',
  model_id: 1,
  config: {},
  success_rate: 95.5,
  call_count_7d: 12,
  version: 'v1.0',
  created_by: 'admin',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

const mockAgentVersions = [
  {
    id: 1,
    agent_id: 1,
    version: 'v2.0',
    config: {},
    changelog: '当前版本',
    is_current: true,
    published_by: 'admin',
    published_at: '2024-02-01T00:00:00Z',
  },
  {
    id: 2,
    agent_id: 1,
    version: 'v1.0',
    config: {},
    changelog: '历史版本',
    is_current: false,
    published_by: 'admin',
    published_at: '2024-01-01T00:00:00Z',
  },
]

const mockTool = {
  id: 1,
  name: '测试工具',
  description: '用于测试',
  type: 'builtin',
  status: 'enabled',
  config: {},
  function_definition: null,
  call_count_7d: 3,
  success_rate: 99,
  avg_latency: 100,
  created_by: 'admin',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

const mockModel = {
  id: 1,
  name: 'GPT-Test',
  model_id: 'gpt-test',
  provider_id: 1,
  provider_name: 'OpenAI',
  capabilities: ['streaming'],
  context_length: 8192,
  status: 'available',
  input_price: 0.001,
  output_price: 0.002,
  currency: 'USD',
  is_default: true,
  description: '测试模型',
}

const mockProvider = {
  id: 1,
  name: 'OpenAI',
  type: 'openai',
  status: 'connected',
  endpoint: 'https://api.openai.com/v1',
  description: '测试供应商',
  model_count: 2,
}

const mockPrompt = {
  id: 3,
  name: '草稿Prompt',
  description: '测试 Prompt',
  category: 'general',
  tags: ['测试'],
  content: '你好 {{name}}',
  variables: [],
  version: 'v1.0',
  status: 'draft',
  created_by: 'admin',
}

const mockPromptVersions = [
  {
    id: 1,
    prompt_id: 3,
    version: 'v2.0',
    content: '当前内容',
    changelog: '当前版本',
    is_current: true,
    published_by: 'admin',
    published_at: '2024-02-01T00:00:00Z',
  },
  {
    id: 2,
    prompt_id: 3,
    version: 'v1.0',
    content: '历史内容',
    changelog: '历史版本',
    is_current: false,
    published_by: 'admin',
    published_at: '2024-01-01T00:00:00Z',
  },
]

const mockKb = {
  id: 1,
  name: '测试知识库',
  description: '用于测试',
  status: 'ready',
  document_count: 1,
  segment_count: 1,
  embedding_model: 'text-embedding-ada-002',
  chunk_size: 500,
  chunk_overlap: 50,
  chunk_method: 'fixed',
  retrieval_strategy: 'hybrid',
  top_k: 5,
  similarity_threshold: 0.7,
  created_by: 'admin',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

const mockFailedDoc = {
  id: 3,
  knowledge_base_id: 1,
  file_name: '常见问题.txt',
  file_type: 'txt',
  file_size: '1KB',
  minio_path: null,
  status: 'failed',
  segment_count: 0,
  word_count: 0,
  error_message: '解析失败',
  uploaded_at: '2024-01-01T00:00:00Z',
}

const mockSegment = {
  id: 1,
  knowledge_base_id: 1,
  document_id: 3,
  content: '测试分段内容',
  word_count: 6,
  token_count: 8,
  position: 1,
  hit_count: 0,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('系统管理页面按钮级权限', () => {
  it('用户管理：有 user:create / user:delete 显示创建与删除，只读时不显示', async () => {
    vi.spyOn(mockSystemService, 'getUsers').mockResolvedValue({
      data: [mockUser],
      total: 1,
      page: 1,
      pageSize: 5,
    })

    const first = renderWithAccess(<SystemUsers />, {
      permissions: ['user:read', 'user:create', 'user:delete'],
    })
    expect(await screen.findByText('admin')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /添加用户/ })).toBeInTheDocument()
    expect(screen.getByTitle('删除')).toBeInTheDocument()
    first.unmount()

    renderWithAccess(<SystemUsers />, { permissions: ['user:read'] })
    expect(await screen.findByText('admin')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /添加用户/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除')).not.toBeInTheDocument()
  })

  it('角色管理：有 role:create / role:update / role:delete 时才显示对应按钮', async () => {
    vi.spyOn(mockSystemService, 'getRolesPaged').mockResolvedValue({
      data: [mockRole],
      total: 1,
      page: 1,
      pageSize: 5,
    })

    const first = renderWithAccess(<SystemRoles />, {
      permissions: ['role:read', 'role:create', 'role:update', 'role:delete'],
    })
    expect(await screen.findByText('系统管理员')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /创建角色/ })).toBeInTheDocument()
    expect(screen.getByTitle('编辑')).toBeInTheDocument()
    expect(screen.getByTitle('删除')).toBeInTheDocument()
    first.unmount()

    renderWithAccess(<SystemRoles />, { permissions: ['role:read'] })
    expect(await screen.findByText('系统管理员')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /创建角色/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('编辑')).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除')).not.toBeInTheDocument()
  })

  it('权限管理：有 permission:create / permission:update / permission:delete 时才显示对应按钮', async () => {
    vi.spyOn(mockSystemService, 'getPermissionsPaged').mockResolvedValue({
      data: [mockPerm],
      total: 1,
      page: 1,
      pageSize: 5,
    })

    const first = renderWithAccess(<SystemPermissions />, {
      permissions: ['permission:read', 'permission:create', 'permission:update', 'permission:delete'],
    })
    expect(await screen.findByText('Agent查看')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /创建权限/ })).toBeInTheDocument()
    expect(screen.getByTitle('编辑')).toBeInTheDocument()
    expect(screen.getByTitle('删除')).toBeInTheDocument()
    first.unmount()

    renderWithAccess(<SystemPermissions />, { permissions: ['permission:read'] })
    expect(await screen.findByText('Agent查看')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /创建权限/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('编辑')).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除')).not.toBeInTheDocument()
  })
})

describe('业务列表页按钮级权限', () => {
  it('Agent列表：创建 / 启停 / 编辑 / 删除按权限码显隐', async () => {
    vi.spyOn(agentService, 'getAgents').mockResolvedValue({
      items: [mockAgent],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderWithAccess(<AgentList />, {
      permissions: ['agent:read', 'agent:create', 'agent:update', 'agent:publish'],
    })
    const name = await screen.findByText('测试Agent')
    expect(screen.getByRole('button', { name: /新建Agent/ })).toBeInTheDocument()
    expect(within(name.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(2)
    first.unmount()

    const second = renderWithAccess(<AgentList />, {
      permissions: ['agent:read', 'agent:create', 'agent:update', 'agent:publish', 'agent:delete'],
    })
    const name2 = await screen.findByText('测试Agent')
    expect(within(name2.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(3)
    second.unmount()

    renderWithAccess(<AgentList />, { permissions: ['agent:read'] })
    const name3 = await screen.findByText('测试Agent')
    expect(screen.queryByRole('button', { name: /新建Agent/ })).not.toBeInTheDocument()
    expect(within(name3.closest('tr') as HTMLElement).queryAllByRole('button')).toHaveLength(0)
  })

  it('工具列表：注册 / 启停 / 编辑 / 删除按权限码显隐', async () => {
    vi.spyOn(toolService, 'getTools').mockResolvedValue({
      items: [mockTool],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderWithAccess(<ToolList />, {
      permissions: ['tool:read', 'tool:create', 'tool:update', 'tool:execute'],
    })
    const name = await screen.findByText('测试工具')
    expect(screen.getByRole('button', { name: /创建工具/ })).toBeInTheDocument()
    expect(within(name.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(2)
    first.unmount()

    const second = renderWithAccess(<ToolList />, {
      permissions: ['tool:read', 'tool:create', 'tool:update', 'tool:execute', 'tool:delete'],
    })
    const name2 = await screen.findByText('测试工具')
    expect(within(name2.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(3)
    second.unmount()

    renderWithAccess(<ToolList />, { permissions: ['tool:read'] })
    const name3 = await screen.findByText('测试工具')
    expect(screen.queryByRole('button', { name: /创建工具/ })).not.toBeInTheDocument()
    expect(within(name3.closest('tr') as HTMLElement).queryAllByRole('button')).toHaveLength(0)
  })

  it('模型列表：添加 / 编辑 / 删除按权限码显隐，测试入口随 model:read 可见', async () => {
    vi.spyOn(modelService, 'getModels').mockResolvedValue({
      items: [mockModel],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderWithAccess(<ModelList />, {
      permissions: ['model:read', 'model:create', 'model:update', 'model:delete'],
    })
    const name = await screen.findByText('GPT-Test')
    expect(screen.getByRole('button', { name: /添加模型/ })).toBeInTheDocument()
    expect(within(name.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(3)
    first.unmount()

    renderWithAccess(<ModelList />, { permissions: ['model:read'] })
    const name2 = await screen.findByText('GPT-Test')
    expect(screen.queryByRole('button', { name: /添加模型/ })).not.toBeInTheDocument()
    expect(within(name2.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(1)
  })

  it('供应商管理：新增 / 测试 / 编辑 / 删除按权限码显隐', async () => {
    vi.spyOn(modelService, 'getProviders').mockResolvedValue({
      items: [mockProvider],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderWithAccess(<ModelProviders />, {
      permissions: ['provider:read', 'provider:create', 'provider:update', 'provider:delete', 'provider:test'],
    })
    const name = await screen.findByText('OpenAI')
    expect(screen.getByRole('button', { name: /添加供应商/ })).toBeInTheDocument()
    expect(within(name.closest('tr') as HTMLElement).getAllByRole('button')).toHaveLength(3)
    first.unmount()

    renderWithAccess(<ModelProviders />, { permissions: ['provider:read'] })
    const name2 = await screen.findByText('OpenAI')
    expect(screen.queryByRole('button', { name: /添加供应商/ })).not.toBeInTheDocument()
    expect(within(name2.closest('tr') as HTMLElement).queryAllByRole('button')).toHaveLength(0)
  })

  it('Prompt列表：发布 / 编辑 / 删除按权限码显隐，版本入口只读可见', async () => {
    vi.spyOn(promptService, 'getPrompts').mockResolvedValue({
      items: [mockPrompt],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderWithAccess(<PromptList />, {
      permissions: ['prompt:read', 'prompt:update', 'prompt:publish', 'prompt:delete'],
    })
    expect(await screen.findByText('草稿Prompt')).toBeInTheDocument()
    expect(screen.getByTitle('发布')).toBeInTheDocument()
    expect(screen.getByTitle('编辑')).toBeInTheDocument()
    expect(screen.getByTitle('删除')).toBeInTheDocument()
    first.unmount()

    renderWithAccess(<PromptList />, { permissions: ['prompt:read'] })
    expect(await screen.findByText('草稿Prompt')).toBeInTheDocument()
    expect(screen.queryByTitle('发布')).not.toBeInTheDocument()
    expect(screen.queryByTitle('编辑')).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '版本' })).toBeInTheDocument()
  })
})

describe('详情页 / 版本页按钮级权限', () => {
  it('Agent详情：编辑（agent:update）与启停（agent:publish）按权限显隐', async () => {
    vi.spyOn(agentService, 'getAgent').mockResolvedValue(mockAgent)
    vi.spyOn(agentService, 'getAgentVersions').mockResolvedValue(mockAgentVersions)

    const first = renderAt(<AgentDetail />, '/agents/:id', '/agents/1', [
      'agent:read',
      'agent:update',
      'agent:publish',
    ])
    expect(await screen.findByText('测试Agent')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /编辑/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /停止/ })).toBeInTheDocument()
    first.unmount()

    renderAt(<AgentDetail />, '/agents/:id', '/agents/1', ['agent:read'])
    expect(await screen.findByText('测试Agent')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /编辑/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /停止|启动/ })).not.toBeInTheDocument()
  })

  it('Agent版本：回滚按钮（agent:publish）按权限显隐', async () => {
    vi.spyOn(agentService, 'getAgentVersions').mockResolvedValue(mockAgentVersions)

    const first = renderAt(<AgentVersions />, '/agents/:id/versions', '/agents/1/versions', [
      'agent:read',
      'agent:publish',
    ])
    expect(await screen.findByText('v1.0')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /回滚/ })).toBeInTheDocument()
    first.unmount()

    renderAt(<AgentVersions />, '/agents/:id/versions', '/agents/1/versions', ['agent:read'])
    expect(await screen.findByText('v1.0')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /回滚/ })).not.toBeInTheDocument()
  })

  it('Prompt版本：回滚按钮（prompt:publish）按权限显隐', async () => {
    vi.spyOn(promptService, 'getPromptVersions').mockResolvedValue(mockPromptVersions)

    const first = renderAt(<PromptVersions />, '/prompts/:id/versions', '/prompts/3/versions', [
      'prompt:read',
      'prompt:publish',
    ])
    expect(await screen.findByText('v1.0')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /回滚/ })).toBeInTheDocument()
    first.unmount()

    renderAt(<PromptVersions />, '/prompts/:id/versions', '/prompts/3/versions', ['prompt:read'])
    expect(await screen.findByText('v1.0')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /回滚/ })).not.toBeInTheDocument()
  })

  it('工具详情：编辑（tool:update）与执行测试（tool:execute）按权限显隐', async () => {
    vi.spyOn(toolService, 'getTool').mockResolvedValue(mockTool)

    const first = renderAt(<ToolDetail />, '/tools/:id', '/tools/1', [
      'tool:read',
      'tool:update',
      'tool:execute',
    ])
    expect(await screen.findByText('测试工具')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '编辑' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: '测试' }))
    expect(screen.getByRole('button', { name: /执行测试/ })).toBeInTheDocument()
    first.unmount()

    renderAt(<ToolDetail />, '/tools/:id', '/tools/1', ['tool:read'])
    expect(await screen.findByText('测试工具')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '编辑' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: '测试' }))
    expect(screen.queryByRole('button', { name: /执行测试/ })).not.toBeInTheDocument()
  })
})

describe('知识库页面按钮级权限', () => {
  it('知识库详情：检索测试 / 上传 / 重试 / 删除 / 保存配置按权限码显隐', async () => {
    vi.spyOn(knowledgeService, 'getKnowledgeBase').mockResolvedValue(mockKb)
    vi.spyOn(knowledgeService, 'getDocuments').mockResolvedValue({
      items: [mockFailedDoc],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderAt(<KnowledgeDetail />, '/knowledge/:id', '/knowledge/1', [
      'knowledge:read',
      'knowledge:test',
      'knowledge:upload',
      'knowledge:delete',
      'knowledge:update',
    ])
    expect(await screen.findByText('测试知识库')).toBeInTheDocument()
    expect(await screen.findByText('常见问题.txt')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /检索测试/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /上传文档/ })).toBeInTheDocument()
    expect(screen.getByTitle('重试')).toBeInTheDocument()
    expect(screen.getByTitle('删除')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: '配置' }))
    expect(screen.getByRole('button', { name: /保存配置/ })).toBeInTheDocument()
    first.unmount()

    renderAt(<KnowledgeDetail />, '/knowledge/:id', '/knowledge/1', ['knowledge:read'])
    expect(await screen.findByText('测试知识库')).toBeInTheDocument()
    expect(await screen.findByText('常见问题.txt')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /检索测试/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /上传文档/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('重试')).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除')).not.toBeInTheDocument()
    expect(screen.getByTitle('查看分段')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: '配置' }))
    expect(screen.queryByRole('button', { name: /保存配置/ })).not.toBeInTheDocument()
  })

  it('知识库文档页：上传 / 重试 / 删除按权限码显隐', async () => {
    vi.spyOn(knowledgeService, 'getKnowledgeBase').mockResolvedValue(mockKb)
    vi.spyOn(knowledgeService, 'getDocuments').mockResolvedValue({
      items: [mockFailedDoc],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderAt(<KnowledgeDocuments />, '/knowledge/:id/documents', '/knowledge/1/documents', [
      'knowledge:read',
      'knowledge:upload',
      'knowledge:delete',
    ])
    expect(await screen.findByText('常见问题.txt')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /上传文档/ })).toBeInTheDocument()
    expect(screen.getByTitle('重试')).toBeInTheDocument()
    expect(screen.getByTitle('删除')).toBeInTheDocument()
    first.unmount()

    renderAt(<KnowledgeDocuments />, '/knowledge/:id/documents', '/knowledge/1/documents', ['knowledge:read'])
    expect(await screen.findByText('常见问题.txt')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /上传文档/ })).not.toBeInTheDocument()
    expect(screen.queryByTitle('重试')).not.toBeInTheDocument()
    expect(screen.queryByTitle('删除')).not.toBeInTheDocument()
  })

  it('知识库分段页：编辑按钮（knowledge:update）按权限显隐', async () => {
    vi.spyOn(knowledgeService, 'getDocuments').mockResolvedValue({
      items: [mockFailedDoc],
      total: 1,
      page: 1,
      page_size: 100,
    })
    vi.spyOn(knowledgeService, 'getSegments').mockResolvedValue({
      items: [mockSegment],
      total: 1,
      page: 1,
      page_size: 5,
    })

    const first = renderAt(<KnowledgeSegments />, '/knowledge/:id/segments', '/knowledge/1/segments', [
      'knowledge:read',
      'knowledge:update',
    ])
    expect(await screen.findByText('测试分段内容')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '编辑' })).toBeInTheDocument()
    first.unmount()

    renderAt(<KnowledgeSegments />, '/knowledge/:id/segments', '/knowledge/1/segments', ['knowledge:read'])
    expect(await screen.findByText('测试分段内容')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '编辑' })).not.toBeInTheDocument()
  })

  it('知识库检索测试页：开始检索按钮（knowledge:test）按权限显隐', async () => {
    vi.spyOn(knowledgeService, 'getKnowledgeBase').mockResolvedValue(mockKb)

    const first = renderAt(<KnowledgeTest />, '/knowledge/:id/test', '/knowledge/1/test', [
      'knowledge:read',
      'knowledge:test',
    ])
    expect(await screen.findByText('测试知识库')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /开始检索/ })).toBeInTheDocument()
    first.unmount()

    renderAt(<KnowledgeTest />, '/knowledge/:id/test', '/knowledge/1/test', ['knowledge:read'])
    expect(await screen.findByText('测试知识库')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /开始检索/ })).not.toBeInTheDocument()
  })
})

describe('创建 / 编辑表单页提交按钮权限', () => {
  it('Agent 创建/编辑页：按 id 区分 agent:create 与 agent:update', async () => {
    const first = renderAt(<AgentCreate />, '/agents/create', '/agents/create', ['agent:read'])
    await screen.findByRole('heading', { name: '创建 Agent' })
    expect(screen.queryByRole('button', { name: /创建 Agent/ })).not.toBeInTheDocument()
    first.unmount()

    const second = renderAt(<AgentCreate />, '/agents/create', '/agents/create', [
      'agent:read',
      'agent:create',
    ])
    expect(await screen.findByRole('button', { name: /创建 Agent/ })).toBeInTheDocument()
    second.unmount()

    vi.spyOn(agentService, 'getAgent').mockResolvedValue(mockAgent)
    const third = renderAt(<AgentCreate />, '/agents/:id/edit', '/agents/1/edit', [
      'agent:read',
      'agent:update',
    ])
    expect(await screen.findByRole('button', { name: '保存修改' })).toBeInTheDocument()
    third.unmount()

    renderAt(<AgentCreate />, '/agents/:id/edit', '/agents/1/edit', [
      'agent:read',
      'agent:create',
    ])
    await screen.findByDisplayValue('测试Agent')
    expect(screen.queryByRole('button', { name: '保存修改' })).not.toBeInTheDocument()
  })

  it('模型 创建/编辑页：按 id 区分 model:create 与 model:update', async () => {
    vi.spyOn(modelService, 'getProviders').mockResolvedValue({
      items: [mockProvider],
      total: 1,
      page: 1,
      page_size: 100,
    })

    const first = renderAt(<ModelCreate />, '/models/create', '/models/create', ['model:read'])
    await screen.findByRole('heading', { name: '添加模型' })
    expect(screen.queryByRole('button', { name: '添加模型' })).not.toBeInTheDocument()
    first.unmount()

    const second = renderAt(<ModelCreate />, '/models/create', '/models/create', [
      'model:read',
      'model:create',
    ])
    expect(await screen.findByRole('button', { name: '添加模型' })).toBeInTheDocument()
    second.unmount()

    vi.spyOn(modelService, 'getModel').mockResolvedValue(mockModel)
    const third = renderAt(<ModelCreate />, '/models/:id/edit', '/models/1/edit', [
      'model:read',
      'model:update',
    ])
    expect(await screen.findByRole('button', { name: '保存修改' })).toBeInTheDocument()
    third.unmount()

    renderAt(<ModelCreate />, '/models/:id/edit', '/models/1/edit', [
      'model:read',
      'model:create',
    ])
    await screen.findByDisplayValue('GPT-Test')
    expect(screen.queryByRole('button', { name: '保存修改' })).not.toBeInTheDocument()
  })

  it('Prompt 创建页：保存草稿需 prompt:create，发布需同时具备 prompt:publish', async () => {
    const first = renderAt(<PromptCreate />, '/prompts/create', '/prompts/create', ['prompt:read'])
    await screen.findByRole('heading', { name: '创建 Prompt' })
    expect(screen.queryByRole('button', { name: '保存草稿' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '发布' })).not.toBeInTheDocument()
    first.unmount()

    const second = renderAt(<PromptCreate />, '/prompts/create', '/prompts/create', [
      'prompt:read',
      'prompt:create',
    ])
    expect(await screen.findByRole('button', { name: '保存草稿' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '发布' })).not.toBeInTheDocument()
    second.unmount()

    renderAt(<PromptCreate />, '/prompts/create', '/prompts/create', [
      'prompt:read',
      'prompt:create',
      'prompt:publish',
    ])
    expect(await screen.findByRole('button', { name: '保存草稿' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发布' })).toBeInTheDocument()
  })

  it('Prompt 编辑页：保存草稿与发布需 prompt:update + prompt:publish', async () => {
    vi.spyOn(promptService, 'getPrompt').mockResolvedValue(mockPrompt)

    const first = renderAt(<PromptCreate />, '/prompts/:id/edit', '/prompts/3/edit', [
      'prompt:read',
      'prompt:update',
    ])
    expect(await screen.findByRole('button', { name: '保存草稿' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '发布' })).not.toBeInTheDocument()
    first.unmount()

    const second = renderAt(<PromptCreate />, '/prompts/:id/edit', '/prompts/3/edit', [
      'prompt:read',
      'prompt:update',
      'prompt:publish',
    ])
    expect(await screen.findByRole('button', { name: '保存草稿' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发布' })).toBeInTheDocument()
    second.unmount()

    renderAt(<PromptCreate />, '/prompts/:id/edit', '/prompts/3/edit', [
      'prompt:read',
      'prompt:create',
      'prompt:publish',
    ])
    await screen.findByDisplayValue('草稿Prompt')
    expect(screen.queryByRole('button', { name: '保存草稿' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '发布' })).not.toBeInTheDocument()
  })

  it('知识库创建页：创建按钮（knowledge:create）按权限显隐', async () => {
    const first = renderAt(<KnowledgeCreate />, '/knowledge/create', '/knowledge/create', ['knowledge:read'])
    await screen.findByRole('heading', { name: '创建知识库' })
    expect(screen.queryByRole('button', { name: '创建' })).not.toBeInTheDocument()
    first.unmount()

    renderAt(<KnowledgeCreate />, '/knowledge/create', '/knowledge/create', [
      'knowledge:read',
      'knowledge:create',
    ])
    expect(await screen.findByRole('button', { name: '创建' })).toBeInTheDocument()
  })

  it('工具创建页：创建工具按钮（tool:create）按权限显隐', async () => {
    const first = renderAt(<ToolCreate />, '/tools/create', '/tools/create', ['tool:read'])
    await screen.findByRole('heading', { name: '注册工具' })
    expect(screen.queryByRole('button', { name: '创建工具' })).not.toBeInTheDocument()
    first.unmount()

    renderAt(<ToolCreate />, '/tools/create', '/tools/create', ['tool:read', 'tool:create'])
    expect(await screen.findByRole('button', { name: '创建工具' })).toBeInTheDocument()
  })
})
