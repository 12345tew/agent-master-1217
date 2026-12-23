import pytest
from src.core.permission_codes import (
    PERMISSION_CODES, ENFORCED_CODES, RESERVED_CODES,
    PRESET_ROLE_CODES, ACTION_WORDS, role_permission_template,
)


def test_total_code_count():
    assert len(PERMISSION_CODES) == 50
    assert len(ENFORCED_CODES) == 44
    assert len(RESERVED_CODES) == 6
    assert len(ENFORCED_CODES) + len(RESERVED_CODES) == 50


def test_assistant_use_code_exists():
    assert "assistant:execute" in ENFORCED_CODES
    assert PERMISSION_CODES["assistant:execute"] == "智能助手使用"


def test_no_wildcards():
    assert not [c for c in PERMISSION_CODES if "*" in c]


def test_format_is_module_action():
    for code in PERMISSION_CODES:
        module, _, action = code.partition(":")
        assert module and action, f"{code} 不符合 模块:动作 格式"


def test_enforced_codes_use_a_verb_from_the_closed_action_set():
    # 动词表约束只作用于强制校验码：它们一一对应真实端点，动作词必须统一。
    # 预留码（6 条）命名的是一个「菜单/页面」而非一次操作，故豁免动词检查，
    # 沿用 spec 附录 A.2 的字面拼写。
    for code in ENFORCED_CODES:
        action = code.partition(":")[2]
        assert action in ACTION_WORDS, f"{code} 的动作词 {action} 不在允许集合内"


def test_reserved_codes_are_known_exemptions():
    # 显式记录豁免项，避免日后被误当作遗漏
    noun_shaped = {c for c in RESERVED_CODES if c.partition(":")[2] not in ACTION_WORDS}
    assert noun_shaped == {"system:apikey", "system:audit", "system:alert", "system:settings"}


def test_codes_are_lowercase():
    for code in PERMISSION_CODES:
        assert code == code.lower()


def test_enforced_and_reserved_are_disjoint():
    assert not (set(ENFORCED_CODES) & set(RESERVED_CODES))
    assert set(ENFORCED_CODES) | set(RESERVED_CODES) == set(PERMISSION_CODES)


def test_every_role_template_only_uses_known_codes():
    for role_code in PRESET_ROLE_CODES:
        unknown = role_permission_template(role_code) - set(PERMISSION_CODES)
        assert not unknown, f"{role_code} 引用了未知权限码: {unknown}"


def test_operator_has_no_delete():
    assert not [c for c in role_permission_template("operator") if c.endswith(":delete")]


def test_operator_has_no_system_write():
    op = role_permission_template("operator")
    assert not [c for c in op if c.startswith(("user:", "role:", "permission:", "system:"))]


def test_viewer_is_read_only():
    assert all(c.endswith(":read") for c in role_permission_template("viewer"))


def test_admin_has_everything():
    assert role_permission_template("admin") == set(PERMISSION_CODES)


def test_super_admin_has_everything():
    assert role_permission_template("super_admin") == set(PERMISSION_CODES)


def test_preset_roles_are_the_four_from_spec():
    assert set(PRESET_ROLE_CODES) == {"super_admin", "admin", "operator", "viewer"}
