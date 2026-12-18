-- ============================================================================
-- 辰光 Agent 平台 · 关系型数据库初始化数据脚本
-- 文件名：init_data.sql
-- 目标数据库：MySQL 8.4（先执行 script.sql 建库建表）
-- ----------------------------------------------------------------------------
-- 内容：
--   1. RBAC：49 条权限码、4 个预置角色、3 个演示账号（admin/operator1/viewer1）
--   2. 业务演示数据：5 供应商 / 10 模型 / 4 Prompt / 3 知识库(4 文档 8 分段)
--      / 4 工具 / 4 Agent
--   3. 与根目录 init_data.py 的种子数据保持一致（演示密码均为 123456）。
-- 幂等性：权限/角色按 code upsert，并清理不在 49 条码表中的历史权限与悬空绑定；
--   预置角色绑定先清后插；演示业务数据 NOT EXISTS / INSERT IGNORE 去重，可重复执行。
--   用户自建角色及其有效权限绑定不受影响。
-- ============================================================================

SET NAMES utf8mb4;
USE `chenguang`;

START TRANSACTION;

-- ----------------------------------------------------------------------------
-- 1. 权限（49 条：43 强制校验 + 6 前端预留；禁止通配符）
-- ----------------------------------------------------------------------------
INSERT INTO `permissions` (`code`, `name`, `description`) VALUES
  ('agent:read', 'Agent查看', NULL),
  ('agent:create', 'Agent创建', NULL),
  ('agent:update', 'Agent编辑', NULL),
  ('agent:delete', 'Agent删除', NULL),
  ('agent:publish', 'Agent发布', NULL),
  ('knowledge:read', '知识库查看', NULL),
  ('knowledge:create', '知识库创建', NULL),
  ('knowledge:update', '知识库编辑', NULL),
  ('knowledge:delete', '知识库删除', NULL),
  ('knowledge:upload', '文档上传', NULL),
  ('knowledge:test', '检索测试', NULL),
  ('prompt:read', 'Prompt查看', NULL),
  ('prompt:create', 'Prompt创建', NULL),
  ('prompt:update', 'Prompt编辑', NULL),
  ('prompt:delete', 'Prompt删除', NULL),
  ('prompt:publish', 'Prompt发布', NULL),
  ('tool:read', '工具查看', NULL),
  ('tool:create', '工具注册', NULL),
  ('tool:update', '工具编辑', NULL),
  ('tool:delete', '工具删除', NULL),
  ('tool:execute', '工具测试', NULL),
  ('provider:read', '供应商查看', NULL),
  ('provider:create', '供应商创建', NULL),
  ('provider:update', '供应商编辑', NULL),
  ('provider:delete', '供应商删除', NULL),
  ('provider:test', '连接测试', NULL),
  ('model:read', '模型查看', NULL),
  ('model:create', '模型添加', NULL),
  ('model:update', '模型编辑', NULL),
  ('model:delete', '模型删除', NULL),
  ('user:read', '用户查看', NULL),
  ('user:create', '用户创建', NULL),
  ('user:delete', '用户删除', NULL),
  ('user:assign-role', '分配角色', NULL),
  ('role:read', '角色查看', NULL),
  ('role:create', '角色创建', NULL),
  ('role:update', '角色编辑', NULL),
  ('role:delete', '角色删除', NULL),
  ('role:assign-permission', '分配权限', NULL),
  ('permission:read', '权限查看', NULL),
  ('permission:create', '权限创建', NULL),
  ('permission:update', '权限编辑', NULL),
  ('permission:delete', '权限删除', NULL),
  ('analytics:read', '数据统计查看', NULL),
  ('conversation:read', '对话日志查看', NULL),
  ('system:apikey', 'API密钥管理', NULL),
  ('system:audit', '审计日志查看', NULL),
  ('system:alert', '告警规则管理', NULL),
  ('system:settings', '系统配置', NULL)
AS new
ON DUPLICATE KEY UPDATE `name` = new.`name`, `description` = new.`description`;

-- 清理不在 49 条码表中的历史权限（对应 init_data.py 与 PRD §2.5.6）
DELETE FROM `permissions` WHERE `code` NOT IN (
  'agent:read', 'agent:create', 'agent:update', 'agent:delete', 'agent:publish', 'knowledge:read',
  'knowledge:create', 'knowledge:update', 'knowledge:delete', 'knowledge:upload', 'knowledge:test', 'prompt:read',
  'prompt:create', 'prompt:update', 'prompt:delete', 'prompt:publish', 'tool:read', 'tool:create',
  'tool:update', 'tool:delete', 'tool:execute', 'provider:read', 'provider:create', 'provider:update',
  'provider:delete', 'provider:test', 'model:read', 'model:create', 'model:update', 'model:delete',
  'user:read', 'user:create', 'user:delete', 'user:assign-role', 'role:read', 'role:create',
  'role:update', 'role:delete', 'role:assign-permission', 'permission:read', 'permission:create', 'permission:update',
  'permission:delete', 'analytics:read', 'conversation:read', 'system:apikey', 'system:audit', 'system:alert',
  'system:settings'
);

-- 清理指向已不存在权限的悬空绑定（SQLite 无外键级联时尤其必要）
DELETE rp FROM `role_permissions` rp
LEFT JOIN `permissions` p ON p.`id` = rp.`permission_id`
WHERE p.`id` IS NULL;

-- ----------------------------------------------------------------------------
-- 2. 预置角色（4 个）
-- ----------------------------------------------------------------------------
INSERT INTO `roles` (`code`, `name`, `description`) VALUES
  ('super_admin', '超级管理员', '系统预置角色：超级管理员'),
  ('admin', '管理员', '系统预置角色：管理员'),
  ('operator', '运营人员', '系统预置角色：运营人员'),
  ('viewer', '只读人员', '系统预置角色：只读人员')
AS new
ON DUPLICATE KEY UPDATE `name` = new.`name`, `description` = new.`description`;

-- ----------------------------------------------------------------------------
-- 3. 角色-权限绑定（仅重置 4 个预置角色；自建角色绑定保留）
-- ----------------------------------------------------------------------------
DELETE rp FROM `role_permissions` rp
JOIN `roles` r ON r.`id` = rp.`role_id`
WHERE r.`code` IN ('super_admin', 'admin', 'operator', 'viewer');

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id` FROM `roles` r
CROSS JOIN `permissions` p
WHERE r.`code` = 'super_admin';
-- super_admin: 49 条权限
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id` FROM `roles` r
CROSS JOIN `permissions` p
WHERE r.`code` = 'admin';
-- admin: 49 条权限
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id` FROM `roles` r
JOIN `permissions` p ON p.`code` IN (
  'agent:create',
  'agent:publish',
  'agent:read',
  'agent:update',
  'analytics:read',
  'conversation:read',
  'knowledge:create',
  'knowledge:read',
  'knowledge:test',
  'knowledge:update',
  'knowledge:upload',
  'model:create',
  'model:read',
  'model:update',
  'prompt:create',
  'prompt:publish',
  'prompt:read',
  'prompt:update',
  'provider:create',
  'provider:read',
  'provider:test',
  'provider:update',
  'tool:create',
  'tool:execute',
  'tool:read',
  'tool:update'
) WHERE r.`code` = 'operator';
-- operator: 26 条权限
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id` FROM `roles` r
JOIN `permissions` p ON p.`code` IN (
  'agent:read',
  'analytics:read',
  'conversation:read',
  'knowledge:read',
  'model:read',
  'permission:read',
  'prompt:read',
  'provider:read',
  'role:read',
  'tool:read',
  'user:read'
) WHERE r.`code` = 'viewer';
-- viewer: 11 条权限

-- ----------------------------------------------------------------------------
-- 4. 演示账号（密码均为 123456，bcrypt 哈希）
-- ----------------------------------------------------------------------------
INSERT INTO `users` (`username`, `email`, `hashed_password`, `is_active`, `is_superuser`) VALUES
  ('admin', 'admin@example.com', '$2b$12$La0FwZdxUiuqC2M.d53JFuHAQb5rspAEx1aJWl6lHusCepDjgLyc2', 1, 1),
  ('operator1', 'operator1@example.com', '$2b$12$La0FwZdxUiuqC2M.d53JFuHAQb5rspAEx1aJWl6lHusCepDjgLyc2', 1, 0),
  ('viewer1', 'viewer1@example.com', '$2b$12$La0FwZdxUiuqC2M.d53JFuHAQb5rspAEx1aJWl6lHusCepDjgLyc2', 1, 0)
AS new
ON DUPLICATE KEY UPDATE `email` = new.`email`;

-- 与 init_data.py 对齐：admin 始终标记为超级管理员（不重置已有密码/启用状态）
UPDATE `users` SET `is_superuser` = 1 WHERE `username` = 'admin';

-- 用户-角色绑定：重置 3 个演示账号后重新绑定
DELETE ur FROM `user_roles` ur
JOIN `users` u ON u.`id` = ur.`user_id`
WHERE u.`username` IN ('admin', 'operator1', 'viewer1');
INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`)
SELECT u.`id`, r.`id` FROM `users` u JOIN `roles` r ON r.`code` = 'super_admin' WHERE u.`username` = 'admin';
INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`)
SELECT u.`id`, r.`id` FROM `users` u JOIN `roles` r ON r.`code` = 'operator' WHERE u.`username` = 'operator1';
INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`)
SELECT u.`id`, r.`id` FROM `users` u JOIN `roles` r ON r.`code` = 'viewer' WHERE u.`username` = 'viewer1';

-- 逃生通道：若库中不存在任何启用的超级管理员，则提升 admin
UPDATE `users`
SET `is_superuser` = 1, `is_active` = 1
WHERE `username` = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM (
      SELECT `id` FROM `users` WHERE `is_superuser` = 1 AND `is_active` = 1
    ) AS active_super
  );

-- ----------------------------------------------------------------------------
-- 5. 业务演示数据：供应商（5）
-- ----------------------------------------------------------------------------
INSERT INTO `model_providers` (`name`, `type`, `status`, `endpoint`, `api_key`, `description`)
SELECT 'OpenAI', 'openai', 'connected', 'https://api.openai.com/v1', 'sk-demo-openai-key', 'OpenAI 官方 API，支持 GPT-4o 等模型'
WHERE NOT EXISTS (SELECT 1 FROM `model_providers` WHERE `name` = 'OpenAI');

INSERT INTO `model_providers` (`name`, `type`, `status`, `endpoint`, `api_key`, `description`)
SELECT 'Anthropic', 'anthropic', 'connected', 'https://api.anthropic.com', 'sk-ant-demo-key', 'Anthropic Claude 系列模型'
WHERE NOT EXISTS (SELECT 1 FROM `model_providers` WHERE `name` = 'Anthropic');

INSERT INTO `model_providers` (`name`, `type`, `status`, `endpoint`, `api_key`, `description`)
SELECT '阿里云通义千问', 'aliyun', 'connected', 'https://dashscope.aliyuncs.com/compatible-mode/v1', 'sk-demo-aliyun-key', '阿里云通义千问大模型服务'
WHERE NOT EXISTS (SELECT 1 FROM `model_providers` WHERE `name` = '阿里云通义千问');

INSERT INTO `model_providers` (`name`, `type`, `status`, `endpoint`, `api_key`, `description`)
SELECT '智谱AI', 'custom', 'connected', 'https://open.bigmodel.cn/api/paas/v4', 'sk-demo-zhipu-key', '智谱 AI GLM 系列模型'
WHERE NOT EXISTS (SELECT 1 FROM `model_providers` WHERE `name` = '智谱AI');

INSERT INTO `model_providers` (`name`, `type`, `status`, `endpoint`, `api_key`, `description`)
SELECT 'DeepSeek', 'custom', 'connected', 'https://api.deepseek.com', 'sk-demo-deepseek-key', '深度求索 DeepSeek 大模型'
WHERE NOT EXISTS (SELECT 1 FROM `model_providers` WHERE `name` = 'DeepSeek');

-- ----------------------------------------------------------------------------
-- 6. 业务演示数据：模型（10）
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT 'GPT-4o', 'gpt-4o', p.`id`, 'function_call,vision,streaming', 128000, 'available', 5.0, 15.0, 'USD', 1, 'OpenAI 旗舰多模态模型，支持视觉与工具调用'
FROM `model_providers` p WHERE p.`name` = 'OpenAI';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT 'GPT-4o Mini', 'gpt-4o-mini', p.`id`, 'function_call,streaming', 128000, 'available', 0.15, 0.6, 'USD', 0, '轻量高效，适合日常对话与简单任务'
FROM `model_providers` p WHERE p.`name` = 'OpenAI';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT 'Claude 3.5 Sonnet', 'claude-3-5-sonnet-20241022', p.`id`, 'function_call,streaming', 200000, 'available', 3.0, 15.0, 'USD', 0, 'Anthropic 新一代主力模型，长上下文表现优秀'
FROM `model_providers` p WHERE p.`name` = 'Anthropic';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT 'Claude 3.5 Haiku', 'claude-3-5-haiku-20241022', p.`id`, 'streaming', 200000, 'available', 0.8, 4.0, 'USD', 0, 'Anthropic 轻量快速模型'
FROM `model_providers` p WHERE p.`name` = 'Anthropic';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT '通义千问 Qwen-Max', 'qwen-max', p.`id`, 'function_call,streaming', 32000, 'available', 0.8, 2.0, 'USD', 0, '阿里云旗舰推理模型'
FROM `model_providers` p WHERE p.`name` = '阿里云通义千问';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT '通义千问 Qwen-Plus', 'qwen-plus', p.`id`, 'function_call,streaming', 128000, 'available', 0.28, 0.92, 'USD', 0, '通义千问高性价比模型'
FROM `model_providers` p WHERE p.`name` = '阿里云通义千问';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT '智谱 GLM-4', 'glm-4', p.`id`, 'function_call,streaming', 128000, 'available', 1.0, 1.0, 'USD', 0, '智谱 AI 通用大模型'
FROM `model_providers` p WHERE p.`name` = '智谱AI';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT '智谱 GLM-4-Flash', 'glm-4-flash', p.`id`, 'streaming', 128000, 'available', 0.05, 0.05, 'USD', 0, '智谱免费轻量模型'
FROM `model_providers` p WHERE p.`name` = '智谱AI';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT 'DeepSeek Chat', 'deepseek-chat', p.`id`, 'function_call,streaming', 64000, 'available', 0.05, 0.28, 'USD', 0, 'DeepSeek 通用对话模型'
FROM `model_providers` p WHERE p.`name` = 'DeepSeek';

INSERT IGNORE INTO `models` (`name`, `model_id`, `provider_id`, `capabilities`, `context_length`, `status`, `input_price`, `output_price`, `currency`, `is_default`, `description`)
SELECT 'DeepSeek Coder', 'deepseek-coder', p.`id`, 'function_call,streaming', 128000, 'available', 0.14, 0.28, 'USD', 0, 'DeepSeek 代码生成专用模型'
FROM `model_providers` p WHERE p.`name` = 'DeepSeek';

-- ----------------------------------------------------------------------------
-- 7. 业务演示数据：Prompt（4）及初始版本（4）
-- ----------------------------------------------------------------------------
INSERT INTO `prompts` (`name`, `description`, `category`, `tags`, `content`, `variables`, `version`, `status`, `created_by`)
SELECT '智能客服助手', '通用智能客服系统提示词', 'customer_service', '["客服","问答","通用"]', '你是一位专业、耐心的智能客服助手。\n请遵循以下原则：\n1. 始终使用礼貌、友好的语气回复用户。\n2. 当不确定答案时，诚实告知并建议联系人工客服。\n3. 优先使用知识库中的信息回答，不要编造事实。\n4. 回复简洁明了，避免长篇大论。\n\n用户问题：{{question}}', '[{"name":"question","description":"用户提出的问题","type":"string"}]', 'v1.0', 'published', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `prompts` WHERE `name` = '智能客服助手');

INSERT INTO `prompt_versions` (`prompt_id`, `version`, `content`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT p.`id`, 'v1.0', p.`content`, '初始版本', 1, 'admin', NOW()
FROM `prompts` p
WHERE p.`name` = '智能客服助手'
  AND NOT EXISTS (SELECT 1 FROM `prompt_versions` pv WHERE pv.`prompt_id` = p.`id` AND pv.`version` = 'v1.0');

INSERT INTO `prompts` (`name`, `description`, `category`, `tags`, `content`, `variables`, `version`, `status`, `created_by`)
SELECT '代码审查专家', '对代码进行专业审查并给出改进建议', 'development', '["代码","审查","开发"]', '你是一位资深代码审查专家。请对以下代码进行审查：\n\n代码：\n```{{language}}\n{{code}}\n```\n\n请从以下维度分析：\n1. 正确性：是否存在逻辑错误或边界问题\n2. 性能：是否有可优化的空间\n3. 安全性：是否存在潜在安全隐患\n4. 可读性：命名、结构是否清晰\n5. 给出具体改进建议', '[{"name":"language","description":"编程语言","type":"string"},{"name":"code","description":"待审查的代码","type":"text"}]', 'v1.0', 'published', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `prompts` WHERE `name` = '代码审查专家');

INSERT INTO `prompt_versions` (`prompt_id`, `version`, `content`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT p.`id`, 'v1.0', p.`content`, '初始版本', 1, 'admin', NOW()
FROM `prompts` p
WHERE p.`name` = '代码审查专家'
  AND NOT EXISTS (SELECT 1 FROM `prompt_versions` pv WHERE pv.`prompt_id` = p.`id` AND pv.`version` = 'v1.0');

INSERT INTO `prompts` (`name`, `description`, `category`, `tags`, `content`, `variables`, `version`, `status`, `created_by`)
SELECT '文案润色助手', '润色和优化中文文案', 'writing', '["文案","润色","中文"]', '你是一位资深中文文案编辑。请对以下文案进行润色优化：\n\n原文：\n{{text}}\n\n要求：\n- 保持原意不变\n- 语言更流畅、专业\n- 突出核心卖点\n- 控制在 {{max_length}} 字以内', '[{"name":"text","description":"原始文案","type":"text"},{"name":"max_length","description":"最大字数","type":"number"}]', 'v1.0', 'published', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `prompts` WHERE `name` = '文案润色助手');

INSERT INTO `prompt_versions` (`prompt_id`, `version`, `content`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT p.`id`, 'v1.0', p.`content`, '初始版本', 1, 'admin', NOW()
FROM `prompts` p
WHERE p.`name` = '文案润色助手'
  AND NOT EXISTS (SELECT 1 FROM `prompt_versions` pv WHERE pv.`prompt_id` = p.`id` AND pv.`version` = 'v1.0');

INSERT INTO `prompts` (`name`, `description`, `category`, `tags`, `content`, `variables`, `version`, `status`, `created_by`)
SELECT '多语言翻译', '将文本翻译为指定语言', 'translation', '["翻译","多语言"]', '你是一位专业翻译。请将以下文本翻译为 {{target_language}}。\n要求：\n- 准确传达原意\n- 符合目标语言表达习惯\n- 保留专业术语\n\n原文：\n{{text}}', '[{"name":"target_language","description":"目标语言","type":"string"},{"name":"text","description":"待翻译文本","type":"text"}]', 'v1.0', 'draft', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `prompts` WHERE `name` = '多语言翻译');

INSERT INTO `prompt_versions` (`prompt_id`, `version`, `content`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT p.`id`, 'v1.0', p.`content`, '初始版本', 1, 'admin', NOW()
FROM `prompts` p
WHERE p.`name` = '多语言翻译'
  AND NOT EXISTS (SELECT 1 FROM `prompt_versions` pv WHERE pv.`prompt_id` = p.`id` AND pv.`version` = 'v1.0');

-- ----------------------------------------------------------------------------
-- 8. 业务演示数据：知识库（3）/ 文档（4）/ 分段（8）
-- ----------------------------------------------------------------------------
INSERT INTO `knowledge_bases` (`name`, `description`, `status`, `document_count`, `segment_count`, `embedding_model`, `chunk_method`, `chunk_size`, `chunk_overlap`, `retrieval_strategy`, `top_k`, `similarity_threshold`, `created_by`)
SELECT '产品帮助中心', '产品使用文档、常见问题与操作指南', 'ready', 2, 4, 'text-embedding-ada-002', 'paragraph', 500, 50, 'hybrid', 5, 0.7, 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `knowledge_bases` WHERE `name` = '产品帮助中心');

INSERT INTO `documents` (`knowledge_base_id`, `file_name`, `file_type`, `file_size`, `minio_path`, `status`, `segment_count`, `word_count`, `uploaded_by`, `processed_at`)
SELECT k.`id`, '快速入门指南.md', 'md', '4.2 KB', CONCAT(k.`id`, '/', '快速入门指南.md'), 'completed', 2, 320, 'admin', NOW()
FROM `knowledge_bases` k
WHERE k.`name` = '产品帮助中心'
  AND NOT EXISTS (SELECT 1 FROM `documents` d WHERE d.`knowledge_base_id` = k.`id` AND d.`file_name` = '快速入门指南.md');

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 1, '辰光Agent平台是一个一站式 AI Agent 管理平台，支持模型管理、Prompt 编排、知识库 RAG、工具调用和 Agent 版本发布。登录后，管理员可在左侧导航栏进入各模块。', 92, 46, 7
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '产品帮助中心' AND d.`file_name` = '快速入门指南.md'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 1);

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 2, '快速创建第一个 Agent：进入「Agent 管理」点击「新建」，填写名称、选择绑定模型和知识库，配置系统提示词后保存即可。发布版本后可在对话测试中体验效果。', 79, 39, 4
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '产品帮助中心' AND d.`file_name` = '快速入门指南.md'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 2);

INSERT INTO `documents` (`knowledge_base_id`, `file_name`, `file_type`, `file_size`, `minio_path`, `status`, `segment_count`, `word_count`, `uploaded_by`, `processed_at`)
SELECT k.`id`, '常见问题FAQ.md', 'md', '2.8 KB', CONCAT(k.`id`, '/', '常见问题FAQ.md'), 'completed', 2, 280, 'admin', NOW()
FROM `knowledge_bases` k
WHERE k.`name` = '产品帮助中心'
  AND NOT EXISTS (SELECT 1 FROM `documents` d WHERE d.`knowledge_base_id` = k.`id` AND d.`file_name` = '常见问题FAQ.md');

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 1, '如何重置密码？管理员可在「用户管理」中对指定用户执行重置密码操作，重置后密码为 123456，建议用户首次登录后修改。', 59, 29, 7
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '产品帮助中心' AND d.`file_name` = '常见问题FAQ.md'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 1);

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 2, '知识库支持哪些文件格式？目前支持 TXT、Markdown、PDF、DOCX、HTML、CSV 六种格式，单个文件建议不超过 10MB。', 68, 34, 4
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '产品帮助中心' AND d.`file_name` = '常见问题FAQ.md'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 2);

INSERT INTO `knowledge_bases` (`name`, `description`, `status`, `document_count`, `segment_count`, `embedding_model`, `chunk_method`, `chunk_size`, `chunk_overlap`, `retrieval_strategy`, `top_k`, `similarity_threshold`, `created_by`)
SELECT '公司规章制度', '公司内部制度、考勤、报销等规范文档', 'ready', 1, 2, 'text-embedding-ada-002', 'fixed', 500, 50, 'vector', 3, 0.75, 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `knowledge_bases` WHERE `name` = '公司规章制度');

INSERT INTO `documents` (`knowledge_base_id`, `file_name`, `file_type`, `file_size`, `minio_path`, `status`, `segment_count`, `word_count`, `uploaded_by`, `processed_at`)
SELECT k.`id`, '员工考勤制度.pdf', 'pdf', '156 KB', CONCAT(k.`id`, '/', '员工考勤制度.pdf'), 'completed', 2, 410, 'admin', NOW()
FROM `knowledge_bases` k
WHERE k.`name` = '公司规章制度'
  AND NOT EXISTS (SELECT 1 FROM `documents` d WHERE d.`knowledge_base_id` = k.`id` AND d.`file_name` = '员工考勤制度.pdf');

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 1, '公司实行标准工时制，工作日为周一至周五，上午 9:00 至下午 18:00，午休 12:00-13:30。迟到 30 分钟以内扣半天年假，超过 30 分钟计旷工半天。', 83, 41, 7
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '公司规章制度' AND d.`file_name` = '员工考勤制度.pdf'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 1);

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 2, '报销流程：员工在 OA 系统提交报销单，附发票原件照片，经部门主管审批后转交财务复核，一般 5 个工作日内到账。单次报销超过 5000 元需总监加签。', 75, 37, 4
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '公司规章制度' AND d.`file_name` = '员工考勤制度.pdf'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 2);

INSERT INTO `knowledge_bases` (`name`, `description`, `status`, `document_count`, `segment_count`, `embedding_model`, `chunk_method`, `chunk_size`, `chunk_overlap`, `retrieval_strategy`, `top_k`, `similarity_threshold`, `created_by`)
SELECT '技术知识库', '研发团队技术文档、架构设计与最佳实践', 'indexing', 1, 2, 'text-embedding-ada-002', 'sentence', 300, 30, 'hybrid', 5, 0.7, 'admin'
WHERE NOT EXISTS (SELECT 1 FROM `knowledge_bases` WHERE `name` = '技术知识库');

INSERT INTO `documents` (`knowledge_base_id`, `file_name`, `file_type`, `file_size`, `minio_path`, `status`, `segment_count`, `word_count`, `uploaded_by`, `processed_at`)
SELECT k.`id`, '后端架构设计.md', 'md', '6.5 KB', CONCAT(k.`id`, '/', '后端架构设计.md'), 'completed', 2, 580, 'admin', NOW()
FROM `knowledge_bases` k
WHERE k.`name` = '技术知识库'
  AND NOT EXISTS (SELECT 1 FROM `documents` d WHERE d.`knowledge_base_id` = k.`id` AND d.`file_name` = '后端架构设计.md');

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 1, '后端采用 FastAPI + SQLAlchemy 2.0 异步架构，按模块划分 model/schema/repository/service/api 五层结构。数据库支持 MySQL 8.4，缓存使用 Redis，对象存储使用 MinIO。', 122, 61, 7
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '技术知识库' AND d.`file_name` = '后端架构设计.md'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 1);

INSERT INTO `segments` (`knowledge_base_id`, `document_id`, `position`, `content`, `word_count`, `token_count`, `hit_count`)
SELECT d.`knowledge_base_id`, d.`id`, 2, '认证采用 JWT Bearer Token，登录态与验证码存储于 Redis。接口统一返回 ResponseSchema 结构 {code, message, data}，业务异常通过 BizException 抛出。', 109, 54, 4
FROM `documents` d
JOIN `knowledge_bases` k ON k.`id` = d.`knowledge_base_id`
WHERE k.`name` = '技术知识库' AND d.`file_name` = '后端架构设计.md'
  AND NOT EXISTS (SELECT 1 FROM `segments` s WHERE s.`document_id` = d.`id` AND s.`position` = 2);

-- ----------------------------------------------------------------------------
-- 9. 业务演示数据：工具（4）
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `tools` (`name`, `description`, `type`, `status`, `config`, `function_definition`, `call_count_7d`, `success_rate`, `avg_latency`, `created_by`) VALUES
  ('天气查询', '查询指定城市的实时天气信息', 'http_api', 'enabled', '{"method":"GET","url":"https://api.weather.example.com/current","headers":{"X-API-Key":"demo-key"}}', '{"name":"get_weather","description":"查询指定城市的天气","parameters":{"type":"object","properties":{"city":{"type":"string","description":"城市名称，如 北京"}},"required":["city"]}}', 128, 98.5, 230, 'admin'),
  ('网络搜索', '调用搜索引擎获取最新信息', 'http_api', 'enabled', '{"method":"POST","url":"https://api.search.example.com/v1/search"}', '{"name":"web_search","description":"搜索互联网信息","parameters":{"type":"object","properties":{"query":{"type":"string","description":"搜索关键词"},"num":{"type":"integer","description":"返回结果数","default":5}},"required":["query"]}}', 356, 95.2, 480, 'admin'),
  ('计算器', '执行数学表达式计算', 'builtin', 'enabled', '{"precision":10}', '{"name":"calculator","description":"计算数学表达式","parameters":{"type":"object","properties":{"expression":{"type":"string","description":"数学表达式，如 2+3*4"}},"required":["expression"]}}', 89, 99.8, 12, 'admin'),
  ('代码执行器', '在沙箱环境中执行 Python 代码并返回结果', 'builtin', 'disabled', '{"timeout":30,"memory_limit":"512M"}', '{"name":"run_code","description":"执行 Python 代码","parameters":{"type":"object","properties":{"code":{"type":"string","description":"Python 代码"}},"required":["code"]}}', 0, 0.0, 0, 'admin')
;

-- ----------------------------------------------------------------------------
-- 10. 业务演示数据：Agent（4）及初始版本（4）
-- ----------------------------------------------------------------------------
INSERT INTO `agents` (`name`, `description`, `type`, `status`, `model_id`, `config`, `success_rate`, `call_count_7d`, `version`, `created_by`)
SELECT '智能客服助手', '基于知识库的智能客服，回答产品使用问题', 'conversation', 'active', m.`id`, '{"system_prompt":"你是辰光Agent平台的智能客服助手，请基于知识库回答用户问题。","temperature":0.7,"max_tokens":2048,"knowledge_base":"产品帮助中心"}', 96.8, 1240, 'v1.2', 'admin'
FROM `models` m
WHERE m.`model_id` = 'gpt-4o'
  AND NOT EXISTS (SELECT 1 FROM `agents` WHERE `name` = '智能客服助手');

INSERT INTO `agent_versions` (`agent_id`, `version`, `config`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT a.`id`, a.`version`, a.`config`, '初始发布版本', 1, 'admin', NOW()
FROM `agents` a
WHERE a.`name` = '智能客服助手'
  AND NOT EXISTS (SELECT 1 FROM `agent_versions` av WHERE av.`agent_id` = a.`id` AND av.`version` = a.`version`);

INSERT INTO `agents` (`name`, `description`, `type`, `status`, `model_id`, `config`, `success_rate`, `call_count_7d`, `version`, `created_by`)
SELECT '代码审查助手', '自动审查代码质量并给出改进建议', 'analysis', 'active', m.`id`, '{"system_prompt":"你是资深代码审查专家，从正确性、性能、安全、可读性维度审查代码。","temperature":0.3,"max_tokens":4096}', 92.3, 568, 'v1.0', 'admin'
FROM `models` m
WHERE m.`model_id` = 'deepseek-chat'
  AND NOT EXISTS (SELECT 1 FROM `agents` WHERE `name` = '代码审查助手');

INSERT INTO `agent_versions` (`agent_id`, `version`, `config`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT a.`id`, a.`version`, a.`config`, '初始发布版本', 1, 'admin', NOW()
FROM `agents` a
WHERE a.`name` = '代码审查助手'
  AND NOT EXISTS (SELECT 1 FROM `agent_versions` av WHERE av.`agent_id` = a.`id` AND av.`version` = a.`version`);

INSERT INTO `agents` (`name`, `description`, `type`, `status`, `model_id`, `config`, `success_rate`, `call_count_7d`, `version`, `created_by`)
SELECT '营销文案生成器', '根据产品信息生成营销推广文案', 'creative', 'active', m.`id`, '{"system_prompt":"你是资深营销文案编辑，擅长撰写吸引人的产品推广文案。","temperature":0.9,"max_tokens":1500}', 88.5, 320, 'v1.1', 'admin'
FROM `models` m
WHERE m.`model_id` = 'qwen-plus'
  AND NOT EXISTS (SELECT 1 FROM `agents` WHERE `name` = '营销文案生成器');

INSERT INTO `agent_versions` (`agent_id`, `version`, `config`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT a.`id`, a.`version`, a.`config`, '初始发布版本', 1, 'admin', NOW()
FROM `agents` a
WHERE a.`name` = '营销文案生成器'
  AND NOT EXISTS (SELECT 1 FROM `agent_versions` av WHERE av.`agent_id` = a.`id` AND av.`version` = a.`version`);

INSERT INTO `agents` (`name`, `description`, `type`, `status`, `model_id`, `config`, `success_rate`, `call_count_7d`, `version`, `created_by`)
SELECT '数据分析助手', '帮助分析数据并生成可视化报告建议', 'analysis', 'draft', m.`id`, '{"system_prompt":"你是数据分析专家，能够解读数据并给出业务洞察。","temperature":0.5,"max_tokens":3000}', 0.0, 0, 'v0.1', 'admin'
FROM `models` m
WHERE m.`model_id` = 'claude-3-5-sonnet-20241022'
  AND NOT EXISTS (SELECT 1 FROM `agents` WHERE `name` = '数据分析助手');

INSERT INTO `agent_versions` (`agent_id`, `version`, `config`, `changelog`, `is_current`, `published_by`, `published_at`)
SELECT a.`id`, a.`version`, a.`config`, '初始发布版本', 1, 'admin', NOW()
FROM `agents` a
WHERE a.`name` = '数据分析助手'
  AND NOT EXISTS (SELECT 1 FROM `agent_versions` av WHERE av.`agent_id` = a.`id` AND av.`version` = a.`version`);

COMMIT;

-- ----------------------------------------------------------------------------
-- 初始化完成。演示账号：admin / operator1 / viewer1，密码均为 123456。
-- 说明：业务统计字段（success_rate、call_count_7d、hit_count 等）为演示值。
-- ----------------------------------------------------------------------------
