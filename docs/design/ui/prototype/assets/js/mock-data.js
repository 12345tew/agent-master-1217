/* ==========================================================================
   辰光 Agent · 原型模拟数据
   数据形状对齐 docs/design/plans/*-plan.md 与 app/src/services/types/*.ts
   ========================================================================== */
window.CG = window.CG || {};

CG.data = {

  /* --- 工作台 ---------------------------------------------------------- */
  dashboard: {
    throughput: [318, 402, 366, 512, 588, 470, 396, 344, 528, 664, 742, 610,
                 486, 430, 556, 690, 812, 706, 574, 498, 612, 748, 826, 704],
    kpi: [
      { label: '今日调用量', value: '12,487', unit: '次', delta: '+12.5%', dir: 'up',
        note: '较昨日', accent: 'var(--azure)',
        spark: [4, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13, 16] },
      { label: 'Token 消耗', value: '2.35', unit: 'M', delta: '+8.3%', dir: 'up',
        note: '较昨日', accent: 'var(--cyan)',
        spark: [8, 7, 9, 8, 11, 10, 12, 11, 13, 12, 14, 15] },
      { label: '费用估算', value: '¥1,234', unit: '', delta: '+5.2%', dir: 'up',
        note: '较昨日', accent: 'var(--violet)',
        spark: [5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 11, 11] },
      { label: '活跃 Agent', value: '5', unit: '/8', delta: '持平', dir: 'flat',
        note: '较昨日', accent: 'var(--teal)',
        spark: [7, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8] }
    ],
    rank: [
      { name: '智能客服Agent',    calls: 12847, rate: 98.5 },
      { name: '代码审查Agent',    calls: 8234,  rate: 97.1 },
      { name: '数据分析Agent',    calls: 5632,  rate: 95.2 },
      { name: '翻译助手Agent',    calls: 4521,  rate: 99.1 },
      { name: '内容生成Agent',    calls: 3876,  rate: 92.8 }
    ],
    alerts: [
      { level: 'danger',  title: '翻译助手Agent 调用失败率超过阈值', source: '翻译助手Agent · 15 分钟前', code: 'AGENT_ERR_RATE' },
      { level: 'warning', title: '模型 gpt-4o 触发供应商限流',       source: 'OpenAI · 42 分钟前',      code: 'PROVIDER_RATE_LIMIT' },
      { level: 'warning', title: '知识库「产品手册」文档解析重试 3 次', source: '产品手册 · 2 小时前',   code: 'DOC_RETRY' },
      { level: 'info',    title: '角色「运营人员」权限已变更',        source: 'admin · 3 小时前',        code: 'ROLE_PERM_UPDATED' }
    ],
    usage: [
      { name: '模型调用配额', used: 62, total: '1.24M / 2.00M Token', tone: 'is-cyan' },
      { name: '知识库存储',   used: 41, total: '4.1 GB / 10 GB',       tone: 'is-teal' },
      { name: '工具调用',     used: 28, total: '28.4K / 100K 次',      tone: 'is-violet' },
      { name: '月度预算',     used: 34, total: '¥17,180 / ¥50,000',    tone: 'is-amber' }
    ],
    modelShare: [
      { name: 'gpt-4o',            value: 46, tone: 'is-cyan' },
      { name: 'claude-sonnet-5',   value: 27, tone: 'is-teal' },
      { name: 'qwen-max',          value: 16, tone: 'is-violet' },
      { name: 'embedding-3-small', value: 11, tone: 'is-slate' }
    ]
  },

  /* --- Agent ------------------------------------------------------------ */
  agents: [
    { id: 1, name: '智能客服Agent', desc: '面向官网访客的售前咨询与工单分流，接入产品知识库检索。', type: 'conversation', status: 'active', successRate: 98.5, calls7d: 12847, version: 'v1.3', model: 'gpt-4o', createdBy: 'admin', createdAt: '2026-11-02 09:24', updatedAt: '2026-12-16 18:02' },
    { id: 2, name: '代码审查Agent', desc: '对提交的 PR 做静态审查，输出风险点与修改建议。', type: 'tool', status: 'active', successRate: 97.1, calls7d: 8234, version: 'v1.2', model: 'claude-sonnet-5', createdBy: 'operator1', createdAt: '2026-10-18 14:10', updatedAt: '2026-12-15 11:47' },
    { id: 3, name: '数据分析Agent', desc: '按自然语言生成 SQL 并输出图表结论，连接数仓只读账号。', type: 'analysis', status: 'inactive', successRate: 95.2, calls7d: 5632, version: 'v1.1', model: 'qwen-max', createdBy: 'operator1', createdAt: '2026-09-27 10:35', updatedAt: '2026-12-11 16:20' },
    { id: 4, name: '翻译助手Agent', desc: '中英日技术文档互译，保留 Markdown 结构与术语表。', type: 'creative', status: 'error', successRate: 99.1, calls7d: 4521, version: 'v1.0', model: 'gpt-4o-mini', createdBy: 'admin', createdAt: '2026-09-12 08:52', updatedAt: '2026-12-17 07:05' },
    { id: 5, name: '内容生成Agent', desc: '营销文案批量生成，支持品牌语气与合规词表约束。', type: 'creative', status: 'active', successRate: 92.8, calls7d: 3876, version: 'v0.9', model: 'gpt-4o', createdBy: 'operator1', createdAt: '2026-08-30 19:11', updatedAt: '2026-12-09 13:38' },
    { id: 6, name: '工单处理Agent', desc: '工单自动分类、摘要与派发，带人工兜底策略。', type: 'workflow', status: 'draft', successRate: 0, calls7d: 0, version: 'v0.3', model: '—', createdBy: 'admin', createdAt: '2026-12-14 15:02', updatedAt: '2026-12-17 09:41' },
    { id: 7, name: '合同摘要Agent', desc: '抽取合同关键条款、金额与时间节点，输出结构化结果。', type: 'analysis', status: 'active', successRate: 96.4, calls7d: 2103, version: 'v1.1', model: 'claude-sonnet-5', createdBy: 'operator1', createdAt: '2026-10-05 11:26', updatedAt: '2026-12-12 10:14' },
    { id: 8, name: '日程协调Agent', desc: '解析会议邀约并跨时区给出候选时间。', type: 'tool', status: 'active', successRate: 94.0, calls7d: 1689, version: 'v1.0', model: 'qwen-max', createdBy: 'admin', createdAt: '2026-11-19 17:44', updatedAt: '2026-12-08 09:03' }
  ],
  agentTypes: {
    conversation: '对话型', tool: '工具型', analysis: '分析型', creative: '创作型', workflow: '工作流'
  },
  agentStatus: {
    active:   ['运行中', 'badge-success'],
    inactive: ['已停止', 'badge-neutral'],
    error:    ['异常',   'badge-danger'],
    draft:    ['草稿',   'badge-warning']
  },
  agentConfig: {
    '开场白': '您好，我是辰光智能客服，可以帮您查询产品能力、价格方案与接入方式。',
    '对话轮数限制': '20',
    '超时时间(秒)': '30',
    '系统提示词': '你是辰光平台的产品顾问。回答须基于检索到的资料，无法确认时明确说明并转人工。',
    'Temperature': '0.7',
    'Max Tokens': '4096',
    'Top P': '1.0',
    '启用知识库检索': '是',
    '检索策略': '混合检索 (hybrid)',
    'Top K': '5',
    '相似度阈值': '0.7',
    '启用工具调用': '是'
  },
  agentVersions: [
    { version: 'v1.3', publishedAt: '2026-12-16 18:02', by: 'admin', current: true,  changelog: '检索策略由向量改为混合，Top K 上调至 5；补充退款政策知识库。' },
    { version: 'v1.2', publishedAt: '2026-11-28 10:15', by: 'operator1', current: false, changelog: '新增「工单转人工」工具调用；对话轮数限制从 15 调至 20。' },
    { version: 'v1.1', publishedAt: '2026-11-11 16:40', by: 'admin', current: false, changelog: '系统提示词加入合规约束，禁止承诺未上线能力。' },
    { version: 'v1.0', publishedAt: '2026-11-02 09:24', by: 'admin', current: false, changelog: '首个正式版本，接入 gpt-4o 与产品知识库。' }
  ],
  agentTestChain: [
    { title: '收到用户消息', note: '对话轮次 3 / 20，会话超时剩余 28s' },
    { title: '检索知识库', note: '产品手册：命中 3 条分段，最高相似度 0.86' },
    { title: '拼接 Prompt', note: '系统提示词 412 Token + 检索上下文 1,204 Token' },
    { title: '调用模型', note: 'gpt-4o · 输入 1,616 / 输出 89 Token · 延迟 1.2s' },
    { title: '返回结果', note: '命中工具调用 0 次，安全策略校验通过' }
  ],
  agentTestChat: [
    { role: 'user', text: '我们团队 20 人，想了解企业版的席位和价格是怎么算的？', time: '10:24:05', tokens: null },
    { role: 'ai', text: '企业版按「活跃席位 + 调用量」两部分计费：\n\n1. 活跃席位：20 席位档位为 ¥680/席/月，年度签约 9 折。\n2. 调用量：超出套餐部分按 ¥0.012/千 Token 计费，Token 用量可在「费用分析」中按 Agent 拆分查看。\n\n另外你们当前 20 人规模可以直接用标准版，如果后续需要单点登录和审计导出，再升级企业版即可。需要我帮你拉一份对比表吗？', time: '10:24:07', tokens: '输入 1,616 / 输出 89' }
  ],
  agentRetrieval: [
    { doc: '产品手册_v3.pdf', position: 12, score: 0.86, snippet: '企业版按活跃席位计费，20 席位档位含 9 折优惠，年度签约可叠加 5% 折扣……' },
    { doc: '定价说明_2026Q4.docx', position: 4, score: 0.81, snippet: '超出套餐的调用量按 ¥0.012/千 Token 结算，账单按自然月出账，支持按 Agent 维度拆分……' },
    { doc: '版本能力矩阵.md', position: 27, score: 0.74, snippet: '标准版不含单点登录与审计导出；企业版包含全部能力，并提供专属模型配额……' }
  ],
  agentToolsCalled: [],
  agentRawResponse: {
    id: 'chatcmpl-9f2Kd8aLmQ',
    object: 'chat.completion',
    model: 'gpt-4o',
    created: 1766023447,
    usage: { prompt_tokens: 1616, completion_tokens: 89, total_tokens: 1705 },
    finish_reason: 'stop',
    cached: false
  },
  agentMonitor: {
    kpi: [
      { label: '今日调用量', value: '1,247', unit: '次', delta: '+6.4%', dir: 'up',   accent: 'var(--azure)',  spark: [7,8,9,8,11,10,12,13,12,14,15,16] },
      { label: '成功率',     value: '98.5', unit: '%',  delta: '+0.3%', dir: 'up',   accent: 'var(--teal)',   spark: [12,12,13,13,13,14,14,14,15,15,15,16] },
      { label: '平均延迟',   value: '1.20', unit: 's',  delta: '-0.14s', dir: 'up',  accent: 'var(--cyan)',   spark: [16,15,16,14,15,13,14,12,13,12,11,11] },
      { label: 'Token 消耗', value: '234',  unit: 'K',  delta: '+4.1%', dir: 'up',   accent: 'var(--violet)', spark: [8,9,9,10,11,10,12,12,13,13,14,15] }
    ],
    latencyBuckets: [
      { label: '<0.5s', v: 18 }, { label: '0.5-1s', v: 34 }, { label: '1-2s', v: 46 },
      { label: '2-3s', v: 22 }, { label: '3-5s', v: 11 }, { label: '>5s', v: 4 }
    ],
    errorMix: [
      { name: '模型超时', value: 42, tone: 'is-rust' },
      { name: '知识库检索为空', value: 26, tone: 'is-amber' },
      { name: '工具调用失败', value: 19, tone: 'is-violet' },
      { name: '安全策略拦截', value: 13, tone: 'is-slate' }
    ],
    recent: [
      { time: '10:24:07', duration: '1.21s', tokens: '1,705', status: 'ok' },
      { time: '10:21:53', duration: '0.94s', tokens: '1,332', status: 'ok' },
      { time: '10:19:38', duration: '3.42s', tokens: '—',     status: 'err' },
      { time: '10:17:02', duration: '1.08s', tokens: '1,480', status: 'ok' },
      { time: '10:14:41', duration: '1.33s', tokens: '1,612', status: 'ok' }
    ]
  },

  /* --- 模型 / 供应商 ---------------------------------------------------- */
  models: [
    { id: 1, name: 'GPT-4o', modelId: 'gpt-4o', provider: 'OpenAI', capabilities: ['chat', 'vision', 'function_calling'], contextLength: 128000, inputPrice: 0.005, outputPrice: 0.015, currency: 'K tokens', status: 'available', isDefault: true, desc: '主力对话模型，兼顾质量与延迟。' },
    { id: 2, name: 'GPT-4o mini', modelId: 'gpt-4o-mini', provider: 'OpenAI', capabilities: ['chat', 'function_calling'], contextLength: 128000, inputPrice: 0.00015, outputPrice: 0.0006, currency: 'K tokens', status: 'available', isDefault: false, desc: '低成本高频场景，如分类与摘要。' },
    { id: 3, name: 'Claude Sonnet 5', modelId: 'claude-sonnet-5', provider: 'Anthropic', capabilities: ['chat', 'vision', 'function_calling'], contextLength: 200000, inputPrice: 0.003, outputPrice: 0.015, currency: 'K tokens', status: 'available', isDefault: false, desc: '长上下文与代码任务表现稳定。' },
    { id: 4, name: '通义千问 Max', modelId: 'qwen-max', provider: '阿里云百炼', capabilities: ['chat', 'function_calling'], contextLength: 32768, inputPrice: 0.0024, outputPrice: 0.0096, currency: 'K tokens', status: 'available', isDefault: false, desc: '国内合规部署，中文语料友好。' },
    { id: 5, name: 'Text Embedding 3 Small', modelId: 'text-embedding-3-small', provider: 'OpenAI', capabilities: ['embedding'], contextLength: 8191, inputPrice: 0.00002, outputPrice: 0, currency: 'K tokens', status: 'available', isDefault: false, desc: '知识库默认嵌入模型。' },
    { id: 6, name: 'GPT-3.5 Turbo', modelId: 'gpt-3.5-turbo', provider: 'OpenAI', capabilities: ['chat'], contextLength: 16385, inputPrice: 0.0005, outputPrice: 0.0015, currency: 'K tokens', status: 'rate_limited', isDefault: false, desc: '历史模型，已限流，仅保留兼容。' },
    { id: 7, name: '本地 Llama 3.3 70B', modelId: 'llama-3.3-70b', provider: '本地推理集群', capabilities: ['chat'], contextLength: 32768, inputPrice: 0.0, outputPrice: 0.0, currency: 'K tokens', status: 'unavailable', isDefault: false, desc: '内网自建，节点维护中。' }
  ],
  modelStatus: {
    available:    ['可用',   'badge-success'],
    unavailable:  ['不可用', 'badge-neutral'],
    rate_limited: ['限流中', 'badge-warning']
  },
  capabilityLabels: {
    chat: '对话', completion: '补全', embedding: '嵌入', image: '图像',
    audio: '语音', vision: '视觉', function_calling: '函数调用'
  },
  providers: [
    { id: 1, name: 'OpenAI', type: 'openai', status: 'connected', endpoint: 'https://api.openai.com/v1', modelCount: 4, desc: '官方直连，走企业额度。', key: '已配置（掩码显示）' },
    { id: 2, name: 'Anthropic', type: 'anthropic', status: 'connected', endpoint: 'https://api.anthropic.com/v1', modelCount: 1, desc: '长上下文与代码场景。', key: '已配置（掩码显示）' },
    { id: 3, name: '阿里云百炼', type: 'aliyun', status: 'connected', endpoint: 'https://dashscope.aliyuncs.com/api/v1', modelCount: 1, desc: '国内合规主体，用于对内业务。', key: '已配置（掩码显示）' },
    { id: 4, name: '本地推理集群', type: 'local', status: 'error', endpoint: 'http://vllm.example.internal:8000/v1', modelCount: 1, desc: '内网 vLLM 集群，节点维护中。', key: '—' },
    { id: 5, name: 'Azure OpenAI', type: 'azure', status: 'disconnected', endpoint: 'https://cg-openai.openai.azure.com', modelCount: 0, desc: '海外业务备份通道，暂未启用。', key: '—' }
  ],
  providerTypes: { openai: 'OpenAI', anthropic: 'Anthropic', aliyun: '阿里云', azure: 'Azure', local: '本地部署', custom: '自定义' },
  providerStatus: { connected: ['已连接', 'badge-success'], disconnected: ['未连接', 'badge-neutral'], error: ['错误', 'badge-danger'] },

  /* --- Prompt ----------------------------------------------------------- */
  prompts: [
    { id: 1, name: '客服首答模板', desc: '客服场景首轮回复，约束语气与合规边界。', category: 'customer-service', tags: ['客服', '首答'], version: 'v1.4', status: 'published', variables: [{ name: 'product', type: 'string', required: true }], content: '你是{{product}}的官方客服。请用简洁、礼貌的中文回答用户问题。\n\n约束：\n1. 不承诺未上线的功能；\n2. 涉及价格必须引用 {{pricing_doc}} 中的条款；\n3. 无法确认时回复「我帮您转接人工同事」。' },
    { id: 2, name: '代码审查清单', desc: 'PR 静态审查的检查项与输出格式。', category: 'development', tags: ['研发', '代码'], version: 'v2.1', status: 'published', variables: [{ name: 'language', type: 'string', required: true }, { name: 'diff', type: 'text', required: true }], content: '你是资深 {{language}} 工程师。请审查以下 diff：\n\n{{diff}}\n\n输出要求：按「风险等级 / 位置 / 问题 / 建议修改」四列给出表格，风险等级限定为 高/中/低。' },
    { id: 3, name: '营销文案生成', desc: '按品牌语气生成多渠道文案。', category: 'marketing', tags: ['营销', '文案', '多渠道'], version: 'v1.2', status: 'published', variables: [{ name: 'channel', type: 'string', required: true }, { name: 'tone', type: 'string', required: false }], content: '为 {{channel}} 渠道撰写一条产品文案，语气 {{tone}}。\n\n要求：主标题不超过 14 字；正文 60-90 字；结尾包含行动号召。' },
    { id: 4, name: 'SQL 生成器', desc: '自然语言转 SQL，限定只读与方言。', category: 'analysis', tags: ['数据', 'SQL'], version: 'v1.1', status: 'published', variables: [{ name: 'dialect', type: 'string', required: true }, { name: 'schema', type: 'text', required: true }], content: '你是数据分析师。基于下面的表结构，把用户问题转成 {{dialect}} SQL。\n\n表结构：\n{{schema}}\n\n约束：只生成 SELECT，禁止任何写操作。' },
    { id: 5, name: '会议纪要整理', desc: '从转写文本抽取决议与待办。', category: 'general', tags: ['会议', '纪要'], version: 'v0.6', status: 'draft', variables: [{ name: 'transcript', type: 'text', required: true }], content: '请把以下会议记录整理为纪要：\n\n{{transcript}}\n\n输出分三段：决议事项、待办（含负责人）、待确认问题。' },
    { id: 6, name: '旧版问答模板', desc: '已由「客服首答模板」替代。', category: 'customer-service', tags: ['客服'], version: 'v1.0', status: 'archived', variables: [], content: '你是一个客服助手，请回答用户的问题。' }
  ],
  promptCategories: {
    'customer-service': '客服', development: '开发', marketing: '营销', analysis: '分析',
    sales: '销售', technical: '技术', content: '内容', general: '通用', other: '其他'
  },
  promptStatus: { published: ['已发布', 'badge-success'], draft: ['草稿', 'badge-warning'], archived: ['已归档', 'badge-neutral'] },
  promptVersions: [
    { version: 'v1.4', publishedAt: '2026-12-15 14:22', current: true,  by: 'admin', changelog: '价格条款改为引用 pricing_doc 变量，避免硬编码过期。' },
    { version: 'v1.3', publishedAt: '2026-11-30 09:41', current: false, by: 'operator1', changelog: '加入「不承诺未上线功能」约束。' },
    { version: 'v1.2', publishedAt: '2026-11-08 16:05', current: false, by: 'admin', changelog: '调整语气要求，缩短首答长度。' },
    { version: 'v1.1', publishedAt: '2026-10-21 11:33', current: false, by: 'admin', changelog: '补充转人工兜底话术。' }
  ],

  /* --- 知识库 ----------------------------------------------------------- */
  knowledgeBases: [
    { id: 1, name: '产品手册库', desc: '官网产品文档、定价说明与常见问题。', status: 'ready', documentCount: 24, segmentCount: 1863, embeddingModel: 'text-embedding-3-small', chunkMethod: 'paragraph', chunkSize: 500, chunkOverlap: 50, retrievalStrategy: 'hybrid', topK: 5, similarityThreshold: 0.7, createdBy: 'admin', createdAt: '2026-09-20 10:12', updatedAt: '2026-12-17 08:33' },
    { id: 2, name: '技术支持知识库', desc: '内部 FAQ、故障处置手册与升级流程。', status: 'ready', documentCount: 41, segmentCount: 3204, embeddingModel: 'text-embedding-3-large', chunkMethod: 'fixed', chunkSize: 600, chunkOverlap: 80, retrievalStrategy: 'vector', topK: 8, similarityThreshold: 0.72, createdBy: 'operator1', createdAt: '2026-08-14 15:40', updatedAt: '2026-12-16 20:11' },
    { id: 3, name: '合同范本库', desc: '标准合同模板与条款解释，供合同摘要 Agent 使用。', status: 'indexing', documentCount: 12, segmentCount: 942, embeddingModel: 'text-embedding-3-small', chunkMethod: 'sentence', chunkSize: 400, chunkOverlap: 40, retrievalStrategy: 'hybrid', topK: 5, similarityThreshold: 0.68, createdBy: 'admin', createdAt: '2026-11-06 09:05', updatedAt: '2026-12-17 09:58' },
    { id: 4, name: '研发规范库', desc: '编码规范、发布流程与架构决策记录 (ADR)。', status: 'ready', documentCount: 33, segmentCount: 2471, embeddingModel: 'text-embedding-3-small', chunkMethod: 'paragraph', chunkSize: 500, chunkOverlap: 50, retrievalStrategy: 'fulltext', topK: 6, similarityThreshold: 0.65, createdBy: 'operator1', createdAt: '2026-07-29 13:21', updatedAt: '2026-12-13 17:44' },
    { id: 5, name: '临时试验库', desc: '用于评测切片策略，尚未接入任何 Agent。', status: 'empty', documentCount: 0, segmentCount: 0, embeddingModel: 'text-embedding-3-small', chunkMethod: 'fixed', chunkSize: 500, chunkOverlap: 50, retrievalStrategy: 'vector', topK: 5, similarityThreshold: 0.7, createdBy: 'admin', createdAt: '2026-12-15 16:30', updatedAt: '2026-12-15 16:30' }
  ],
  kbStatus: { ready: ['就绪', 'badge-success'], indexing: ['索引中', 'badge-warning'], error: ['错误', 'badge-danger'], empty: ['空', 'badge-neutral'] },
  chunkMethods: { fixed: '固定长度', sentence: '按句子', paragraph: '按段落' },
  retrievalStrategies: { vector: '向量检索', fulltext: '全文检索', hybrid: '混合检索' },
  documents: [
    { id: 101, kbId: 1, name: '产品手册_v3.pdf', type: 'pdf', size: '4.2 MB', segments: 412, status: 'completed', uploadedAt: '2026-12-16 09:14', by: 'admin' },
    { id: 102, kbId: 1, name: '定价说明_2026Q4.docx', type: 'docx', size: '860 KB', segments: 96, status: 'completed', uploadedAt: '2026-12-15 18:02', by: 'operator1' },
    { id: 103, kbId: 1, name: '常见问题汇总.md', type: 'md', size: '124 KB', segments: 168, status: 'completed', uploadedAt: '2026-12-12 11:47', by: 'admin' },
    { id: 104, kbId: 1, name: '版本能力矩阵.csv', type: 'csv', size: '18 KB', segments: 24, status: 'completed', uploadedAt: '2026-12-10 15:26', by: 'operator1' },
    { id: 105, kbId: 1, name: '服务等级协议.pdf', type: 'pdf', size: '1.1 MB', segments: 0, status: 'processing', uploadedAt: '2026-12-17 09:52', by: 'admin' },
    { id: 106, kbId: 1, name: '旧版白皮书.pdf', type: 'pdf', size: '7.8 MB', segments: 0, status: 'failed', uploadedAt: '2026-12-16 22:31', by: 'admin', error: 'PDF 解析超时，已重试 3 次' },
    { id: 107, kbId: 1, name: '接入指南.html', type: 'html', size: '212 KB', segments: 0, status: 'pending', uploadedAt: '2026-12-17 10:05', by: 'operator1' }
  ],
  docStatus: {
    pending: ['等待中', 'badge-neutral'], processing: ['处理中', 'badge-warning'],
    completed: ['已完成', 'badge-success'], failed: ['失败', 'badge-danger']
  },
  segments: [
    { id: 3001, docId: 101, position: 12, content: '企业版按活跃席位计费，20 席位档位含 9 折优惠，年度签约可叠加 5% 折扣。超出套餐的调用量按 ¥0.012/千 Token 结算，账单按自然月出账。', words: 118, tokens: 164, hits: 26, docName: '产品手册_v3.pdf' },
    { id: 3002, docId: 102, position: 4, content: '标准版不包含单点登录、审计导出与专属模型配额；如需上述能力请升级至企业版。升级在控制台「系统配置」中提交工单，生效时间为 1 个工作日。', words: 132, tokens: 181, hits: 19, docName: '定价说明_2026Q4.docx' },
    { id: 3003, docId: 101, position: 47, content: 'Agent 的调用量统计口径为「成功返回的对话轮次」，失败重试不计入计费。调用量与 Token 用量可在「数据统计 → 用量统计」按 Agent 与模型两个维度拆分查看。', words: 141, tokens: 196, hits: 14, docName: '产品手册_v3.pdf' },
    { id: 3004, docId: 103, position: 8, content: '问：是否支持私有化部署？答：企业版支持私有化部署，需单独评估；标准版仅提供公有云 SaaS 形态。私有化部署的最小节点规格为 16 核 64GB，需预留 500GB 存储。', words: 156, tokens: 214, hits: 11, docName: '常见问题汇总.md' },
    { id: 3005, docId: 104, position: 2, content: '标准版:并发 5,知识库 3 个,单文件 50MB。企业版:并发 50,知识库不限,单文件 500MB。旗舰版:并发不限,专属集群,单文件 2GB。', words: 88, tokens: 132, hits: 7, docName: '版本能力矩阵.csv' }
  ],
  retrievalResult: {
    query: '企业版多少钱，超量怎么算？',
    elapsed: 0.42,
    hits: [
      { rank: 1, score: 0.86, doc: '产品手册_v3.pdf', position: 12, content: '企业版按活跃席位计费，20 席位档位含 9 折优惠，年度签约可叠加 5% 折扣。超出套餐的调用量按 ¥0.012/千 Token 结算，账单按自然月出账。' },
      { rank: 2, score: 0.81, doc: '定价说明_2026Q4.docx', position: 4, content: '标准版不包含单点登录、审计导出与专属模型配额；升级至企业版后按席位单价 × 席位数 × 折扣计算月度费用。' },
      { rank: 3, score: 0.74, doc: '常见问题汇总.md', position: 8, content: '私有化部署需单独评估，最小节点规格 16 核 64GB，需预留 500GB 存储，交付周期约 3 周。' },
      { rank: 4, score: 0.63, doc: '版本能力矩阵.csv', position: 2, content: '企业版并发 50、知识库数量不限、单文件上限 500MB；旗舰版并发不限，提供专属集群与 2GB 单文件上限。' }
    ]
  },

  /* --- 工具 ------------------------------------------------------------- */
  tools: [
    { id: 1, name: '用户信息查询', desc: '按用户 ID 或手机号查询 CRM 中的客户档案。', type: 'http_api', status: 'enabled', calls7d: 8421, successRate: 99.2, avgLatency: 168, createdBy: 'admin', updatedAt: '2026-12-14 10:22',
      fn: { name: 'query_user_profile', description: '按用户 ID 查询客户档案', parameters: { type: 'object', properties: { user_id: { type: 'string', description: '用户唯一标识' }, fields: { type: 'array', description: '需要返回的字段列表' } }, required: ['user_id'] } },
      config: { method: 'GET', url: 'https://crm.internal.example.com/api/v1/users/{user_id}', timeout: 10000, headers: { Authorization: 'Bearer ••••', 'X-Tenant': 'chenguang' } } },
    { id: 2, name: '工单创建', desc: '在工单系统中创建工单并指派处理人。', type: 'http_api', status: 'enabled', calls7d: 2316, successRate: 97.8, avgLatency: 342, createdBy: 'operator1', updatedAt: '2026-12-13 16:40',
      fn: { name: 'create_ticket', description: '创建工单', parameters: { type: 'object', properties: { title: { type: 'string' }, priority: { type: 'string' }, assignee: { type: 'string' } }, required: ['title', 'priority'] } },
      config: { method: 'POST', url: 'https://ticket.internal.example.com/api/v2/tickets', timeout: 10000, headers: { Authorization: 'Bearer ••••' } } },
    { id: 3, name: '汇率换算', desc: '按实时汇率在币种间换算金额。', type: 'builtin', status: 'enabled', calls7d: 1893, successRate: 100, avgLatency: 42, createdBy: 'admin', updatedAt: '2026-12-01 09:12',
      fn: { name: 'convert_currency', description: '币种换算', parameters: { type: 'object', properties: { amount: { type: 'number' }, from: { type: 'string' }, to: { type: 'string' } }, required: ['amount', 'from', 'to'] } },
      config: { provider: 'builtin.currency', cache_ttl: 300 } },
    { id: 4, name: '数据仓库存量查询', desc: '在只读副本上执行受限 SELECT 查询。', type: 'database', status: 'enabled', calls7d: 1104, successRate: 94.6, avgLatency: 1284, createdBy: 'operator1', updatedAt: '2026-12-09 14:05',
      fn: { name: 'run_sql_readonly', description: '执行只读 SQL', parameters: { type: 'object', properties: { sql: { type: 'string' }, limit: { type: 'number' } }, required: ['sql'] } },
      config: { dsn: 'postgresql://readonly@dw.example.internal:5432/analytics', statement_timeout: 5000, max_rows: 1000 } },
    { id: 5, name: '邮件发送', desc: '通过企业内部 SMTP 发送通知邮件。', type: 'http_api', status: 'disabled', calls7d: 0, successRate: 0, avgLatency: 0, createdBy: 'admin', updatedAt: '2026-11-28 11:20',
      fn: { name: 'send_mail', description: '发送邮件', parameters: { type: 'object', properties: { to: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } }, required: ['to', 'subject'] } },
      config: { method: 'POST', url: 'https://mail.internal.example.com/api/send', timeout: 15000, headers: {} } },
    { id: 6, name: 'PDF 解析函数', desc: '自研 Python 函数，抽取 PDF 文本与表格。', type: 'custom_function', status: 'error', calls7d: 486, successRate: 81.3, avgLatency: 2260, createdBy: 'operator1', updatedAt: '2026-12-16 20:47',
      fn: { name: 'parse_pdf', description: '解析 PDF 文本与表格', parameters: { type: 'object', properties: { url: { type: 'string' }, pages: { type: 'array' } }, required: ['url'] } },
      config: { runtime: 'python3.13', entry: 'handlers.pdf.parse', memory: '512MB', timeout: 30000 } }
  ],
  toolTypes: { builtin: '内置', http_api: 'HTTP API', custom_function: '自定义函数', database: '数据库' },
  toolStatus: { enabled: ['启用', 'badge-success'], disabled: ['停用', 'badge-neutral'], error: ['错误', 'badge-danger'] },

  /* --- 对话日志 --------------------------------------------------------- */
  conversations: [
    { id: 'cv-9f31a2', agent: '智能客服Agent', user: 'zhangwei', turns: 6, tokens: '8,412', cost: 0.0421, duration: 12.4, satisfaction: 5, status: 'completed', startedAt: '2026-12-17 10:24:01' },
    { id: 'cv-8c02be', agent: '代码审查Agent', user: 'liuyang', turns: 3, tokens: '22,180', cost: 0.1664, duration: 28.7, satisfaction: 4, status: 'completed', startedAt: '2026-12-17 10:11:38' },
    { id: 'cv-7a44d9', agent: '数据分析Agent', user: 'chenmin', turns: 4, tokens: '6,204', cost: 0.0301, duration: 9.2, satisfaction: 5, status: 'completed', startedAt: '2026-12-17 09:58:12' },
    { id: 'cv-6b91f0', agent: '翻译助手Agent', user: 'wangqiang', turns: 2, tokens: '3,120', cost: 0.0142, duration: 4.8, satisfaction: 2, status: 'failed', startedAt: '2026-12-17 09:47:55' },
    { id: 'cv-5d27aa', agent: '内容生成Agent', user: 'sunli', turns: 5, tokens: '11,940', cost: 0.0718, duration: 18.1, satisfaction: 4, status: 'completed', startedAt: '2026-12-17 09:32:20' },
    { id: 'cv-4e18c3', agent: '智能客服Agent', user: 'zhaolei', turns: 3, tokens: '5,332', cost: 0.0266, duration: null, satisfaction: null, status: 'active', startedAt: '2026-12-17 10:26:44' }
  ],
  convStatus: { completed: ['已完成', 'badge-success'], active: ['进行中', 'badge-info'], failed: ['失败', 'badge-danger'] },
  conversationDetail: {
    id: 'cv-9f31a2', agent: '智能客服Agent', user: 'zhangwei', startedAt: '2026-12-17 10:24:01', status: 'completed',
    kpi: [
      { label: '对话轮数', value: '6', unit: '轮', accent: 'var(--azure)' },
      { label: 'Token 消耗', value: '8.41', unit: 'K', accent: 'var(--violet)' },
      { label: '费用', value: '¥0.042', unit: '', accent: 'var(--cyan)' },
      { label: '总耗时', value: '12.4', unit: 's', accent: 'var(--teal)' }
    ],
    turns: [
      { role: 'user', text: '我们团队 20 人，想了解企业版的席位和价格是怎么算的？', time: '10:24:01', tokens: null },
      { role: 'ai', text: '企业版按「活跃席位 + 超出套餐的调用量」两部分计费。20 席位档位含 9 折优惠，年度签约可叠加 5% 折扣；超量部分按 ¥0.012/千 Token 结算。', time: '10:24:04', tokens: '输入 1,616 / 输出 89' },
      { role: 'user', text: '标准版和企业版在权限管理上有什么区别？', time: '10:24:31', tokens: null },
      { role: 'ai', text: '标准版提供基础的角色与权限管理，但仅支持 4 个预置角色；企业版可以自定义角色、分配细粒度权限码，并支持审计导出与单点登录。', time: '10:24:34', tokens: '输入 1,842 / 输出 112' },
      { role: 'user', text: '那如果我们要接内部 SSO，是不是必须上企业版？', time: '10:25:02', tokens: null },
      { role: 'ai', text: '是的，单点登录（OAuth / LDAP）仅在企业版与旗舰版提供。如果需要先验证接入可行性，我可以帮你转接解决方案同事做一次 30 分钟的技术对齐。', time: '10:25:06', tokens: '输入 1,980 / 输出 96' }
    ],
    traces: [
      { name: '收到用户消息', ms: 4, type: 'receive', meta: '会话 cv-9f31a2 · 第 5 轮', ok: true },
      { name: '知识库检索', ms: 186, type: 'retrieval', meta: '产品手册库 · 混合检索 · Top K 5 · 命中 3 条', ok: true },
      { name: '拼接 Prompt', ms: 12, type: 'prompt_build', meta: '系统提示词 412 + 上下文 1,204 Token', ok: true },
      { name: '调用模型 gpt-4o', ms: 1024, type: 'llm_call', meta: '输入 1,980 / 输出 96 Token', ok: true },
      { name: '安全策略校验', ms: 8, type: 'response', meta: '合规词表通过 · 无敏感信息', ok: true }
    ]
  },

  /* --- 数据统计 --------------------------------------------------------- */
  analyticsUsage: {
    kpi: [
      { label: '总调用量', value: '86,412', unit: '次', delta: '+12.5%', dir: 'up', accent: 'var(--azure)', spark: [6,7,7,9,8,11,10,13,12,14,15,17] },
      { label: 'Token 消耗', value: '16.42', unit: 'M', delta: '+9.1%', dir: 'up', accent: 'var(--violet)', spark: [8,8,9,9,11,10,12,13,12,14,14,16] },
      { label: '总费用', value: '¥17,180', unit: '', delta: '+6.4%', dir: 'up', accent: 'var(--cyan)', spark: [5,6,6,7,8,8,9,9,10,11,11,12] },
      { label: '平均响应', value: '1.18', unit: 's', delta: '-0.09s', dir: 'up', accent: 'var(--teal)', spark: [15,15,14,14,13,14,12,12,11,12,11,10] }
    ],
    byAgent: [
      { name: '智能客服Agent', calls: 12847, tokens: '3.42M', cost: '¥4,120', rate: '98.5%' },
      { name: '代码审查Agent', calls: 8234, tokens: '2.88M', cost: '¥3,640', rate: '97.1%' },
      { name: '数据分析Agent', calls: 5632, tokens: '1.24M', cost: '¥1,480', rate: '95.2%' },
      { name: '翻译助手Agent', calls: 4521, tokens: '0.92M', cost: '¥1,120', rate: '99.1%' },
      { name: '内容生成Agent', calls: 3876, tokens: '1.66M', cost: '¥2,240', rate: '92.8%' },
      { name: '合同摘要Agent', calls: 2103, tokens: '0.74M', cost: '¥980',   rate: '96.4%' }
    ],
    byModel: [
      { name: 'gpt-4o', calls: 19642, tokens: '6.18M', cost: '¥9,240', latency: '1.32s' },
      { name: 'claude-sonnet-5', calls: 11204, tokens: '4.22M', cost: '¥5,180', latency: '1.64s' },
      { name: 'qwen-max', calls: 8631, tokens: '2.94M', cost: '¥1,960', latency: '0.98s' },
      { name: 'gpt-4o-mini', calls: 12480, tokens: '1.82M', cost: '¥420', latency: '0.62s' },
      { name: 'text-embedding-3-small', calls: 24455, tokens: '1.26M', cost: '¥100', latency: '0.18s' }
    ],
    daily: [
      { label: '12-11', v: 62 }, { label: '12-12', v: 71 }, { label: '12-13', v: 58 },
      { label: '12-14', v: 34 }, { label: '12-15', v: 79 }, { label: '12-16', v: 88 }, { label: '12-17', v: 93 }
    ]
  },
  analyticsCosts: {
    kpi: [
      { label: '本月费用', value: '¥17,180', unit: '', delta: '+6.4%', dir: 'up', accent: 'var(--azure)', spark: [5,6,6,7,8,8,9,9,10,11,11,12] },
      { label: '日均费用', value: '¥1,011', unit: '', delta: '+3.2%', dir: 'up', accent: 'var(--cyan)', spark: [7,7,8,8,9,9,9,10,10,11,11,12] },
      { label: '预计月费', value: '¥31,340', unit: '', delta: '+1.8%', dir: 'up', accent: 'var(--violet)', spark: [8,9,9,10,10,11,12,12,13,13,14,15] },
      { label: '预算剩余', value: '¥32,820', unit: '', delta: '充足', dir: 'flat', accent: 'var(--teal)', spark: [16,16,15,15,15,14,14,14,13,13,13,12] }
    ],
    composition: [
      { name: '模型费用', value: '¥15,860', pct: 92, tone: 'is-cyan' },
      { name: '工具费用', value: '¥820',    pct: 5,  tone: 'is-violet' },
      { name: '存储费用', value: '¥380',    pct: 2,  tone: 'is-teal' },
      { name: '其他费用', value: '¥120',    pct: 1,  tone: 'is-slate' }
    ],
    byModel: [
      { name: 'gpt-4o', cost: '¥9,240', pct: 54, calls: 19642, unit: '¥0.00047/次' },
      { name: 'claude-sonnet-5', cost: '¥5,180', pct: 30, calls: 11204, unit: '¥0.00046/次' },
      { name: 'qwen-max', cost: '¥1,960', pct: 11, calls: 8631, unit: '¥0.00023/次' },
      { name: 'gpt-4o-mini', cost: '¥420', pct: 2, calls: 12480, unit: '¥0.00003/次' },
      { name: 'text-embedding-3-small', cost: '¥100', pct: 1, calls: 24455, unit: '¥0.000004/次' }
    ],
    byAgent: [
      { name: '智能客服Agent', cost: '¥4,120', pct: 24 },
      { name: '代码审查Agent', cost: '¥3,640', pct: 21 },
      { name: '内容生成Agent', cost: '¥2,240', pct: 13 },
      { name: '数据分析Agent', cost: '¥1,480', pct: 9 },
      { name: '翻译助手Agent', cost: '¥1,120', pct: 7 },
      { name: '合同摘要Agent', cost: '¥980',   pct: 6 }
    ],
    budget: { total: 50000, used: 17180, threshold: 40000, daysLeft: 24 }
  },
  analyticsEvaluation: {
    kpi: [
      { label: '平均满意度', value: '4.32', unit: '/5', delta: '+0.11', dir: 'up', accent: 'var(--teal)', spark: [10,11,11,12,12,13,13,13,14,14,15,15] },
      { label: '评价总数', value: '1,842', unit: '条', delta: '覆盖 62%', dir: 'flat', accent: 'var(--azure)', spark: [8,9,10,10,11,12,12,13,14,14,15,16] },
      { label: '平均评分', value: '4.3', unit: '/5', delta: '+0.1', dir: 'up', accent: 'var(--amber)', spark: [12,12,13,13,13,14,14,14,15,15,15,16] },
      { label: '需优化', value: '126', unit: '条', delta: '-18 条', dir: 'up', accent: 'var(--rust)', spark: [16,15,15,14,14,13,13,12,12,11,11,10] }
    ],
    distribution: [
      { score: 5, n: 962, pct: 52 }, { score: 4, n: 486, pct: 26 },
      { score: 3, n: 268, pct: 15 }, { score: 2, n: 89,  pct: 5 },
      { score: 1, n: 37,  pct: 2 }
    ],
    byAgent: [
      { rank: 1, name: '翻译助手Agent',   satisfaction: '4.71', stars: 4.7, reviews: 412, optimize: 9,  trend: 'up' },
      { rank: 2, name: '智能客服Agent',   satisfaction: '4.58', stars: 4.6, reviews: 686, optimize: 21, trend: 'up' },
      { rank: 3, name: '代码审查Agent',   satisfaction: '4.36', stars: 4.4, reviews: 324, optimize: 18, trend: 'flat' },
      { rank: 4, name: '合同摘要Agent',   satisfaction: '4.12', stars: 4.1, reviews: 168, optimize: 14, trend: 'up' },
      { rank: 5, name: '数据分析Agent',   satisfaction: '3.94', stars: 3.9, reviews: 152, optimize: 26, trend: 'down' },
      { rank: 6, name: '内容生成Agent',   satisfaction: '3.68', stars: 3.7, reviews: 100, optimize: 38, trend: 'down' }
    ],
    issues: [
      { issue: '回答未命中最新定价，引用了过期条款', n: 42, pct: 33 },
      { issue: '长问题被截断，只回答了前半部分',     n: 31, pct: 25 },
      { issue: '工具调用失败后未给出兜底话术',       n: 24, pct: 19 },
      { issue: '检索到无关文档，答非所问',           n: 18, pct: 14 },
      { issue: '回复过于冗长，需要更简洁',           n: 11, pct: 9 }
    ],
    suggestions: [
      { text: '把定价知识库设置为每日同步，避免引用过期条款', priority: 'high', n: 38 },
      { text: '在系统提示词中加入「先给结论再展开」的结构要求', priority: 'medium', n: 26 },
      { text: '为超长问题增加分段追问策略，避免单轮截断',     priority: 'high', n: 19 },
      { text: '工具调用失败时统一回复转人工兜底话术',         priority: 'medium', n: 15 },
      { text: '把 Top K 从 5 调整为 8，观察检索命中率变化',    priority: 'low', n: 9 }
    ],
    priorityLabels: { high: ['高', 'badge-danger'], medium: ['中', 'badge-warning'], low: ['低', 'badge-neutral'] }
  },

  /* --- 系统管理 --------------------------------------------------------- */
  users: [
    { id: 1, username: 'admin', email: 'admin@example.com', isActive: true,  superuser: true,  roles: ['超级管理员'], lastLogin: '2026-12-17 09:58' },
    { id: 2, username: 'operator1', email: 'operator1@example.com', isActive: true, superuser: false, roles: ['运营人员'], lastLogin: '2026-12-17 10:12' },
    { id: 3, username: 'viewer1', email: 'viewer1@example.com', isActive: true, superuser: false, roles: ['只读人员'], lastLogin: '2026-12-16 17:41' },
    { id: 4, username: 'zhangwei', email: 'zhangwei@example.com', isActive: true, superuser: false, roles: ['运营人员', '只读人员'], lastLogin: '2026-12-17 10:24' },
    { id: 5, username: 'liuyang', email: 'liuyang@example.com', isActive: true, superuser: false, roles: ['运营人员'], lastLogin: '2026-12-17 10:11' },
    { id: 6, username: 'chenmin', email: 'chenmin@example.com', isActive: true, superuser: false, roles: ['只读人员'], lastLogin: '2026-12-15 14:02' },
    { id: 7, username: 'sunli', email: 'sunli@example.com', isActive: false, superuser: false, roles: ['只读人员'], lastLogin: '2026-11-30 09:20' }
  ],
  roles: [
    { id: 1, code: 'super_admin', name: '超级管理员', desc: '逃生通道角色，绕过全部权限校验。', permCount: 49, userCount: 1, preset: true },
    { id: 2, code: 'admin', name: '管理员', desc: '含系统管理在内的全部业务能力。', permCount: 49, userCount: 0, preset: true },
    { id: 3, code: 'operator', name: '运营人员', desc: '日常业务操作，能改不能删，不触碰系统管理。', permCount: 26, userCount: 3, preset: true },
    { id: 4, code: 'viewer', name: '只读人员', desc: '仅查看，用于演示与巡检。', permCount: 11, userCount: 4, preset: true },
    { id: 5, code: 'auditor', name: '审计员', desc: '仅查看系统管理相关页面，供内审使用。', permCount: 6, userCount: 0, preset: false }
  ],
  permissions: [
    { code: 'agent:read', name: 'Agent查看', desc: '查看 Agent 列表、详情与版本历史' },
    { code: 'agent:create', name: 'Agent创建', desc: '新建 Agent' },
    { code: 'agent:update', name: 'Agent编辑', desc: '修改 Agent 配置' },
    { code: 'agent:delete', name: 'Agent删除', desc: '删除 Agent' },
    { code: 'agent:publish', name: 'Agent发布', desc: '发布、回滚、启动与停止 Agent' },
    { code: 'knowledge:read', name: '知识库查看', desc: '查看知识库、文档与分段' },
    { code: 'knowledge:create', name: '知识库创建', desc: '新建知识库' },
    { code: 'knowledge:update', name: '知识库编辑', desc: '修改知识库与分段' },
    { code: 'knowledge:delete', name: '知识库删除', desc: '删除知识库、文档与分段' },
    { code: 'knowledge:upload', name: '文档上传', desc: '上传文档与重试解析' },
    { code: 'knowledge:test', name: '检索测试', desc: '执行检索效果测试' },
    { code: 'prompt:read', name: 'Prompt查看', desc: '查看 Prompt 与版本' },
    { code: 'prompt:create', name: 'Prompt创建', desc: '新建 Prompt' },
    { code: 'prompt:update', name: 'Prompt编辑', desc: '修改 Prompt 内容与变量' },
    { code: 'prompt:delete', name: 'Prompt删除', desc: '删除 Prompt' },
    { code: 'prompt:publish', name: 'Prompt发布', desc: '发布与回滚 Prompt 版本' },
    { code: 'tool:read', name: '工具查看', desc: '查看工具列表与详情' },
    { code: 'tool:create', name: '工具注册', desc: '注册新工具' },
    { code: 'tool:update', name: '工具编辑', desc: '修改工具并启停' },
    { code: 'tool:delete', name: '工具删除', desc: '删除工具' },
    { code: 'tool:execute', name: '工具测试', desc: '执行工具连通性测试' },
    { code: 'provider:read', name: '供应商查看', desc: '查看模型供应商' },
    { code: 'provider:create', name: '供应商创建', desc: '新增供应商' },
    { code: 'provider:update', name: '供应商编辑', desc: '修改供应商配置' },
    { code: 'provider:delete', name: '供应商删除', desc: '删除供应商及其模型' },
    { code: 'provider:test', name: '连接测试', desc: '测试供应商连通性' },
    { code: 'model:read', name: '模型查看', desc: '查看模型列表与详情' },
    { code: 'model:create', name: '模型添加', desc: '添加模型' },
    { code: 'model:update', name: '模型编辑', desc: '修改模型配置与定价' },
    { code: 'model:delete', name: '模型删除', desc: '删除模型' },
    { code: 'user:read', name: '用户查看', desc: '查看用户列表、详情与角色' },
    { code: 'user:create', name: '用户创建', desc: '新建用户' },
    { code: 'user:delete', name: '用户删除', desc: '删除用户' },
    { code: 'user:assign-role', name: '分配角色', desc: '为用户分配角色' },
    { code: 'role:read', name: '角色查看', desc: '查看角色列表与详情' },
    { code: 'role:create', name: '角色创建', desc: '新建角色' },
    { code: 'role:update', name: '角色编辑', desc: '修改角色信息' },
    { code: 'role:delete', name: '角色删除', desc: '删除角色' },
    { code: 'role:assign-permission', name: '分配权限', desc: '为角色分配权限码' },
    { code: 'permission:read', name: '权限查看', desc: '查看权限码表' },
    { code: 'permission:create', name: '权限创建', desc: '新增权限码' },
    { code: 'permission:update', name: '权限编辑', desc: '修改权限码信息' },
    { code: 'permission:delete', name: '权限删除', desc: '删除权限码' },
    { code: 'analytics:read', name: '数据统计查看', desc: '查看用量、费用与效果评估' },
    { code: 'conversation:read', name: '对话日志查看', desc: '查看对话日志与链路追踪' },
    { code: 'system:apikey', name: 'API密钥管理', desc: '管理平台 API 密钥' },
    { code: 'system:audit', name: '审计日志查看', desc: '查看操作审计日志' },
    { code: 'system:alert', name: '告警规则管理', desc: '管理告警规则与通知' },
    { code: 'system:settings', name: '系统配置', desc: '修改平台级配置' }
  ],
  moduleLabels: {
    agent: 'Agent', model: '模型', prompt: 'Prompt', knowledge: '知识库', tool: '工具',
    provider: '供应商', user: '用户', role: '角色', permission: '权限',
    conversation: '对话', analytics: '统计', system: '系统'
  },
  moduleTones: {
    agent: 'badge-info', model: 'badge-violet', prompt: 'badge-warning', knowledge: 'badge-success',
    tool: 'badge-cyan', provider: 'badge-neutral', user: 'badge-info', role: 'badge-violet',
    permission: 'badge-warning', conversation: 'badge-cyan', analytics: 'badge-success', system: 'badge-neutral'
  },
  apiKeys: [
    { id: 1, name: '官网客服接入', key: 'cg_live_9f2a••••••••7c41', scope: 'all', status: 'active', rateLimit: '600/min', calls: 12847, lastUsed: '2026-12-17 10:24', expire: '2027-06-30', createdBy: 'admin' },
    { id: 2, name: '数据平台只读', key: 'cg_live_4b71••••••••a093', scope: 'readonly', status: 'active', rateLimit: '240/min', calls: 8421, lastUsed: '2026-12-17 09:58', expire: '2027-03-31', createdBy: 'admin' },
    { id: 3, name: 'Agent 编排服务', key: 'cg_live_1d38••••••••5f72', scope: 'agent_only', status: 'active', rateLimit: '1200/min', calls: 24106, lastUsed: '2026-12-17 10:26', expire: '2027-12-31', createdBy: 'operator1' },
    { id: 4, name: '临时压测密钥', key: 'cg_test_77ba••••••••21e8', scope: 'readonly', status: 'disabled', rateLimit: '60/min', calls: 312, lastUsed: '2026-12-02 15:41', expire: '2026-12-31', createdBy: 'operator1' },
    { id: 5, name: '旧版集成（待下线）', key: 'cg_live_02ce••••••••88b6', scope: 'all', status: 'expired', rateLimit: '300/min', calls: 9864, lastUsed: '2026-11-28 08:12', expire: '2026-11-30', createdBy: 'admin' }
  ],
  apiKeyScope: { all: '全部权限', readonly: '只读', agent_only: '仅 Agent 调用' },
  apiKeyStatus: { active: ['活跃', 'badge-success'], disabled: ['已禁用', 'badge-neutral'], expired: ['已过期', 'badge-danger'] },
  auditLogs: [
    { time: '2026-12-17 10:26:41', user: 'operator1', action: 'update', module: 'agent', target: '智能客服Agent', detail: '将检索策略由 vector 改为 hybrid', ip: '203.0.113.44', ok: true },
    { time: '2026-12-17 10:24:07', user: 'admin', action: 'publish', module: 'agent', target: '智能客服Agent', detail: '发布版本 v1.3', ip: '203.0.113.11', ok: true },
    { time: '2026-12-17 10:12:33', user: 'admin', action: 'login', module: 'system', target: '会话', detail: '登录成功（验证码校验通过）', ip: '203.0.113.11', ok: true },
    { time: '2026-12-17 09:58:50', user: 'operator1', action: 'create', module: 'knowledge', target: '合同范本库', detail: '上传文档 服务等级协议.pdf', ip: '203.0.113.44', ok: true },
    { time: '2026-12-17 09:41:12', user: 'viewer1', action: 'delete', module: 'tool', target: '邮件发送', detail: '权限不足，已拒绝（缺少 tool:delete）', ip: '203.0.113.87', ok: false },
    { time: '2026-12-17 09:36:04', user: 'admin', action: 'config', module: 'system', target: '角色：运营人员', detail: '收回 agent:delete 权限', ip: '203.0.113.11', ok: true },
    { time: '2026-12-16 20:11:29', user: 'operator1', action: 'update', module: 'prompt', target: '客服首答模板', detail: '修改系统提示词并发布 v1.4', ip: '203.0.113.44', ok: true },
    { time: '2026-12-16 17:41:02', user: 'viewer1', action: 'login', module: 'system', target: '会话', detail: '登录成功', ip: '203.0.113.87', ok: true }
  ],
  auditActions: {
    create: '创建', update: '更新', delete: '删除', publish: '发布',
    login: '登录', logout: '登出', config: '配置', upload: '上传'
  },
  alerts: {
    active: [
      { id: 'al-01', level: 'danger',  title: '翻译助手Agent 调用失败率超过阈值', msg: '近 15 分钟失败率 4.8%，阈值 3%。最近一次失败：模型超时（gpt-4o-mini）。', source: '翻译助手Agent', severity: 'high', count: 42, first: '2026-12-17 07:05', last: '2026-12-17 10:26', status: 'active' },
      { id: 'al-02', level: 'warning', title: '模型 gpt-4o 触发供应商限流', msg: '每分钟命中 429 共 12 次，已自动降级到 gpt-4o-mini。', source: 'OpenAI', severity: 'medium', count: 12, first: '2026-12-17 09:44', last: '2026-12-17 10:18', status: 'active' },
      { id: 'al-03', level: 'warning', title: '知识库文档解析连续失败', msg: '「旧版白皮书.pdf」解析超时，已重试 3 次，建议检查文件是否损坏。', source: '产品手册库', severity: 'medium', count: 3, first: '2026-12-16 22:31', last: '2026-12-17 09:12', status: 'acknowledged' },
      { id: 'al-04', level: 'info',    title: '本地推理集群节点离线', msg: 'vllm.example.internal:8000 健康检查连续 5 次失败，相关模型已标记不可用。', source: '本地推理集群', severity: 'low', count: 5, first: '2026-12-17 06:20', last: '2026-12-17 09:30', status: 'active' }
    ],
    rules: [
      { name: 'Agent 失败率告警', cond: '失败率 > 3% 持续 15 分钟', level: 'danger',  targets: 'Agent 负责人 · 值班群', enabled: true },
      { name: '模型限流告警',     cond: '429 响应 > 10 次/分钟',     level: 'warning', targets: '平台管理员',          enabled: true },
      { name: '文档解析失败',     cond: '同一文档重试 > 2 次',        level: 'warning', targets: '知识库负责人',        enabled: true },
      { name: '预算阈值告警',     cond: '月费用 > 预算的 80%',        level: 'warning', targets: '财务对接人 · 管理员', enabled: true },
      { name: '密钥即将过期',     cond: 'API Key 剩余有效期 < 30 天', level: 'info',    targets: '密钥创建人',          enabled: false }
    ],
    history: [
      { time: '2026-12-16 22:31', title: '知识库文档解析连续失败', level: 'warning', duration: '11 小时', status: '已确认' },
      { time: '2026-12-16 14:08', title: '模型 qwen-max 延迟升高',  level: 'warning', duration: '42 分钟', status: '已解决' },
      { time: '2026-12-15 09:12', title: '月度预算使用达 34%',      level: 'info',    duration: '—',       status: '已解决' },
      { time: '2026-12-14 18:55', title: '数据分析Agent 成功率下降', level: 'danger',  duration: '2 小时',  status: '已解决' }
    ],
    severity: { low: ['低', 'badge-neutral'], medium: ['中', 'badge-warning'], high: ['高', 'badge-danger'], critical: ['紧急', 'badge-danger'] }
  },
  systemSettings: {
    basic: { systemName: '辰光 Agent 平台', systemDesc: '企业级智能 Agent 管理平台', defaultLanguage: '简体中文', timezone: 'UTC+08:00 北京时间', sessionTimeout: '30 分钟', pageSize: '20 条/页' },
    model: { defaultModel: 'gpt-4o', defaultTemperature: '0.7', defaultMaxTokens: '4096', ragEnabled: true, toolsEnabled: true, requestTimeout: '30 秒', retryTimes: '2 次' },
    mail: { smtpServer: 'smtp.example.com', smtpPort: '465', senderEmail: 'noreply@example.com', ssl: true, alertReceiver: 'platform-oncall@example.com' }
  },
  profile: {
    username: 'admin', email: 'admin@example.com', displayName: '管理员', phone: '138****6688',
    roles: ['超级管理员'], isSuperuser: true, lastLogin: '2026-12-17 09:58:01',
    createdAt: '2026-07-01 10:00:00', loginCount: 184,
    permCount: 49
  }
};
