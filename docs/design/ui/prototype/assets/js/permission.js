/* ==========================================================================
   辰光 Agent · 原型权限层（JS 模拟后端 has()）
   对齐 PROJECT_SPEC_V2 附录 A（49 条权限码）与附录 B（预置角色模板），
   以及 src/core/permission_codes.py 的 role_permission_template()。
   ========================================================================== */
window.CG = window.CG || {};

/* --- 权限码 -> 中文名称（49 条，取自 mock 数据，保证单一事实来源） ------ */
CG.PERMISSIONS = (CG.data.permissions || []).reduce(function (acc, p) {
  acc[p.code] = p.name;
  return acc;
}, {});

CG.ALL_CODES = Object.keys(CG.PERMISSIONS);

/* --- 角色模板计算（与后端同一规则，避免原型与实现对不上） -------------- */
(function () {
  var FORBIDDEN = ['user:', 'role:', 'permission:', 'system:'];
  var OP_ACTIONS = ['read', 'create', 'update', 'publish', 'execute', 'upload', 'test'];
  var action = function (c) { return c.split(':')[1]; };

  var operatorCodes = CG.ALL_CODES.filter(function (c) {
    var forbidden = FORBIDDEN.some(function (p) { return c.indexOf(p) === 0; });
    return !forbidden && OP_ACTIONS.indexOf(action(c)) >= 0;
  });
  var viewerCodes = CG.ALL_CODES.filter(function (c) { return action(c) === 'read'; });

  CG.ROLE_TEMPLATES = {
    super_admin: CG.ALL_CODES.slice(),
    admin: CG.ALL_CODES.slice(),
    operator: operatorCodes,
    viewer: viewerCodes
  };
})();

/* --- 演示视角（对应附录 B 的三个演示账号） ----------------------------- */
CG.ROLES = [
  { id: 'admin',     label: '超级管理员', account: 'admin',     roleName: 'super_admin', superuser: true,
    note: 'admin · is_superuser=true，绕过全部校验' },
  { id: 'operator1', label: '运营人员',   account: 'operator1', roleName: 'operator',    superuser: false,
    note: 'operator1 · 能改不能删，不触碰系统管理' },
  { id: 'viewer1',   label: '只读人员',   account: 'viewer1',   roleName: 'viewer',      superuser: false,
    note: 'viewer1 · 仅查看，用于菜单过滤演示' }
];

CG.ROLE_STORAGE_KEY = 'cg.prototype.role';

CG.roleId = function () {
  var id = null;
  try { id = localStorage.getItem(CG.ROLE_STORAGE_KEY); } catch (e) { /* file:// 下忽略 */ }
  var ok = CG.ROLES.some(function (r) { return r.id === id; });
  return ok ? id : 'admin';
};

CG.role = function () {
  var id = CG.roleId();
  return CG.ROLES.filter(function (r) { return r.id === id; })[0];
};

CG.setRole = function (id) {
  try { localStorage.setItem(CG.ROLE_STORAGE_KEY, id); } catch (e) { /* 忽略 */ }
};

CG.user = function () {
  var r = CG.role();
  return {
    name: r.account,
    email: r.account + '@example.com',
    initial: r.label.charAt(0),
    roleLabel: r.label
  };
};

/** 有效权限集：超管返回全部权限码（对应 §2.5.3 第 3b 条的超管契约） */
CG.permissions = function () {
  var r = CG.role();
  if (r.superuser) return CG.ALL_CODES.slice();
  return CG.ROLE_TEMPLATES[r.roleName] || [];
};

CG.isSuperuser = function () { return !!CG.role().superuser; };

/** 权限判定：超管短路，否则查集合 —— 与前端 PermissionContext.has() 一致 */
CG.has = function (code) {
  if (!code) return true;
  if (CG.isSuperuser()) return true;
  return CG.permissions().indexOf(code) >= 0;
};
