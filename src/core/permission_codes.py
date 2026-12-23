"""权限码常量表 —— 全平台 RBAC 的唯一事实来源。

对应文档：docs/prd/PROJECT_SPEC_V2.md 附录 A（权限码全表）与附录 B（预置角色模板）。
权限码格式为 `模块:动作`，禁止通配符；一个端点恰好绑定一个权限码。
"""

# 允许的动作词（封闭集合）。任何新权限码的动作必须在此集合内。
ACTION_WORDS: frozenset[str] = frozenset({
    "read",               # 查询列表与详情
    "create",             # 新建
    "update",             # 修改（含启用/禁用这类状态变更）
    "delete",             # 删除（含批量、级联）
    "publish",            # 版本发布、回滚、上线/下线这类生命周期变更
    "execute",            # 触发一次执行（如测试工具）
    "upload",             # 上传文件、重试处理
    "test",               # 连通性/效果测试
    "assign-role",        # 给用户分配角色
    "assign-permission",  # 给角色分配权限
})

# 强制校验的权限码：每个都对应真实端点，43 条
ENFORCED_CODES: frozenset[str] = frozenset({
    # Agent（/api/v1/agents）
    "agent:read", "agent:create", "agent:update", "agent:delete", "agent:publish",
    # 知识库（/api/v1/knowledge-bases）
    "knowledge:read", "knowledge:create", "knowledge:update", "knowledge:delete",
    "knowledge:upload", "knowledge:test",
    # Prompt（/api/v1/prompts）
    "prompt:read", "prompt:create", "prompt:update", "prompt:delete", "prompt:publish",
    # 工具（/api/v1/tools）
    "tool:read", "tool:create", "tool:update", "tool:delete", "tool:execute",
    # 供应商（/api/v1/providers）
    "provider:read", "provider:create", "provider:update", "provider:delete", "provider:test",
    # 模型（/api/v1/models）
    "model:read", "model:create", "model:update", "model:delete",
    # 用户（/api/v1/users）
    "user:read", "user:create", "user:delete", "user:assign-role",
    # 角色（/api/v1/roles）
    "role:read", "role:create", "role:update", "role:delete", "role:assign-permission",
    # 权限（/api/v1/permissions）
    "permission:read", "permission:create", "permission:update", "permission:delete",
    # 智能助手（/api/v1/assistant）
    "assistant:execute",
})

# 前端预留的权限码：后端暂未实现对应模块，仅用于菜单/页面显隐，6 条
RESERVED_CODES: frozenset[str] = frozenset({
    "analytics:read",
    "conversation:read",
    "system:apikey",
    "system:audit",
    "system:alert",
    "system:settings",
})

# 权限码 -> 中文名称，共 49 条。顺序按模块分组，便于角色管理页展示。
PERMISSION_CODES: dict[str, str] = {
    "agent:read": "Agent查看",
    "agent:create": "Agent创建",
    "agent:update": "Agent编辑",
    "agent:delete": "Agent删除",
    "agent:publish": "Agent发布",
    "knowledge:read": "知识库查看",
    "knowledge:create": "知识库创建",
    "knowledge:update": "知识库编辑",
    "knowledge:delete": "知识库删除",
    "knowledge:upload": "文档上传",
    "knowledge:test": "检索测试",
    "prompt:read": "Prompt查看",
    "prompt:create": "Prompt创建",
    "prompt:update": "Prompt编辑",
    "prompt:delete": "Prompt删除",
    "prompt:publish": "Prompt发布",
    "tool:read": "工具查看",
    "tool:create": "工具注册",
    "tool:update": "工具编辑",
    "tool:delete": "工具删除",
    "tool:execute": "工具测试",
    "provider:read": "供应商查看",
    "provider:create": "供应商创建",
    "provider:update": "供应商编辑",
    "provider:delete": "供应商删除",
    "provider:test": "连接测试",
    "model:read": "模型查看",
    "model:create": "模型添加",
    "model:update": "模型编辑",
    "model:delete": "模型删除",
    "user:read": "用户查看",
    "user:create": "用户创建",
    "user:delete": "用户删除",
    "user:assign-role": "分配角色",
    "role:read": "角色查看",
    "role:create": "角色创建",
    "role:update": "角色编辑",
    "role:delete": "角色删除",
    "role:assign-permission": "分配权限",
    "permission:read": "权限查看",
    "permission:create": "权限创建",
    "permission:update": "权限编辑",
    "permission:delete": "权限删除",
    "analytics:read": "数据统计查看",
    "conversation:read": "对话日志查看",
    "system:apikey": "API密钥管理",
    "system:audit": "审计日志查看",
    "system:alert": "告警规则管理",
    "system:settings": "系统配置",
    "assistant:execute": "智能助手使用",
}

# 预置角色（附录 B）。super_admin 的实际能力来自 User.is_superuser，此处绑定权限仅用于展示一致。
PRESET_ROLE_CODES: dict[str, str] = {
    "super_admin": "超级管理员",
    "admin": "管理员",
    "operator": "运营人员",
    "viewer": "只读人员",
}

# 运营人员可用的写操作动作（不含 delete）
_OPERATOR_WRITE_ACTIONS = frozenset({
    "create", "update", "publish", "execute", "upload", "test",
})

# 运营人员完全不可触碰的模块前缀（系统管理域）
_OPERATOR_FORBIDDEN_MODULES = ("user:", "role:", "permission:", "system:")


def _action_of(code: str) -> str:
    return code.partition(":")[2]


def role_permission_template(role_code: str) -> set[str]:
    """返回预置角色应拥有的权限码集合（附录 B 的角色模板）。"""
    if role_code not in PRESET_ROLE_CODES:
        raise KeyError(f"未知的预置角色: {role_code}")

    all_codes = set(PERMISSION_CODES)

    if role_code in ("super_admin", "admin"):
        return all_codes

    if role_code == "viewer":
        return {c for c in all_codes if _action_of(c) == "read"}

    # operator：业务模块的增改查，不含删除，不含系统管理域
    return {
        c for c in all_codes
        if not c.startswith(_OPERATOR_FORBIDDEN_MODULES)
        and _action_of(c) in (_OPERATOR_WRITE_ACTIONS | {"read"})
    }
