/* ==========================================================================
   辰光 Agent · 页面渲染器（静态骨架，数据由 mock-data.js 提供）
   每个渲染器只负责填充页面骨架中预留的容器：
     #page-kpi / #page-body / #page-extra / #page-tabs
   ========================================================================== */
window.CG = window.CG || {};

/* --- 通用片段 ---------------------------------------------------------- */
CG.kpiBand = function (items) {
  const n = Math.min(items.length, 4);
  return '<div class="metric-band" style="--n:' + n + '">' + items.map(function (m) {
    return '<div class="metric" style="--accent-bar:' + (m.accent || 'var(--azure)') + '">' +
      '<div class="metric-label">' + CG.esc(m.label) + '</div>' +
      '<div class="metric-value">' + m.value + (m.unit ? '<span class="unit">' + CG.esc(m.unit) + '</span>' : '') + '</div>' +
      '<div class="metric-foot">' +
        (m.dir ? CG.trendIco(m.dir) + '<span>' + CG.esc(m.delta || '') + '</span>' : '<span>' + CG.esc(m.delta || '') + '</span>') +
        (m.note ? '<span class="u-c-ink-4">· ' + CG.esc(m.note) + '</span>' : '') +
      '</div></div>';
  }).join('') + '</div>';
};

CG.pageBody = function () { return document.getElementById('page-body'); };
CG.extra = function () { return document.getElementById('page-extra'); };
CG.kpi = function () { return document.getElementById('page-kpi'); };

CG.fill = function (target, html) {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (el) el.innerHTML = html;
};

CG.titleCell = function (title, sub, extra) {
  return '<div class="cell-stack"><span class="cell-title">' + CG.esc(title) + (extra || '') + '</span>' +
    (sub ? '<span class="cell-sub">' + CG.esc(sub) + '</span>' : '') + '</div>';
};

CG.card = function (title, body, opts) {
  opts = opts || {};
  return '<section class="card' + (opts.cls ? ' ' + opts.cls : '') + '">' +
    (title ? '<div class="card-head"><div><div class="card-title">' + CG.esc(title) + '</div>' +
      (opts.sub ? '<div class="card-sub">' + CG.esc(opts.sub) + '</div>' : '') + '</div>' +
      '<span class="spacer"></span>' + (opts.actions || '') + '</div>' : '') +
    '<div class="card-body' + (opts.flush ? ' flush' : '') + '">' + body + '</div>' +
    (opts.foot || '') + '</section>';
};

CG.pager = function () { return '<div class="pager"></div>'; };

CG.analyticsNav = function (active) {
  const tab = function (key, label, href) {
    return '<a class="tab' + (key === active ? ' is-on' : '') + '" href="' + href + '">' + label + '</a>';
  };
  return '<div class="card u-mb-16"><div class="u-px-18"><div class="tabs u-m-0">' +
    tab('usage', '用量统计', 'analytics-usage.html') +
    tab('costs', '费用分析', 'analytics-costs.html') +
    tab('evaluation', '效果评估', 'analytics-evaluation.html') +
    '</div></div></div>';
};

CG.modal = function (id, opts) {
  return '<div class="modal-backdrop" id="' + id + '" hidden><div class="modal' + (opts.cls ? ' ' + opts.cls : '') + '">' +
    '<div class="modal-head"><div><div class="modal-title">' + CG.esc(opts.title) + '</div>' +
    (opts.desc ? '<div class="modal-desc">' + opts.desc + '</div>' : '') + '</div>' +
    '<span class="spacer"></span><button class="modal-x" data-modal-close>' + CG.icon('x') + '</button></div>' +
    '<div class="modal-body">' + opts.body + '</div>' +
    (opts.foot ? '<div class="modal-foot">' + opts.foot + '</div>' : '') +
    '</div></div>';
};

CG.searchBox = function (placeholder, extra) {
  return '<label class="search">' + CG.icon('search') +
    '<input type="text" data-search placeholder="' + CG.esc(placeholder) + '">' + (extra || '') + '</label>';
};

/* ==========================================================================
   1. 仪表盘
   ========================================================================== */
CG.register('dashboard', function () {
  const d = CG.data.dashboard;
  CG.fill('page-kpi', CG.kpiBand(d.kpi));

  const rank = d.rank.map(function (r, i) {
    const max = d.rank[0].calls;
    return '<div class="hbar-row u-gtc-rank u-py-9">' +
      '<span class="truncate u-c-ink u-fw-540">' + CG.esc(r.name) + '</span>' +
      '<span class="bar"><i class="u-w-var" style="--w:' + Math.round((r.calls / max) * 100) + '%"></i></span>' +
      '<span class="pct mono u-ta-right u-fs-xs">' + CG.num(r.calls) + '</span>' +
      '</div>';
  }).join('');

  const alerts = d.alerts.map(function (a) {
    const tone = a.level === 'danger' ? 'is-rust' : a.level === 'warning' ? 'is-warn' : '';
    const ico = a.level === 'info' ? 'info' : 'alert';
    return '<div class="callout ' + tone + ' u-mb-9">' + CG.icon(ico) +
      '<div class="u-minw-0"><strong>' + CG.esc(a.title) + '</strong>' +
      '<div class="mono u-fs-xs u-c-ink-3 u-mt-2">' +
      CG.esc(a.source) + ' · ' + CG.esc(a.code) + '</div></div></div>';
  }).join('');

  const usage = d.usage.map(function (u) {
    return '<div class="progress-row"><span class="u-c-ink-2">' + CG.esc(u.name) + '</span>' +
      '<span class="bar"><i class="u-w-var ' + u.tone + '" style="--w:' + u.used + '%"></i></span>' +
      '<span class="pct">' + u.used + '%</span>' +
      '<div class="u-gc-2-4 u-fs-xs u-c-ink-3 u-mt-n4">' + CG.esc(u.total) + '</div></div>';
  }).join('');

  CG.fill('page-body',
    '<div class="grid grid-2-1 u-mb-16">' +
      CG.card('平台吞吐 · 今日 24 小时', CG.areaChart(d.throughput), {
        sub: '单位：调用次数 / 小时',
        actions: '<div class="segmented" data-seg><button class="is-on" data-seg-note="今日视图已切换（静态模拟数据）">今日</button><button data-seg-note="近 7 天视图已切换（静态模拟数据）">近 7 天</button><button data-seg-note="近 30 天视图已切换（静态模拟数据）">近 30 天</button></div>'
      }).replace('<div class="card-body">', '<div class="card-body u-pad-12-14-4">') +
      CG.card('Agent 调用排行（近 7 天）', rank, { sub: '按调用量降序' }) +
    '</div>' +
    '<div class="grid grid-2 u-mb-16">' +
      CG.card('模型调用占比', '<div class="donut-wrap">' + CG.donut(d.modelShare) + CG.legend(d.modelShare) + '</div>',
        { sub: '按 Token 消耗拆分' }) +
      CG.card('资源用量', usage, { sub: '配额与预算的实时占用' }) +
    '</div>' +
    CG.card('最近告警', alerts, {
      sub: '近 24 小时',
      actions: '<a class="link-act" href="system-alerts.html">查看全部</a>'
    })
  );
});

/* ==========================================================================
   2. Agent 列表
   ========================================================================== */
CG.register('agents', function () {
  const D = CG.data;
  const rows = D.agents.map(function (a) {
    const running = a.status === 'active';
    return '<tr data-row data-search="' + CG.esc(a.name + ' ' + a.desc + ' ' + D.agentTypes[a.type]) + '" data-status="' + a.status + '">' +      '<td>' + CG.titleCell(a.name, a.desc) + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(D.agentTypes[a.type] || a.type) + '</span></td>' +
      '<td>' + CG.statusBadge(D.agentStatus, a.status) + '</td>' +
      '<td class="col-num">' + a.successRate.toFixed(1) + '%</td>' +
      '<td class="col-num">' + (a.calls7d ? CG.num(a.calls7d) : '—') + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(a.version) + '</span></td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="icon-act is-primary" title="' + (running ? '停止' : '启动') + '" data-perm="agent:publish" ' +
          'data-demo-submit="' + (running ? '已停止 Agent' : '已启动 Agent') + '">' +
          CG.icon(running ? 'pause' : 'play') + '</button>' +
        '<a class="icon-act" href="agent-detail.html" title="查看">' + CG.icon('eye') + '</a>' +
        '<button class="icon-act" title="编辑" data-perm="agent:update" data-demo-submit="打开编辑表单">' + CG.icon('pencil') + '</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="agent:delete" data-del="' + CG.esc(a.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: 'Agent 总数', value: '8', unit: '个', delta: '+1', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '运行中', value: '5', unit: '个', delta: '62.5%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '异常', value: '1', unit: '个', delta: '+1', dir: 'down', note: '需处理', accent: 'var(--rust)' },
    { label: '7 日调用量', value: '38,902', unit: '次', delta: '+12.5%', dir: 'up', note: '较上周期', accent: 'var(--violet)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace(
    '<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索 Agent 名称、描述、类型…') +
        '<select class="select-sm" data-status-filter>' +
          '<option value="*">全部状态</option>' +
          '<option value="active">运行中</option><option value="inactive">已停止</option>' +
          '<option value="draft">草稿</option><option value="error">异常</option>' +
        '</select><span class="spacer"></span>' +
        '<span class="section-note">共 <strong data-count>0</strong> 个 Agent</span>' +
        '<button class="btn btn-primary" data-perm="agent:create" data-demo-submit="打开新建 Agent 表单">' + CG.icon('plus') + '新建 Agent</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>名称</th><th>类型</th><th>状态</th><th class="col-num">成功率</th>' +
        '<th class="col-num">调用量(7天)</th><th>版本</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      CG.pager() +
    '</div>'
  ));
});

/* ==========================================================================
   3. 模型管理
   ========================================================================== */
CG.register('models', function () {
  const D = CG.data;
  const rows = D.models.map(function (m) {
    const caps = m.capabilities.map(function (c) {
      return '<span class="badge-outline">' + CG.esc(D.capabilityLabels[c] || c) + '</span>';
    }).join(' ');
    return '<tr data-row data-search="' + CG.esc(m.name + ' ' + m.modelId + ' ' + m.provider) + '" data-status="' + m.status + '">' +
      '<td>' + CG.titleCell(m.name, m.desc, m.isDefault ? ' <span class="badge badge-info">默认</span>' : '') + '</td>' +
      '<td><span class="cell-mono">' + CG.esc(m.modelId) + '</span></td>' +
      '<td>' + CG.esc(m.provider) + '</td>' +
      '<td><div class="row-wrap">' + caps + '</div></td>' +
      '<td class="col-num">' + CG.num(m.contextLength) + '</td>' +
      '<td class="cell-mono">$' + m.inputPrice + ' / $' + m.outputPrice + '<div class="u-c-ink-3">每 ' + CG.esc(m.currency) + '</div></td>' +
      '<td>' + CG.statusBadge(D.modelStatus, m.status) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="icon-act is-primary" title="测试" data-demo-submit="模型测试通过：' + CG.esc(m.name) + ' 响应 412ms">' + CG.icon('chat') + '</button>' +
        '<button class="icon-act" title="编辑" data-perm="model:update" data-demo-submit="打开模型编辑表单">' + CG.icon('pencil') + '</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="model:delete" data-del="' + CG.esc(m.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '模型总数', value: '7', unit: '个', delta: '+1', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '可用模型', value: '5', unit: '个', delta: '71.4%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '供应商', value: '5', unit: '家', delta: '1 家异常', dir: 'down', note: '本地推理集群', accent: 'var(--amber)' },
    { label: '本月模型费用', value: '¥15,860', unit: '', delta: '+6.4%', dir: 'up', note: '较上月', accent: 'var(--violet)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索模型名称、Model ID、供应商…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="available">可用</option><option value="rate_limited">限流中</option><option value="unavailable">不可用</option></select>' +
        '<span class="spacer"></span>' +
        '<a class="btn btn-default" href="providers.html">' + CG.icon('cpu') + '供应商管理</a>' +
        '<button class="btn btn-primary" data-perm="model:create" data-demo-submit="打开添加模型表单">' + CG.icon('plus') + '添加模型</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>模型名称</th><th>Model ID</th><th>供应商</th><th>能力</th>' +
        '<th class="col-num">上下文长度</th><th>价格(输入/输出)</th><th>状态</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   4. 供应商
   ========================================================================== */
CG.register('providers', function () {
  const D = CG.data;
  const rows = D.providers.map(function (p) {
    return '<tr data-row data-search="' + CG.esc(p.name + ' ' + p.type + ' ' + p.endpoint) + '" data-status="' + p.status + '">' +
      '<td>' + CG.titleCell(p.name, p.desc) + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(D.providerTypes[p.type] || p.type) + '</span></td>' +
      '<td><span class="cell-mono truncate u-maxw-280 u-block">' + CG.esc(p.endpoint) + '</span></td>' +
      '<td class="col-num">' + p.modelCount + '</td>' +
      '<td>' + CG.statusBadge(D.providerStatus, p.status) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="icon-act is-primary" title="连接测试" data-perm="provider:test" data-demo-submit="连接测试：' + CG.esc(p.name) + ' 正常，延迟 184ms">' + CG.icon('zap') + '</button>' +
        '<button class="icon-act" title="编辑" data-perm="provider:update" data-demo-submit="打开供应商编辑表单">' + CG.icon('pencil') + '</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="provider:delete" data-del="' + CG.esc(p.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '供应商总数', value: '5', unit: '家', delta: '+1', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '已连接', value: '3', unit: '家', delta: '60%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '关联模型', value: '7', unit: '个', delta: '+1', dir: 'up', note: '本周期', accent: 'var(--violet)' },
    { label: '异常供应商', value: '1', unit: '家', delta: '需处理', dir: 'down', note: '本地推理集群', accent: 'var(--rust)' }
  ]));

  CG.fill('page-body',
    '<div class="u-mb-16">' + CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
      '<div class="card-body flush">' +
        '<div class="toolbar">' + CG.searchBox('搜索供应商名称、端点…') +
          '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
          '<option value="connected">已连接</option><option value="disconnected">未连接</option><option value="error">错误</option></select>' +
          '<span class="spacer"></span>' +
          '<button class="btn btn-primary" data-perm="provider:create" data-demo-submit="打开新增供应商表单">' + CG.icon('plus') + '新增供应商</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>供应商名称</th><th>类型</th><th>API 端点</th><th class="col-num">模型数量</th><th>状态</th><th class="col-act">操作</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>') + '</div>' +
    '<div data-perm="provider:create">' + CG.card('新增供应商', '<div class="field-grid">' +
      '<div class="field"><label class="field-label">供应商名称 <span class="req">*</span></label><input class="input" placeholder="如：OpenAI"></div>' +
      '<div class="field"><label class="field-label">类型 <span class="req">*</span></label><select class="select-sm u-w-full">' +
        Object.keys(D.providerTypes).map(function (t) { return '<option>' + CG.esc(D.providerTypes[t]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field field-full"><label class="field-label">API 端点 <span class="req">*</span></label>' +
        '<input class="input" placeholder="https://api.openai.com/v1"></div>' +
      '<div class="field"><label class="field-label">API Key</label>' +
        '<input class="input" type="password" placeholder="输入供应商 API Key"></div>' +
      '<div class="field"><label class="field-label">描述</label><input class="input" placeholder="用途说明"></div>' +
    '</div>', {
      sub: '端点与密钥仅用于演示，不会发起真实请求',
      actions: '<button class="btn btn-default btn-sm" data-demo-submit="已取消新增">取消</button><button class="btn btn-primary btn-sm" data-demo-submit="已保存供应商">保存</button>'
    }) + '</div>');
});

/* ==========================================================================
   5. Prompt 管理
   ========================================================================== */
CG.register('prompts', function () {
  const D = CG.data;
  const rows = D.prompts.map(function (p) {
    const tags = p.tags.slice(0, 3).map(function (t) {
      return '<span class="chip">' + CG.esc(t) + '</span>';
    }).join(' ');
    const publishBtn = p.status === 'draft'
      ? '<button class="link-act" data-perm="prompt:publish" data-demo-submit="已发布 Prompt「' + CG.esc(p.name) + '」">发布</button>' : '';
    return '<tr data-row data-search="' + CG.esc(p.name + ' ' + p.desc + ' ' + p.tags.join(' ')) + '" data-status="' + p.status + '">' +
      '<td>' + CG.titleCell(p.name, p.desc) + '</td>' +
      '<td>' + CG.esc(D.promptCategories[p.category] || p.category) + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(p.version) + '</span></td>' +
      '<td class="col-num">' + p.variables.length + '</td>' +
      '<td><div class="row-wrap">' + tags + '</div></td>' +
      '<td>' + CG.statusBadge(D.promptStatus, p.status) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' + publishBtn +
        '<button class="link-act" data-perm="prompt:update" data-demo-submit="打开编辑表单">编辑</button>' +
        '<a class="link-act" href="prompt-versions.html">版本</a>' +
        '<button class="icon-act is-danger" title="删除" data-perm="prompt:delete" data-del="' + CG.esc(p.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: 'Prompt 总数', value: '6', unit: '个', delta: '+2', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '已发布', value: '4', unit: '个', delta: '66.7%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '草稿', value: '1', unit: '个', delta: '待发布', dir: 'flat', note: '会议纪要整理', accent: 'var(--amber)' },
    { label: '已归档', value: '1', unit: '个', delta: '—', dir: 'flat', note: '旧版问答模板', accent: 'var(--slate)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索 Prompt 名称、描述、标签…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="published">已发布</option><option value="draft">草稿</option><option value="archived">已归档</option></select>' +
        '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 条</span>' +
        '<button class="btn btn-primary" data-perm="prompt:create" data-demo-submit="打开创建 Prompt 表单">' + CG.icon('plus') + '创建 Prompt</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>名称</th><th>分类</th><th>版本</th><th class="col-num">变量数</th><th>标签</th><th>状态</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   6. 知识库列表
   ========================================================================== */
CG.register('knowledge', function () {
  const D = CG.data;
  const rows = D.knowledgeBases.map(function (k) {
    return '<tr data-row data-search="' + CG.esc(k.name + ' ' + k.desc + ' ' + k.embeddingModel) + '" data-status="' + k.status + '">' +
      '<td>' + CG.titleCell(k.name, k.desc) + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(k.embeddingModel) + '</span></td>' +
      '<td class="col-num">' + k.documentCount + '</td>' +
      '<td class="col-num">' + CG.num(k.segmentCount) + '</td>' +
      '<td>' + CG.statusBadge(D.kbStatus, k.status) + '</td>' +
      '<td class="cell-mono nowrap">' + CG.esc(k.updatedAt) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<a class="icon-act is-primary" href="knowledge-detail.html" title="文档管理">' + CG.icon('fileText') + '</a>' +
        '<button class="icon-act" title="配置" data-perm="knowledge:update" data-demo-submit="打开知识库配置">' + CG.icon('sliders') + '</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="knowledge:delete" data-del="' + CG.esc(k.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '知识库数量', value: '5', unit: '个', delta: '+1', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '就绪', value: '3', unit: '个', delta: '60%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '文档总数', value: '110', unit: '份', delta: '+7', dir: 'up', note: '本月新增', accent: 'var(--violet)' },
    { label: '分段总数', value: '8,480', unit: '段', delta: '+412', dir: 'up', note: '本月新增', accent: 'var(--cyan)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索知识库名称、嵌入模型…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="ready">就绪</option><option value="indexing">索引中</option><option value="empty">空</option></select>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn-primary" data-perm="knowledge:create" data-demo-submit="打开创建知识库表单">' + CG.icon('plus') + '创建知识库</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>名称</th><th>嵌入模型</th><th class="col-num">文档数</th><th class="col-num">分段数</th>' +
        '<th>状态</th><th>更新时间</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   7. 工具管理
   ========================================================================== */
CG.register('tools', function () {
  const D = CG.data;
  const rows = D.tools.map(function (t) {
    const on = t.status === 'enabled';
    return '<tr data-row data-search="' + CG.esc(t.name + ' ' + t.desc + ' ' + D.toolTypes[t.type]) + '" data-status="' + t.status + '">' +
      '<td>' + CG.titleCell(t.name, t.desc) + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(D.toolTypes[t.type] || t.type) + '</span></td>' +
      '<td class="col-num">' + (t.calls7d ? CG.num(t.calls7d) : '—') + '</td>' +
      '<td class="col-num">' + (t.successRate ? t.successRate + '%' : '—') + '</td>' +
      '<td class="col-num">' + (t.avgLatency ? t.avgLatency + ' ms' : '—') + '</td>' +
      '<td>' + CG.statusBadge(D.toolStatus, t.status) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<a class="icon-act" href="tool-detail.html" title="查看">' + CG.icon('eye') + '</a>' +
        '<button class="icon-act is-primary" title="' + (on ? '停用' : '启用') + '" data-perm="tool:update" data-demo-submit="' + (on ? '已停用工具' : '已启用工具') + '">' +
          CG.icon(on ? 'pause' : 'play') + '</button>' +
        '<button class="icon-act" title="编辑" data-perm="tool:update" data-demo-submit="打开工具编辑表单">' + CG.icon('pencil') + '</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="tool:delete" data-del="' + CG.esc(t.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '工具总数', value: '6', unit: '个', delta: '+1', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '启用工具', value: '4', unit: '个', delta: '66.7%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '7 日调用量', value: '14,220', unit: '次', delta: '+8.1%', dir: 'up', note: '较上周期', accent: 'var(--cyan)' },
    { label: '平均成功率', value: '96.2', unit: '%', delta: '-0.6%', dir: 'down', note: 'PDF 解析函数拖累', accent: 'var(--amber)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索工具名称、描述…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="enabled">启用</option><option value="disabled">停用</option><option value="error">错误</option></select>' +
        '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 个工具</span>' +
        '<button class="btn btn-primary" data-perm="tool:create" data-demo-submit="打开工具注册表单">' + CG.icon('plus') + '注册工具</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>工具名称</th><th>类型</th><th class="col-num">调用量(7天)</th><th class="col-num">成功率</th>' +
        '<th class="col-num">平均延迟</th><th>状态</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   8. 对话日志
   ========================================================================== */
CG.register('conversations', function () {
  const D = CG.data;
  const rows = D.conversations.map(function (c) {
    const sat = c.satisfaction == null ? '<span class="muted">—</span>'
      : '<span class="badge ' + (c.satisfaction >= 4 ? 'badge-success' : c.satisfaction >= 3 ? 'badge-warning' : 'badge-danger') + '">' + c.satisfaction + ' 分</span>';
    return '<tr data-row data-search="' + CG.esc(c.agent + ' ' + c.user + ' ' + c.id) + '" data-status="' + c.status + '">' +
      '<td><span class="cell-mono">' + CG.esc(c.id) + '</span></td>' +
      '<td class="u-c-ink u-fw-540">' + CG.esc(c.agent) + '</td>' +
      '<td><span class="cell-mono">' + CG.esc(c.user) + '</span></td>' +
      '<td class="col-num">' + c.turns + '</td>' +
      '<td class="col-num">' + CG.esc(c.tokens) + '</td>' +
      '<td class="col-num">$' + c.cost.toFixed(4) + '</td>' +
      '<td class="col-num">' + (c.duration == null ? '—' : c.duration + 's') + '</td>' +
      '<td>' + sat + '</td>' +
      '<td>' + CG.statusBadge(D.convStatus, c.status) + '</td>' +
      '<td class="cell-mono nowrap">' + CG.esc(c.startedAt) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<a class="icon-act is-primary" href="conversation-detail.html" title="查看详情">' + CG.icon('eye') + '</a>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '对话总数', value: '3,142', unit: '场', delta: '+14.2%', dir: 'up', note: '较上周期', accent: 'var(--azure)' },
    { label: '总成本', value: '$86.42', unit: '', delta: '+6.4%', dir: 'up', note: '较上周期', accent: 'var(--violet)' },
    { label: '平均满意度', value: '4.32', unit: '/5', delta: '+0.11', dir: 'up', note: '基于 1,842 条评价', accent: 'var(--teal)' },
    { label: '成功率', value: '97.6', unit: '%', delta: '-0.4%', dir: 'down', note: '较上周期', accent: 'var(--amber)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索 Agent、用户名或对话 ID…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="completed">已完成</option><option value="active">进行中</option><option value="failed">失败</option></select>' +
        '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 场</span>' +
        '<button class="btn btn-default" data-demo-submit="已导出对话日志（Demo）">' + CG.icon('download') + '导出</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>对话 ID</th><th>Agent</th><th>用户</th><th class="col-num">轮次</th><th class="col-num">Token</th>' +
        '<th class="col-num">成本</th><th class="col-num">时长</th><th>满意度</th><th>状态</th><th>开始时间</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   9. 用量统计
   ========================================================================== */
CG.register('analytics-usage', function () {
  const D = CG.data.analyticsUsage;
  CG.fill('page-kpi', CG.kpiBand(D.kpi));

  const agentRows = D.byAgent.map(function (r) {
    return '<tr><td class="u-c-ink u-fw-540">' + CG.esc(r.name) + '</td>' +
      '<td class="col-num">' + CG.num(r.calls) + '</td><td class="col-num">' + CG.esc(r.tokens) + '</td>' +
      '<td class="col-num">' + CG.esc(r.cost) + '</td><td class="col-num">' + CG.esc(r.rate) + '</td></tr>';
  }).join('');
  const modelRows = D.byModel.map(function (r) {
    return '<tr><td class="u-c-ink u-fw-540">' + CG.esc(r.name) + '</td>' +
      '<td class="col-num">' + CG.num(r.calls) + '</td><td class="col-num">' + CG.esc(r.tokens) + '</td>' +
      '<td class="col-num">' + CG.esc(r.cost) + '</td><td class="col-num">' + CG.esc(r.latency) + '</td></tr>';
  }).join('');
  const cols = D.daily.map(function (d) {
    const max = Math.max.apply(null, D.daily.map(function (x) { return x.v; }));
    return '<div class="col"><i class="u-h-var" style="--h:' + Math.round((d.v / max) * 100) + '%"></i><span>' + CG.esc(d.label) + '</span></div>';
  }).join('');

  CG.fill('page-body',
    CG.analyticsNav('usage') + CG.card('用量趋势', '<div class="col-chart">' + cols + '</div>', {
      sub: '近 7 天调用量（千次）',
      actions: '<div class="segmented" data-seg><button data-seg-note="今天视图已切换（静态模拟数据）">今天</button><button class="is-on" data-seg-note="最近 7 天视图已切换（静态模拟数据）">最近 7 天</button><button data-seg-note="最近 30 天视图已切换（静态模拟数据）">最近 30 天</button></div>'
    }) + '<div class="u-h-16"></div>' +
    '<div class="grid grid-2">' +
      CG.card('按 Agent 统计', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>Agent 名称</th><th class="col-num">调用量</th><th class="col-num">Token 消耗</th><th class="col-num">费用</th><th class="col-num">成功率</th>' +
        '</tr></thead><tbody>' + agentRows + '</tbody></table></div>', { flush: true }) +
      CG.card('按模型统计', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>模型名称</th><th class="col-num">调用量</th><th class="col-num">Token 消耗</th><th class="col-num">费用</th><th class="col-num">平均响应</th>' +
        '</tr></thead><tbody>' + modelRows + '</tbody></table></div>', { flush: true }) +
    '</div>'
  );
});

/* ==========================================================================
   10. 费用分析
   ========================================================================== */
CG.register('analytics-costs', function () {
  const D = CG.data.analyticsCosts;
  CG.fill('page-kpi', CG.kpiBand(D.kpi));

  const comp = D.composition.map(function (c) {
    return '<div class="progress-row"><span class="u-c-ink-2">' + CG.esc(c.name) + '</span>' +
      '<span class="bar"><i class="u-w-var ' + c.tone + '" style="--w:' + c.pct + '%"></i></span>' +
      '<span class="pct">' + c.pct + '%</span>' +
      '<div class="u-gc-2-4 u-fs-xs u-c-ink-3 u-mt-n2">' + CG.esc(c.value) + '</div></div>';
  }).join('');

  const byModel = D.byModel.map(function (m) {
    return '<tr><td class="u-c-ink u-fw-540">' + CG.esc(m.name) + '</td>' +
      '<td class="col-num">' + CG.esc(m.cost) + '</td>' +
      '<td class="u-minw-150"><div class="row u-gap-9"><span class="bar u-flex-1"><i class="is-cyan u-w-var" style="--w:' + m.pct + '%"></i></span>' +
        '<span class="mono u-fs-xs u-w-34">' + m.pct + '%</span></div></td>' +
      '<td class="col-num">' + CG.num(m.calls) + '</td><td class="col-num">' + CG.esc(m.unit) + '</td></tr>';
  }).join('');

  const byAgent = D.byAgent.map(function (a) {
    return '<tr><td class="u-c-ink u-fw-540">' + CG.esc(a.name) + '</td>' +
      '<td class="col-num">' + CG.esc(a.cost) + '</td>' +
      '<td class="u-minw-150"><div class="row u-gap-9"><span class="bar u-flex-1"><i class="is-violet u-w-var" style="--w:' + (a.pct / 30 * 100) + '%"></i></span>' +
        '<span class="mono u-fs-xs u-w-34">' + a.pct + '%</span></div></td></tr>';
  }).join('');

  const b = D.budget;
  const usedPct = Math.round((b.used / b.total) * 100);
  const thPct = Math.round((b.threshold / b.total) * 100);

  CG.fill('page-body',
    CG.analyticsNav('costs') +
    '<div class="grid grid-2-1 u-mb-16">' +
      CG.card('费用构成', comp, { sub: '按费用类型拆分（本月）' }) +
      CG.card('预算管理', '' +
        '<div class="u-mono u-fs-xl u-ls-tight">' +
          '¥' + CG.num(b.used) + '<span class="unit u-fs-sm u-c-ink-3"> / ¥' + CG.num(b.total) + '</span></div>' +
        '<div class="bar u-my-12-8 u-h-9 u-pos-rel">' +
          '<i class="is-teal u-w-var" style="--w:' + usedPct + '%"></i>' +
        '</div>' +
        '<div class="u-pos-rel u-h-14 u-mb-10">' +
          '<span class="bar-threshold" style="--x:' + thPct + '%">▲ 阈值 80%</span>' +
        '</div>' +
        '<div class="desc-list cols-1">' +
          '<div class="desc-item u-py-9"><div class="desc-key">已使用</div><div class="desc-val">' + usedPct + '% · ¥' + CG.num(b.used) + '</div></div>' +
          '<div class="desc-item u-py-9"><div class="desc-key">剩余预算</div><div class="desc-val">¥' + CG.num(b.total - b.used) + '</div></div>' +
          '<div class="desc-item u-py-9"><div class="desc-key">预计可用</div><div class="desc-val">' + b.daysLeft + ' 天（按当前日均 ¥1,011）</div></div>' +
        '</div>', {
          sub: '月度预算与告警阈值',
          actions: '<button class="btn btn-default btn-sm" data-demo-submit="已导出费用报表（Demo）">' + CG.icon('download') + '导出报表</button>'
        }) +
    '</div>' +
    '<div class="grid grid-2">' +
      CG.card('按模型统计', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>模型名称</th><th class="col-num">费用</th><th>占比</th><th class="col-num">调用量</th><th class="col-num">平均单价</th>' +
        '</tr></thead><tbody>' + byModel + '</tbody></table></div>', { flush: true }) +
      CG.card('按 Agent 统计', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>Agent 名称</th><th class="col-num">费用</th><th>占比</th>' +
        '</tr></thead><tbody>' + byAgent + '</tbody></table></div>', { flush: true }) +
    '</div>'
  );
});

/* ==========================================================================
   11. 效果评估
   ========================================================================== */
CG.register('analytics-evaluation', function () {
  const D = CG.data.analyticsEvaluation;
  CG.fill('page-kpi', CG.kpiBand(D.kpi));

  const dist = D.distribution.map(function (d) {
    return '<div class="hbar-row u-gtc-compact">' +
      '<span class="row u-gap-5">' + CG.stars(d.score, 5) + '<span class="mono">' + d.score + ' 分</span></span>' +
      '<span class="bar"><i class="is-teal u-w-var" style="--w:' + d.pct + '%"></i></span>' +
      '<span class="pct u-ta-right">' + d.n + ' 条</span></div>';
  }).join('');

  const rank = D.byAgent.map(function (a) {
    return '<tr>' +
      '<td class="col-id">' + a.rank + '</td>' +
      '<td class="u-c-ink u-fw-540">' + CG.esc(a.name) + '</td>' +
      '<td class="u-minw-140"><div class="row u-gap-9">' +
        '<span class="bar u-flex-1"><i class="is-cyan u-w-var" style="--w:' + Math.round((parseFloat(a.satisfaction) / 5) * 100) + '%"></i></span>' +
        '<span class="mono u-fs-xs">' + a.satisfaction + '</span></div></td>' +
      '<td>' + CG.stars(a.stars) + '</td>' +
      '<td class="col-num">' + a.reviews + '</td>' +
      '<td class="col-num">' + a.optimize + '</td>' +
      '<td>' + CG.trendIco(a.trend) + '</td>' +
      '</tr>';
  }).join('');

  const issues = D.issues.map(function (i) {
    return '<div class="progress-row u-gtc-issue">' +
      '<span class="truncate u-c-ink">' + CG.esc(i.issue) + '</span>' +
      '<span class="bar"><i class="is-amber u-w-var" style="--w:' + i.pct + '%"></i></span>' +
      '<span class="pct">' + i.n + ' 次</span></div>';
  }).join('');

  const sugg = D.suggestions.map(function (s) {
    const p = D.priorityLabels[s.priority];
    return '<div class="tl-item"><span class="tl-dot"></span>' +
      '<div class="tl-head"><span class="tl-title">' + CG.esc(s.text) + '</span>' +
      '<span class="badge ' + p[1] + '">' + p[0] + '</span>' +
      '<span class="tl-time">' + s.n + ' 次提及</span></div></div>';
  }).join('');

  CG.fill('page-body',
    CG.analyticsNav('evaluation') +
    '<div class="grid grid-2-1 u-mb-16">' +
      CG.card('评分分布', dist, { sub: '基于 1,842 条用户评价' }) +
      CG.card('常见问题', issues, { sub: '按出现次数排序' }) +
    '</div>' +
    '<div class="grid grid-2-1">' +
      CG.card('Agent 效果排行', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>排名</th><th>Agent 名称</th><th>满意度</th><th>平均评分</th>' +
        '<th class="col-num">评价数</th><th class="col-num">需优化</th><th>趋势</th>' +
        '</tr></thead><tbody>' + rank + '</tbody></table></div>', { flush: true }) +
      CG.card('改进建议', '<div class="timeline">' + sugg + '</div>', { sub: '由低分评价聚类生成' }) +
    '</div>'
  );
});

/* ==========================================================================
   12. 用户管理
   ========================================================================== */
CG.register('system-users', function () {
  const rows = CG.data.users.map(function (u) {
    const roleBadges = u.roles.map(function (r) {
      return '<span class="badge-outline">' + CG.esc(r) + '</span>';
    }).join(' ');
    return '<tr data-row data-search="' + CG.esc(u.username + ' ' + u.email) + '" data-status="' + (u.isActive ? 'on' : 'off') + '">' +
      '<td class="col-id">' + u.id + '</td>' +
      '<td>' + CG.titleCell(u.username, null, u.superuser ? ' <span class="badge badge-violet">超管</span>' : '') + '</td>' +
      '<td class="cell-mono">' + CG.esc(u.email) + '</td>' +
      '<td><div class="row-wrap">' + roleBadges + '</div></td>' +
      '<td>' + (u.isActive ? CG.badge('活跃', 'success') : CG.badge('停用', 'neutral')) + '</td>' +
      '<td class="cell-mono nowrap">' + CG.esc(u.lastLogin) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="link-act" data-perm="user:assign-role" data-modal-open="m-user-role">分配角色</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="user:delete" data-del="' + CG.esc(u.username) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '用户总数', value: '7', unit: '人', delta: '+1', dir: 'up', note: '本周新增', accent: 'var(--azure)' },
    { label: '活跃用户', value: '6', unit: '人', delta: '85.7%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '停用用户', value: '1', unit: '人', delta: '—', dir: 'flat', note: 'sunli', accent: 'var(--slate)' },
    { label: '超级管理员', value: '1', unit: '人', delta: '下限 1', dir: 'flat', note: '必须保留至少一个', accent: 'var(--violet)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索用户名、邮箱…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="on">活跃</option><option value="off">停用</option></select>' +
        '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 位用户</span>' +
        '<button class="btn btn-primary" data-perm="user:create" data-modal-open="m-user-new">' + CG.icon('plus') + '添加用户</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>ID</th><th>用户名</th><th>邮箱</th><th>角色</th><th>状态</th><th>最后登录</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));

  CG.extra().innerHTML =
    CG.modal('m-user-new', {
      title: '添加用户',
      desc: '创建后请将初始密码通过安全渠道转交本人。后端无 <code class="cell-mono">PUT /users/{id}</code>，因此本期不支持编辑用户信息。',
      body: '<div class="field"><label class="field-label">用户名 <span class="req">*</span></label><input class="input" placeholder="登录账号，2-50 字符"></div>' +
        '<div class="field"><label class="field-label">邮箱 <span class="req">*</span></label><input class="input" placeholder="name@example.com"></div>' +
        '<div class="field"><label class="field-label">初始密码 <span class="req">*</span></label><input class="input" type="password" placeholder="至少 6 位">' +
        '<div class="field-hint">演示账号统一使用 123456；弱密码策略为已知遗留项。</div></div>' +
        '<div class="callout u-mt-14">' + CG.icon('info') +
        '<div>本页创建按钮受 <code class="cell-mono">user:create</code> 控制；若当前演示视角为 viewer1，按钮不会出现。</div></div>',
      foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
            '<button class="btn btn-primary" data-demo-confirm="已创建用户">确认创建</button>'
    }) +
    CG.modal('m-user-role', {
      title: '分配角色',
      body: '<div class="check-grid">' + CG.data.roles.map(function (r) {
        return '<label class="check"><input type="checkbox"' + (r.code === 'viewer' ? ' checked' : '') + '>' +
          '<span class="check-body"><span class="check-title">' + CG.esc(r.name) + '</span>' +
          '<span class="check-sub">' + CG.esc(r.code) + ' · ' + r.permCount + ' 条权限</span></span></label>';
      }).join('') + '</div>',
      foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
            '<button class="btn btn-primary" data-demo-confirm="已更新用户角色">保存</button>'
    });
});

/* ==========================================================================
   13. 角色管理
   ========================================================================== */
CG.register('system-roles', function () {
  const rows = CG.data.roles.map(function (r) {
    return '<tr data-row data-search="' + CG.esc(r.code + ' ' + r.name + ' ' + r.desc) + '">' +
      '<td class="col-id">' + r.id + '</td>' +
      '<td><span class="code-pill">' + CG.esc(r.code) + '</span></td>' +
      '<td class="u-c-ink u-fw-560">' + CG.esc(r.name) + '</td>' +
      '<td class="u-c-ink-2">' + CG.esc(r.desc) + '</td>' +
      '<td class="col-num">' + r.permCount + '</td>' +
      '<td class="col-num">' + r.userCount + '</td>' +
      '<td>' + (r.preset ? '<span class="badge badge-warning"><i class="dot"></i>预置</span>' : '<span class="badge badge-neutral">自建</span>') + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="link-act" data-perm="role:update" data-demo-submit="打开角色编辑弹窗">编辑</button>' +
        '<button class="link-act" data-perm="role:assign-permission" data-modal-open="m-role-perm">分配权限</button>' +
        (r.preset
          ? '<span class="link-act muted" title="系统预置角色不可删除">删除</span>'
          : '<button class="link-act is-danger" data-perm="role:delete" data-del="' + CG.esc(r.name) + '">删除</button>') +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '角色总数', value: '5', unit: '个', delta: '+1', dir: 'up', note: '含 1 个自建', accent: 'var(--azure)' },
    { label: '预置角色', value: '4', unit: '个', delta: '受保护', dir: 'flat', note: '不可删除', accent: 'var(--amber)' },
    { label: '权限码总数', value: '49', unit: '条', delta: '43 强制 + 6 预留', dir: 'flat', note: '附录 A', accent: 'var(--violet)' },
    { label: '已分配人次', value: '8', unit: '次', delta: '—', dir: 'flat', note: '用户-角色绑定', accent: 'var(--teal)' }
  ]));

  CG.fill('page-body',
    CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
      '<div class="card-body flush">' +
        '<div class="toolbar">' + CG.searchBox('搜索角色名称、编码…') +
          '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 个角色</span>' +
          '<button class="btn btn-primary" data-perm="role:create" data-modal-open="m-role-new">' + CG.icon('plus') + '创建角色</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>ID</th><th>编码</th><th>名称</th><th>描述</th><th class="col-num">权限数</th>' +
          '<th class="col-num">用户数</th><th>类型</th><th class="col-act">操作</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>') +
    '<div class="u-h-16"></div>' +
    '<div class="grid grid-2">' +
      CG.card('角色删除守卫', '<div class="callout u-mb-10">' + CG.icon('shieldCheck') +
        '<div><strong>系统预置角色不可删除</strong><br>super_admin / admin / operator / viewer 四个预置角色受保护，删除请求会返回明确提示。</div></div>' +
        '<div class="callout is-warn">' + CG.icon('alert') +
        '<div><strong>在用角色不可删除</strong><br>仍被用户持有的角色需先解除绑定，提示「该角色仍被 N 个用户持有，请先解除绑定」。</div></div>',
        { sub: '附录 D.4' }) +
      CG.card('权限码规范', '<div class="field-hint u-mb-10">格式 <code class="cell-mono">模块:动作</code>，动作取自封闭词表，<strong>不使用通配符</strong>。</div>' +
        '<div class="row-wrap">' + ['read', 'create', 'update', 'delete', 'publish', 'execute', 'upload', 'test', 'assign-role', 'assign-permission'].map(function (a) {
          return '<span class="chip">' + a + '</span>';
        }).join('') + '</div>' +
        '<div class="callout u-mt-12">' + CG.icon('info') +
        '<div>旧通配码 <code class="cell-mono">agent:*</code> 等 5 条已作废，重跑种子时会被删除并清理悬空绑定。</div></div>',
        { sub: '§2.5.2' }) +
    '</div>');

  CG.extra().innerHTML =
    CG.modal('m-role-new', {
      title: '创建角色',
      body: '<div class="field"><label class="field-label">角色编码 <span class="req">*</span></label>' +
        '<input class="input mono" placeholder="小写英文与连字符，如 auditor"></div>' +
        '<div class="field"><label class="field-label">角色名称 <span class="req">*</span></label><input class="input" placeholder="如：审计员"></div>' +
        '<div class="field"><label class="field-label">描述</label><textarea class="textarea" placeholder="说明这个角色能做什么"></textarea></div>',
      foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
            '<button class="btn btn-primary" data-demo-confirm="已创建角色">创建</button>'
    }) +
    CG.modal('m-role-perm', {
      cls: 'is-wide', title: '为「运营人员」分配权限',
      desc: '共 49 条权限码。取消 <code class="cell-mono">agent:delete</code> 这类关键权限后，该角色用户的下一个请求就会被拦住 —— 权限变更立即生效，无需重新登录。',
      body: '<div class="row u-mb-10"><span class="section-note">已选 <strong>' + CG.ROLE_TEMPLATES.operator.length + '</strong> / 49 条</span>' +
        '<span class="spacer u-flex-1"></span><button class="btn btn-ghost btn-sm" data-demo-submit="已勾选本模块全部权限（演示）">全选本模块</button></div>' +
        '<div class="check-grid cols-3">' + CG.data.permissions.slice(0, 18).map(function (p) {
          const on = CG.ROLE_TEMPLATES.operator.indexOf(p.code) >= 0;
          return '<label class="check"><input type="checkbox"' + (on ? ' checked' : '') + '>' +
            '<span class="check-body"><span class="check-title">' + CG.esc(p.name) + '</span>' +
            '<span class="check-sub">' + CG.esc(p.code) + '</span></span></label>';
        }).join('') + '</div>' +
        '<div class="callout u-mt-12">' + CG.icon('info') +
        '<div>原型仅展示前 18 条；真实页面按模块分组渲染全部 49 条。</div></div>',
      foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
            '<button class="btn btn-primary" data-demo-confirm="已更新角色权限">保存</button>'
    });
});

/* ==========================================================================
   14. 权限管理
   ========================================================================== */
CG.register('system-permissions', function () {
  const D = CG.data;
  const rows = D.permissions.map(function (p, i) {
    const mod = p.code.split(':')[0];
    return '<tr data-row data-search="' + CG.esc(p.code + ' ' + p.name) + '">' +
      '<td class="col-id">' + (i + 1) + '</td>' +
      '<td><span class="badge ' + (D.moduleTones[mod] || 'badge-neutral') + '">' + CG.esc(D.moduleLabels[mod] || mod) + '</span></td>' +
      '<td><span class="code-pill">' + CG.esc(p.code) + '</span></td>' +
      '<td class="u-c-ink u-fw-540">' + CG.esc(p.name) + '</td>' +
      '<td class="u-c-ink-2">' + CG.esc(p.desc) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="link-act" data-perm="permission:update" data-demo-submit="打开权限编辑弹窗">编辑</button>' +
        '<button class="icon-act is-danger" title="删除" data-perm="permission:delete" data-del="' + CG.esc(p.code) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  const modCount = {};
  D.permissions.forEach(function (p) {
    const m = p.code.split(':')[0];
    modCount[m] = (modCount[m] || 0) + 1;
  });

  CG.fill('page-kpi', CG.kpiBand([
    { label: '权限码总数', value: '49', unit: '条', delta: '43 强制 + 6 预留', dir: 'flat', note: '附录 A', accent: 'var(--azure)' },
    { label: 'Agent 域', value: String(modCount.agent), unit: '条', delta: '—', dir: 'flat', note: 'agent:*', accent: 'var(--cyan)' },
    { label: '知识库域', value: String(modCount.knowledge), unit: '条', delta: '—', dir: 'flat', note: 'knowledge:*', accent: 'var(--teal)' },
    { label: '系统域（预留）', value: '6', unit: '条', delta: '后端暂无端点', dir: 'flat', note: 'analytics/conversation/system', accent: 'var(--amber)' }
  ]));

  CG.fill('page-body',
    CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
      '<div class="card-body flush">' +
        '<div class="toolbar">' + CG.searchBox('搜索权限编码、名称…') +
          '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 条（分页展示）</span>' +
          '<button class="btn btn-primary" data-perm="permission:create" data-modal-open="m-perm-new">' + CG.icon('plus') + '创建权限</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>#</th><th>模块</th><th>权限编码</th><th>权限名称</th><th>描述</th><th class="col-act">操作</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>') +
    '<div class="u-h-16"></div>' +
    CG.card('权限码规范', '<div class="grid grid-3">' +
      '<div><div class="desc-key">格式</div><div class="desc-val is-mono">模块:动作</div>' +
      '<div class="field-hint u-mt-6">全小写，动作用动词原形。</div></div>' +
      '<div><div class="desc-key">通配符</div><div class="desc-val">禁止使用</div>' +
      '<div class="field-hint u-mt-6">agent:* 等 5 条旧码已作废并删除。</div></div>' +
      '<div><div class="desc-key">绑定关系</div><div class="desc-val">一个端点一个码</div>' +
      '<div class="field-hint u-mt-6">不叠加，便于审计「这个角色到底能做什么」。</div></div>' +
      '</div>', { sub: '§2.5.2 · 修改后即删即生效' }));

  CG.extra().innerHTML = CG.modal('m-perm-new', {
    title: '创建权限',
    desc: '新增权限码后需同步挂载到端点，否则会成为「无任何端点使用的死权限」。',
    body: '<div class="field"><label class="field-label">权限编码 <span class="req">*</span></label>' +
      '<input class="input mono" placeholder="模块:动作，如 report:read">' +
      '<div class="field-hint">动作必须取自封闭词表：read / create / update / delete / publish / execute / upload / test / assign-role / assign-permission</div></div>' +
      '<div class="field"><label class="field-label">权限名称 <span class="req">*</span></label><input class="input" placeholder="如：报表查看"></div>' +
      '<div class="field"><label class="field-label">描述</label><input class="input" placeholder="说明这条权限覆盖哪些操作"></div>',
    foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
          '<button class="btn btn-primary" data-demo-confirm="已创建权限">创建</button>'
  });
});

/* ==========================================================================
   15. API 密钥
   ========================================================================== */
CG.register('system-api-keys', function () {
  const D = CG.data;
  const rows = D.apiKeys.map(function (k) {
    return '<tr data-row data-search="' + CG.esc(k.name + ' ' + k.key + ' ' + D.apiKeyScope[k.scope]) + '" data-status="' + k.status + '">' +
      '<td>' + CG.titleCell(k.name, '创建人 ' + k.createdBy) + '</td>' +
      '<td><span class="cell-mono row u-gap-7">' + CG.esc(k.key) +
        '<button class="icon-act" title="复制" data-copy="' + CG.esc(k.key) + '">' + CG.icon('copy') + '</button></span></td>' +
      '<td><span class="badge-outline">' + CG.esc(D.apiKeyScope[k.scope]) + '</span></td>' +
      '<td class="cell-mono">' + CG.esc(k.rateLimit) + '</td>' +
      '<td class="col-num">' + CG.num(k.calls) + '</td>' +
      '<td>' + CG.statusBadge(D.apiKeyStatus, k.status) + '</td>' +
      '<td class="cell-mono nowrap">' + CG.esc(k.lastUsed) + '</td>' +
      '<td class="cell-mono nowrap">' + CG.esc(k.expire) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="icon-act" title="编辑" data-demo-submit="打开密钥编辑表单">' + CG.icon('pencil') + '</button>' +
        '<button class="icon-act is-danger" title="吊销" data-del="' + CG.esc(k.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '密钥总数', value: '5', unit: '个', delta: '+1', dir: 'up', note: '本月新增', accent: 'var(--azure)' },
    { label: '活跃密钥', value: '3', unit: '个', delta: '60%', dir: 'flat', note: '占比', accent: 'var(--teal)' },
    { label: '总调用量', value: '55,550', unit: '次', delta: '+11.2%', dir: 'up', note: '较上周期', accent: 'var(--violet)' },
    { label: '即将过期', value: '1', unit: '个', delta: '30 天内', dir: 'down', note: '数据平台只读', accent: 'var(--amber)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索密钥名称、前缀…') +
        '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
        '<option value="active">活跃</option><option value="disabled">已禁用</option><option value="expired">已过期</option></select>' +
        '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 个</span>' +
        '<button class="btn btn-primary" data-demo-submit="打开创建密钥表单">' + CG.icon('plus') + '创建密钥</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>名称</th><th>API Key</th><th>权限范围</th><th>速率限制</th><th class="col-num">调用量</th>' +
        '<th>状态</th><th>最后使用</th><th>过期时间</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   16. 审计日志
   ========================================================================== */
CG.register('system-audit', function () {
  const D = CG.data;
  const rows = D.auditLogs.map(function (l) {
    const tone = l.action === 'delete' ? 'badge-danger' : l.action === 'create' ? 'badge-success'
      : l.action === 'publish' ? 'badge-info' : 'badge-neutral';
    return '<tr data-row data-module="' + CG.esc(l.module) + '" data-action="' + CG.esc(l.action) + '" data-search="' + CG.esc(l.user + ' ' + l.target + ' ' + l.detail) + '">' +
      '<td class="cell-mono nowrap">' + CG.esc(l.time) + '</td>' +
      '<td><span class="cell-mono">' + CG.esc(l.user) + '</span></td>' +
      '<td><span class="badge ' + tone + '">' + CG.esc(D.auditActions[l.action] || l.action) + '</span></td>' +
      '<td>' + CG.esc(D.moduleLabels[l.module] || l.module) + '</td>' +
      '<td class="u-c-ink u-fw-540">' + CG.esc(l.target) + '</td>' +
      '<td class="u-c-ink-2">' + CG.esc(l.detail) + '</td>' +
      '<td class="cell-mono">' + CG.esc(l.ip) + '</td>' +
      '<td>' + (l.ok ? CG.badge('成功', 'success') : CG.badge('已拒绝', 'danger')) + '</td>' +
      '</tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '今日操作', value: '184', unit: '次', delta: '+8.2%', dir: 'up', note: '较昨日', accent: 'var(--azure)' },
    { label: '总记录数', value: '12,486', unit: '条', delta: '保留 90 天', dir: 'flat', note: '滚动清理', accent: 'var(--slate)' },
    { label: '活跃用户', value: '6', unit: '人', delta: '—', dir: 'flat', note: '今日有操作', accent: 'var(--teal)' },
    { label: '被拒操作', value: '3', unit: '次', delta: '+2', dir: 'down', note: '权限拦截', accent: 'var(--rust)' }
  ]));

  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush">' +
      '<div class="toolbar">' + CG.searchBox('搜索用户、对象或详情…') +
        '<select class="select-sm" data-filter-field="module"><option value="*">全部模块</option>' + Object.keys(D.moduleLabels).map(function (m) {
          return '<option value="' + CG.esc(m) + '">' + CG.esc(D.moduleLabels[m]) + '</option>';
        }).join('') + '</select>' +
        '<select class="select-sm" data-filter-field="action"><option value="*">全部操作</option>' + Object.keys(D.auditActions).map(function (a) {
          return '<option value="' + CG.esc(a) + '">' + CG.esc(D.auditActions[a]) + '</option>';
        }).join('') + '</select>' +
        '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 条</span>' +
        '<button class="btn btn-default" data-demo-submit="已导出审计日志（Demo）">' + CG.icon('download') + '导出</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>时间</th><th>用户</th><th>操作</th><th>模块</th><th>对象</th><th>详情</th><th>IP 地址</th><th>结果</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' + CG.pager() + '</div>'));
});

/* ==========================================================================
   17. 告警规则
   ========================================================================== */
CG.register('system-alerts', function () {
  const A = CG.data.alerts;

  const activeRows = A.active.map(function (a) {
    const ico = a.level === 'info' ? 'info' : 'alert';
    return '<div class="callout ' + (a.level === 'danger' ? 'is-rust' : a.level === 'warning' ? 'is-warn' : '') + ' u-mb-10">' +
      CG.icon(ico) + '<div class="u-minw-0 u-flex-1">' +
      '<div class="row u-gap-10 u-wrap"><strong class="u-flex-1">' + CG.esc(a.title) + '</strong>' +
        '<span class="badge ' + A.severity[a.severity][1] + '">' + A.severity[a.severity][0] + '</span>' +
        '<span class="badge-outline">' + CG.esc(a.status === 'active' ? '未处理' : '已确认') + '</span></div>' +
      '<div class="u-mt-5 u-c-ink-2">' + CG.esc(a.msg) + '</div>' +
      '<div class="mono u-fs-xs u-c-ink-3 u-mt-6">' +
        CG.esc(a.source) + ' · 出现 ' + a.count + ' 次 · ' + CG.esc(a.first) + ' → ' + CG.esc(a.last) + '</div>' +
      '</div></div>';
  }).join('');

  const rules = A.rules.map(function (r) {
    return '<tr><td class="u-c-ink u-fw-540">' + CG.esc(r.name) + '</td>' +
      '<td class="u-mono u-fs-xs">' + CG.esc(r.cond) + '</td>' +
      '<td><span class="badge ' + (r.level === 'danger' ? 'badge-danger' : r.level === 'warning' ? 'badge-warning' : 'badge-info') + '">' +
        (r.level === 'danger' ? '严重' : r.level === 'warning' ? '警告' : '提示') + '</span></td>' +
      '<td>' + CG.esc(r.targets) + '</td>' +
      '<td>' + (r.enabled ? CG.badge('已启用', 'success') : CG.badge('已停用', 'neutral')) + '</td>' +
      '<td class="col-act"><div class="row-actions"><button class="link-act" data-demo-submit="打开规则编辑表单">编辑</button>' +
        '<button class="link-act" data-demo-submit="' + (r.enabled ? '已停用规则' : '已启用规则') + '">' + (r.enabled ? '停用' : '启用') + '</button></div></td></tr>';
  }).join('');

  const history = A.history.map(function (h) {
    return '<tr><td class="cell-mono nowrap">' + CG.esc(h.time) + '</td>' +
      '<td class="u-c-ink u-fw-540">' + CG.esc(h.title) + '</td>' +
      '<td><span class="badge ' + (h.level === 'danger' ? 'badge-danger' : h.level === 'warning' ? 'badge-warning' : 'badge-info') + '">' +
        (h.level === 'danger' ? '严重' : h.level === 'warning' ? '警告' : '提示') + '</span></td>' +
      '<td class="cell-mono">' + CG.esc(h.duration) + '</td>' +
      '<td><span class="badge badge-success">' + CG.esc(h.status) + '</span></td></tr>';
  }).join('');

  CG.fill('page-kpi', CG.kpiBand([
    { label: '活跃告警', value: '3', unit: '条', delta: '+1', dir: 'down', note: '需处理', accent: 'var(--rust)' },
    { label: '已确认', value: '1', unit: '条', delta: '—', dir: 'flat', note: '等待恢复', accent: 'var(--amber)' },
    { label: '已解决', value: '12', unit: '条', delta: '近 7 天', dir: 'up', note: '平均 2.1 小时', accent: 'var(--teal)' },
    { label: '启用规则', value: '4', unit: '条', delta: '/ 5 条', dir: 'flat', note: '1 条已停用', accent: 'var(--violet)' }
  ]));

  CG.fill('page-body',
    '<div class="card u-ov-hidden u-mb-16"><div data-tabs="alerts">' +
      '<div class="u-px-18"><div class="tabs u-m-0">' +
        '<button class="tab is-on" data-tab="active">当前告警 <span class="tab-n">' + A.active.length + '</span></button>' +
        '<button class="tab" data-tab="rules">告警规则 <span class="tab-n">5</span></button>' +
        '<button class="tab" data-tab="history">历史记录</button>' +
      '</div></div>' +
      '<div data-panel="active" data-panel-group="alerts" class="u-pad-18">' + activeRows + '</div>' +
      '<div data-panel="rules" data-panel-group="alerts" hidden><div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>规则名称</th><th>触发条件</th><th>级别</th><th>通知对象</th><th>状态</th><th class="col-act">操作</th>' +
      '</tr></thead><tbody>' + rules + '</tbody></table></div></div>' +
      '<div data-panel="history" data-panel-group="alerts" hidden><div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>触发时间</th><th>告警标题</th><th>级别</th><th>持续时长</th><th>状态</th>' +
      '</tr></thead><tbody>' + history + '</tbody></table></div></div>' +
    '</div></div>' +
    '<div class="grid grid-2">' +
      CG.card('通知渠道', '<div class="kv">' + [
        ['值班群（企业微信）', '已启用', '全部级别'],
        ['平台管理员邮件', '已启用', '警告及以上'],
        ['短信（夜间 22:00-08:00）', '已启用', '严重'],
        ['Webhook → 工单系统', '已停用', '自动开工单']
      ].map(function (x) { return '<span class="k">' + x[0] + '</span>  ·  ' + x[1] + '  ·  ' + x[2]; }).join('\n') + '</div>', { sub: '告警送达方式' }) +
      CG.card('阈值参考', '<div class="desc-list cols-1">' +
        '<div class="desc-item u-py-9"><div class="desc-key">失败率阈值</div><div class="desc-val is-mono">3% · 持续 15 分钟</div></div>' +
        '<div class="desc-item u-py-9"><div class="desc-key">限流阈值</div><div class="desc-val is-mono">429 > 10 次/分钟</div></div>' +
        '<div class="desc-item u-py-9"><div class="desc-key">延迟阈值</div><div class="desc-val is-mono">P95 > 5s</div></div>' +
        '<div class="desc-item u-py-9"><div class="desc-key">预算阈值</div><div class="desc-val is-mono">月费用 > 预算 80%</div></div>' +
        '</div>', { sub: '与告警规则联动' }) +
    '</div>');
});

/* ==========================================================================
   18. 系统配置
   ========================================================================== */
CG.register('system-settings', function () {
  const S = CG.data.systemSettings;
  const field = function (label, value, hint, type) {
    return '<div class="field"><label class="field-label">' + CG.esc(label) + '</label>' +
      (type === 'area' ? '<textarea class="textarea">' + CG.esc(value) + '</textarea>' : '<input class="input" value="' + CG.esc(value) + '">') +
      (hint ? '<div class="field-hint">' + CG.esc(hint) + '</div>' : '') + '</div>';
  };
  const sw = function (label, on, hint) {
    return '<div class="field u-row u-ai-center u-gap-12">' +
      '<label class="switch"><input type="checkbox"' + (on ? ' checked' : '') + '><span class="switch-ui"></span>' +
      '<span>' + CG.esc(label) + '</span></label>' +
      (hint ? '<span class="field-hint">' + CG.esc(hint) + '</span>' : '') + '</div>';
  };

  CG.fill('page-kpi', CG.kpiBand([
    { label: '系统版本', value: 'v2.0', unit: '', delta: 'RBAC 已启用', dir: 'flat', note: 'PROJECT_SPEC_V2', accent: 'var(--azure)' },
    { label: '运行形态', value: 'SQLite', unit: '', delta: '+ fakeredis', dir: 'flat', note: '本地免 Docker', accent: 'var(--slate)' },
    { label: '权限码', value: '49', unit: '条', delta: '全部生效', dir: 'up', note: '43 强制 + 6 预留', accent: 'var(--teal)' },
    { label: 'MinIO', value: '必需', unit: '', delta: '文档上传硬依赖', dir: 'flat', note: '无降级路径', accent: 'var(--amber)' }
  ]));

  CG.fill('page-body',
    '<div class="card u-ov-hidden"><div data-tabs="settings">' +
      '<div class="u-px-18"><div class="tabs u-m-0">' +
        '<button class="tab is-on" data-tab="basic">基本设置</button>' +
        '<button class="tab" data-tab="model">模型配置</button>' +
        '<button class="tab" data-tab="mail">邮件配置</button>' +
      '</div></div>' +
      '<div data-panel="basic" data-panel-group="settings" class="u-pad-18">' +
        '<div class="field-grid">' + field('系统名称', S.basic.systemName) + field('默认语言', S.basic.defaultLanguage) +
        '<div class="field field-full">' + '<label class="field-label">系统描述</label><textarea class="textarea">' + CG.esc(S.basic.systemDesc) + '</textarea></div>' +
        field('时区', S.basic.timezone) + field('会话超时', S.basic.sessionTimeout, 'JWT_EXPIRE_MINUTES 默认 30 分钟，过期后需重新登录') +
        field('默认分页大小', S.basic.pageSize) + '<div></div></div>' +
      '</div>' +
      '<div data-panel="model" data-panel-group="settings" hidden class="u-pad-18">' +
        '<div class="field-grid">' + field('默认模型', S.model.defaultModel) + field('默认 Temperature', S.model.defaultTemperature) +
        field('默认 Max Tokens', S.model.defaultMaxTokens) + field('请求超时', S.model.requestTimeout) +
        field('失败重试次数', S.model.retryTimes) + '<div></div></div>' +
        '<div class="u-mt-14 u-bt-line u-pt-14">' +
          sw('默认启用知识库检索 (RAG)', S.model.ragEnabled, '新建 Agent 时默认打开') +
          '<div class="u-h-12"></div>' +
          sw('默认启用工具调用', S.model.toolsEnabled, '新建 Agent 时默认打开') +
        '</div>' +
      '</div>' +
      '<div data-panel="mail" data-panel-group="settings" hidden class="u-pad-18">' +
        '<div class="field-grid">' + field('SMTP 服务器', S.mail.smtpServer) + field('端口', S.mail.smtpPort) +
        field('发件人邮箱', S.mail.senderEmail) + field('告警接收邮箱', S.mail.alertReceiver) + '</div>' +
        '<div class="u-mt-14 u-bt-line u-pt-14">' +
          sw('启用 SSL', S.mail.ssl, '465 端口建议开启') +
        '</div>' +
        '<div class="callout u-mt-16">' + CG.icon('info') +
        '<div>系统配置页与其余系统管理页面为前端预留，后端暂无对应端点；对应权限码 <code class="cell-mono">system:settings</code> 已预留。</div></div>' +
      '</div>' +
    '</div>' +
    '<div class="card-foot"><span class="spacer u-flex-1"></span>' +
      '<button class="btn btn-default" data-demo-submit="已恢复默认配置">恢复默认</button>' +
      '<button class="btn btn-primary" data-demo-submit="已保存系统配置">保存配置</button>' +
    '</div></div>');
});

/* ==========================================================================
   19. 个人资料 / 账户设置
   ========================================================================== */
CG.register('profile', function () {
  const p = CG.data.profile;
  const u = CG.user();
  const r = CG.role();
  const isSuper = CG.isSuperuser();
  const displayName = r.id === 'admin' ? p.displayName : r.label;
  const phone = r.id === 'admin' ? p.phone : '—';
  const accountId = r.id === 'admin' ? '1' : r.id === 'operator1' ? '2' : '3';
  CG.fill('page-body',
    '<div class="grid grid-1-2 u-ai-start">' +
      CG.card(null, '<div class="u-ta-center u-py-8-4">' +
        '<div class="detail-avatar u-mx-auto-mb-14 u-w-64 u-h-64 u-r-20 u-fs-22">' + CG.icon('user') + '</div>' +
        '<div class="u-fs-lg u-fw-620">' + CG.esc(displayName) + '</div>' +
        '<div class="cell-mono u-mt-4">' + CG.esc(u.email) + '</div>' +
        '<div class="row-wrap u-jc-center u-mt-12">' +
          '<span class="badge badge-violet">' + CG.esc(r.label) + '</span>' +
          '<span class="badge badge-info">is_superuser = ' + isSuper + '</span>' +
        '</div></div>' +
        '<div class="desc-list cols-1 u-mt-16 u-bt-line">' +
          '<div class="desc-item u-py-9"><div class="desc-key">账号 ID</div><div class="desc-val is-mono">' + accountId + '</div></div>' +
          '<div class="desc-item u-py-9"><div class="desc-key">手机号</div><div class="desc-val is-mono">' + CG.esc(phone) + '</div></div>' +
          '<div class="desc-item u-py-9"><div class="desc-key">创建时间</div><div class="desc-val is-mono">' + CG.esc(p.createdAt) + '</div></div>' +
          '<div class="desc-item u-py-9"><div class="desc-key">最后登录</div><div class="desc-val is-mono">' + CG.esc(p.lastLogin) + '</div></div>' +
          '<div class="desc-item u-py-9"><div class="desc-key">累计登录</div><div class="desc-val is-mono">' + p.loginCount + ' 次</div></div>' +
        '</div>') +
      CG.card('基本资料', '<div class="field-grid">' +
        '<div class="field"><label class="field-label">用户名</label><input class="input" value="' + CG.esc(u.name) + '" readonly></div>' +
        '<div class="field"><label class="field-label">显示名称</label><input class="input" value="' + CG.esc(displayName) + '"></div>' +
        '<div class="field"><label class="field-label">邮箱</label><input class="input" value="' + CG.esc(u.email) + '"></div>' +
        '<div class="field"><label class="field-label">手机号</label><input class="input" value="' + CG.esc(phone) + '"></div>' +
        '</div>' +
        '<div class="callout u-mt-16">' + CG.icon('info') +
        '<div>后端暂无 <code class="cell-mono">PUT /users/{id}</code>，因此资料修改为只读展示；本期不设 <code class="cell-mono">user:update</code> 权限码。</div></div>',
        { sub: '数据来自 GET /users/me，随演示视角切换',
          actions: '<button class="btn btn-primary btn-sm" data-demo-submit="已保存资料">保存修改</button>' }) +
    '</div>');
});

CG.register('settings', function () {
  CG.fill('page-body',
    '<div class="grid grid-1-2 u-ai-start">' +
      CG.card('安全', '' +
        '<div class="field"><label class="field-label">当前密码</label><input class="input" type="password" placeholder="••••••••"></div>' +
        '<div class="field"><label class="field-label">新密码</label><input class="input" type="password" placeholder="至少 6 位">' +
          '<div class="field-hint">弱密码策略（如 123456 无校验）为已登记的遗留安全项，本期未处理。</div></div>' +
        '<div class="field"><label class="field-label">确认新密码</label><input class="input" type="password" placeholder="再次输入"></div>' +
        '<div class="u-mt-16"><button class="btn btn-primary" data-demo-submit="已提交密码变更">更新密码</button></div>') +
      CG.card('会话与偏好', '' +
        '<div class="field"><label class="field-label">令牌有效期</label>' +
          '<input class="input" value="30 分钟（JWT_EXPIRE_MINUTES，只读）" readonly>' +
          '<div class="field-hint">本期不做 refresh token，过期后需重新登录；401 会清空本地 token 并跳转登录页。</div></div>' +
        '<div class="field"><label class="field-label">默认落地页</label><select class="select-sm u-w-full">' +
          '<option>工作台 /dashboard</option><option>Agent 管理 /agents</option><option>数据统计 /analytics</option></select></div>' +
        '<div class="field"><label class="field-label">列表每页条数</label><select class="select-sm u-w-full">' +
          '<option>20 条</option><option>50 条</option><option>100 条</option></select></div>' +
        '<div class="u-mt-16 u-bt-line u-pt-14">' +
          '<div class="switch"><input type="checkbox" checked><span class="switch-ui"></span><span>接收告警邮件</span></div>' +
        '</div>' +
        '<div class="u-mt-14 u-bt-line u-pt-14">' +
          '<div class="switch"><input type="checkbox"><span class="switch-ui"></span><span>接收每日用量摘要</span></div>' +
        '</div>',
        { sub: '仅影响当前账号',
          actions: '<button class="btn btn-primary btn-sm" data-demo-submit="已保存账户设置">保存</button>' }) +
    '</div>');
});

/* ==========================================================================
   20. 登录页
   ========================================================================== */
CG.register('login', function () {
  CG.fill('captcha-code', 'A7K2');
  const errEl = document.getElementById('login-error');
  const showErr = function (msg) {
    if (!errEl) return;
    errEl.innerHTML = CG.icon('alert') + '<div>' + CG.esc(msg) + '</div>';
    errEl.hidden = false;
  };
  const hideErr = function () { if (errEl) errEl.hidden = true; };
  const btn = document.getElementById('captcha-refresh');
  if (btn) {
    btn.addEventListener('click', function () {
      const pool = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let s = '';
      for (let i = 0; i < 4; i++) s += pool[Math.floor(Math.random() * pool.length)];
      CG.fill('captcha-code', s);
    });
  }
  const form = document.getElementById('login-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const username = (document.getElementById('u').value || '').trim();
      const password = document.getElementById('p').value || '';
      const captcha = (document.getElementById('c').value || '').trim();
      const code = ((document.getElementById('captcha-code') || {}).textContent || '').trim();
      if (!username || !password) { showErr('请输入用户名和密码'); return; }
      if (!captcha || captcha.toUpperCase() !== code.toUpperCase()) { showErr('验证码错误，请重新输入'); return; }
      const role = CG.ROLES.filter(function (r) { return r.account === username; })[0];
      if (!role || password !== '123456') { showErr('用户名或密码错误（演示账号密码为 123456）'); return; }
      hideErr();
      CG.setRole(role.id);
      const btnSubmit = form.querySelector('button[type=submit]');
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = '正在校验…';
      setTimeout(function () {
        window.location.href = 'dashboard.html';
      }, 620);
    });
  }
  document.querySelectorAll('[data-fill]').forEach(function (el) {
    el.addEventListener('click', function () {
      const role = CG.ROLES.filter(function (r) { return r.account === el.dataset.fill; })[0];
      if (role) CG.setRole(role.id);
      document.getElementById('u').value = el.dataset.fill;
      document.getElementById('p').value = '123456';
      document.getElementById('c').value = (document.getElementById('captcha-code') || {}).textContent || 'A7K2';
      hideErr();
      CG.toast({ title: '已填入演示账号', note: el.dataset.fill + ' / 123456', tone: 'ok' });
    });
  });
});

/* ==========================================================================
   21. 原型总览
   ========================================================================== */
CG.register('gallery', function () {
  const groups = [
    { title: '账户与概览', items: [
      { name: '登录', path: '/login', file: 'login.html', icon: 'lock', desc: '验证码 + 账号密码，演示账号一键填入。', tags: ['公开端点'] },
      { name: '工作台', path: '/', file: 'dashboard.html', icon: 'dashboard', desc: '吞吐趋势、Agent 排行、模型占比、资源用量与最近告警。', tags: ['登录即可'] },
      { name: '个人资料', path: '/profile', file: 'profile.html', icon: 'user', desc: '当前账号信息与角色、权限概览。', tags: ['登录即可'] },
      { name: '账户设置', path: '/settings', file: 'settings.html', icon: 'sliders', desc: '密码与会话偏好，仅影响当前账号。', tags: ['登录即可'] }
    ]},
    { title: '业务模块', items: [
      { name: 'Agent 管理', path: '/agents', file: 'agents.html', icon: 'bot', desc: '列表、状态启停、成功率与版本，行内操作 hover 才显现。', tags: ['agent:read'] },
      { name: 'Agent 详情', path: '/agents/:id', file: 'agent-detail.html', icon: 'bot', desc: '配置与版本历史两个维度，含关键指标三连。', tags: ['agent:read'] },
      { name: 'Agent 版本历史', path: '/agents/:id/versions', file: 'agent-versions.html', icon: 'branch', desc: '版本快照时间线，支持回滚（走 agent:publish）。', tags: ['agent:read'] },
      { name: 'Agent 调试台', path: '/agents/:id/test', file: 'agent-test.html', icon: 'terminal', desc: '对话窗口 + 推理链路 / 知识检索 / 工具调用 / 原始响应四栏调试。', tags: ['agent:read'] },
      { name: 'Agent 监控', path: '/agents/:id/monitor', file: 'agent-monitor.html', icon: 'activity', desc: '调用量、成功率、延迟分布与错误构成。', tags: ['agent:read'] },
      { name: '模型管理', path: '/models', file: 'models.html', icon: 'brain', desc: '模型能力、上下文长度与输入输出定价。', tags: ['model:read'] },
      { name: '供应商管理', path: '/models/providers', file: 'providers.html', icon: 'cpu', desc: '端点、密钥与连接测试，含内联新增表单。', tags: ['provider:read'] },
      { name: 'Prompt 管理', path: '/prompts', file: 'prompts.html', icon: 'fileText', desc: '分类、变量数、标签与发布状态。', tags: ['prompt:read'] },
      { name: 'Prompt 版本', path: '/prompts/:id/versions', file: 'prompt-versions.html', icon: 'branch', desc: '版本列表 + 内容对照的双栏视图。', tags: ['prompt:read'] },
      { name: '知识库', path: '/knowledge', file: 'knowledge.html', icon: 'database', desc: '文档数、分段数、嵌入模型与索引状态。', tags: ['knowledge:read'] },
      { name: '知识库详情', path: '/knowledge/:id', file: 'knowledge-detail.html', icon: 'folder', desc: '文档管理 / 概览 / 配置三 Tab，含分段预览抽屉。', tags: ['knowledge:read'] },
      { name: '检索测试', path: '/knowledge/:id/test', file: 'knowledge-test.html', icon: 'search', desc: '查询参数 + 命中结果与相似度对比。', tags: ['knowledge:read'] },
      { name: '工具管理', path: '/tools', file: 'tools.html', icon: 'wrench', desc: '调用量、成功率、平均延迟与启停。', tags: ['tool:read'] },
      { name: '工具详情', path: '/tools/:id', file: 'tool-detail.html', icon: 'wrench', desc: 'Function Definition JSON、配置信息与在线测试。', tags: ['tool:read'] },
      { name: '对话日志', path: '/conversations', file: 'conversations.html', icon: 'chat', desc: '轮次、Token、成本、时长与满意度。', tags: ['conversation:read'] },
      { name: '对话详情', path: '/conversations/:id', file: 'conversation-detail.html', icon: 'route', desc: '对话内容与链路追踪分栏，逐步耗时可见。', tags: ['conversation:read'] }
    ]},
    { title: '数据统计', items: [
      { name: '用量统计', path: '/analytics', file: 'analytics-usage.html', icon: 'chart', desc: '总量趋势，并按 Agent / 模型双维度拆分。', tags: ['analytics:read'] },
      { name: '费用分析', path: '/analytics/costs', file: 'analytics-costs.html', icon: 'pieChart', desc: '费用构成、预算进度与阈值告警线。', tags: ['analytics:read'] },
      { name: '效果评估', path: '/analytics/evaluation', file: 'analytics-evaluation.html', icon: 'target', desc: '评分分布、Agent 排行与改进建议。', tags: ['analytics:read'] }
    ]},
    { title: '系统管理', items: [
      { name: '用户管理', path: '/system/users', file: 'system-users.html', icon: 'users', desc: '创建、分配角色、删除；删除前校验超管下限。', tags: ['user:read'] },
      { name: '角色管理', path: '/system/roles', file: 'system-roles.html', icon: 'shield', desc: '预置/自建区分，权限数统计与两道删除守卫。', tags: ['role:read'] },
      { name: '权限管理', path: '/system/permissions', file: 'system-permissions.html', icon: 'key', desc: '49 条权限码，按模块着色，含编码规范说明。', tags: ['permission:read'] },
      { name: 'API 密钥', path: '/system/api-keys', file: 'system-api-keys.html', icon: 'lock', desc: '权限范围、速率限制与过期管理。', tags: ['system:apikey'] },
      { name: '审计日志', path: '/system/audit', file: 'system-audit.html', icon: 'listChecks', desc: '用户、操作、模块、结果，含被拒操作。', tags: ['system:audit'] },
      { name: '告警规则', path: '/system/alerts', file: 'system-alerts.html', icon: 'bell', desc: '活跃告警 / 规则 / 历史三视图。', tags: ['system:alert'] },
      { name: '系统配置', path: '/system/settings', file: 'system-settings.html', icon: 'sliders', desc: '基本、模型、邮件三组配置。', tags: ['system:settings'] },
      { name: '无权限页', path: '(403)', file: 'forbidden.html', icon: 'lock', desc: '403 停留在原页并解释原因，不跳登录。', tags: ['错误态'] }
    ]}
  ];

  const card = function (i) {
    const allowed = !i.tags[0].match(/[:：]/) ? true : CG.has(i.tags[0]);
    return '<a class="gal-card" href="' + i.file + '">' +
      '<div class="gal-card-top"><span class="gal-ico">' + CG.icon(i.icon) + '</span>' +
      '<div class="u-minw-0"><div class="gal-name">' + CG.esc(i.name) + '</div>' +
      '<div class="gal-path">' + CG.esc(i.path) + '</div></div>' +
      (allowed ? '' : '<span class="badge badge-warning u-ml-auto">当前视角不可见</span>') +
      '</div>' +
      '<div class="gal-desc">' + CG.esc(i.desc) + '</div>' +
      '<div class="gal-tags">' + i.tags.map(function (t) { return '<span class="gal-tag">' + CG.esc(t) + '</span>'; }).join('') + '</div>' +
      '<span class="gal-shot">' + CG.icon('externalLink') + '打开页面 · PNG 见 shots/</span></a>';
  };

  CG.fill('page-body', groups.map(function (g) {
    return '<div class="u-mb-26"><div class="section-head">' +
      '<h2 class="section-title">' + CG.esc(g.title) + '</h2>' +
      '<span class="section-note">' + g.items.length + ' 个页面</span></div>' +
      '<div class="gal-grid">' + g.items.map(card).join('') + '</div></div>';
  }).join(''));

  const swatches = [
    ['天青 Azure', '#1B6FE0'], ['深靛 Azure 700', '#1257B4'], ['青蓝 Cyan', '#0AA6C9'],
    ['深海军蓝 Navy', '#0A1B2E'], ['墨色 Ink', '#0C1D30'], ['画布 Canvas', '#EDF3FA'],
    ['成功 Teal', '#0E9F87'], ['警告 Amber', '#B57607'], ['破坏 Rust', '#C0561A'], ['中性 Slate', '#5E7488']
  ];
  CG.extra().innerHTML =
    '<div class="u-h-26"></div>' +
    '<div class="grid grid-2 u-mb-22">' +
      CG.card('色彩令牌', '<div class="swatches">' + swatches.map(function (s) {
        return '<div class="swatch"><div class="swatch-c" style="--sw:' + s[1] + '"></div>' +
          '<div class="swatch-m"><div class="swatch-n">' + CG.esc(s[0]) + '</div><div class="swatch-v">' + s[1] + '</div></div></div>';
      }).join('') + '</div>' +
      '<div class="callout u-mt-14">' + CG.icon('info') +
      '<div><strong>红色与粉色被有意排除。</strong>破坏性语义（删除、失败、异常）改用琥珀-赭色 <code class="cell-mono">#C0561A</code> 表达 —— 既保持危险信号的辨识度，又不与品牌蓝产生冲突，同时规避色弱友好问题。</div></div>',
        { sub: '淡蓝主导，深海军蓝外壳' }) +
      CG.card('字体与层级', '<div class="type-scale">' + [
        ['34px / 620', '指标数字', 'u-mono u-fs-22 u-ls-tight', '86,412'],
        ['22px / 640', '页面标题', 'u-fs-xl u-fw-620', 'Agent 管理'],
        ['15px / 600', '区块标题', 'u-fs-lg u-fw-620', '按 Agent 统计'],
        ['13.5px / 400', '正文与表格', 'u-fs-sm', '检索策略由向量改为混合，Top K 上调至 5。'],
        ['12px / 500', '辅助说明', 'u-fs-xs u-c-ink-3', '较昨日 · 权限变更立即生效'],
        ['IBM Plex Mono', '数据与编码', 'u-mono u-fs-xs', 'agent:assign-permission']
      ].map(function (t) {
        return '<div class="type-row"><span class="type-spec">' + t[0] + '</span>' +
          '<span class="' + t[2] + '">' + CG.esc(t[3]) + '</span>' +
          '<span class="section-note u-ml-auto">' + CG.esc(t[1]) + '</span></div>';
      }).join('') + '</div>', { sub: 'Inter + IBM Plex Mono' }) +
    '</div>' +
    CG.card('权限视角演示', '<div class="callout is-warn u-mb-14">' + CG.icon('alert') +
      '<div>用右上角「演示视角」切换角色，可复现 <strong>验收项 7 / 7b / 11</strong>：viewer1 仅保留只读入口（含用户/角色/权限的只读页），看不到 API 密钥、审计日志、告警规则与系统配置，也无创建/删除按钮；operator1 能改不能删；admin 作为超管绕过全部校验，侧边栏显示全部菜单。</div></div>' +
      '<div class="table-wrap"><table class="tbl perm-matrix"><thead><tr>' +
        '<th>角色</th><th>权限码数</th><th>系统管理菜单</th><th>创建按钮</th><th>删除按钮</th><th>说明</th>' +
      '</tr></thead><tbody>' + CG.ROLES.map(function (r) {
        const saved = CG.roleId();
        CG.setRole(r.id);
        const n = CG.permissions().length;
        const sys = CG.NAV.system.some(function (i) { return CG.has(i.perm); });
        const cr = CG.has('agent:create'), de = CG.has('agent:delete');
        CG.setRole(saved);
        const yn = function (v) { return v ? '<td class="is-yes">✓ 有</td>' : '<td class="is-no">— 无</td>'; };
        return '<tr><td class="u-c-ink u-fw-540">' + CG.esc(r.label) + '</td>' +
          '<td class="col-num">' + n + ' / 49</td>' + yn(sys) + yn(cr) + yn(de) +
          '<td class="u-c-ink-2">' + CG.esc(r.note) + '</td></tr>';
      }).join('') + '</tbody></table></div>', { sub: '与 src/core/permission_codes.py 的模板一致' }) +
    '<div class="u-h-22"></div>' +
    CG.card('页面组织说明', '<div class="callout">' + CG.icon('info') +
      '<div>新增供应商、发布 Prompt、用户 / 角色 / 权限分配与删除确认以内联卡片或弹窗承载；其余创建 / 编辑 / 在线测试按钮为原型演示反馈（Toast）；文档管理与分段预览并入知识库详情页的 Tab 与抽屉；三种角色下的侧边栏差异由右上角「演示视角」实时切换。</div></div>', { sub: '与各模块实施计划书的页面清单对齐' });
});

/* ==========================================================================
   22. 各详情页
   ========================================================================== */
CG.register('agent-detail', function () {
  const a = CG.data.agents[0];
  const D = CG.data;
  CG.fill('page-body',
    '<div class="detail-head"><div class="detail-avatar">' + CG.icon('bot') + '</div>' +
      '<div class="detail-id"><div class="detail-name">' + CG.esc(a.name) + CG.statusBadge(D.agentStatus, a.status) + '</div>' +
      '<div class="detail-desc">' + CG.esc(a.desc) + '</div></div>' +
      '<div class="page-actions">' +
        '<a class="btn btn-default" href="agent-test.html">' + CG.icon('terminal') + '调试</a>' +
        '<a class="btn btn-default" href="agent-monitor.html">' + CG.icon('activity') + '监控</a>' +
        '<button class="btn btn-default" data-perm="agent:update" data-demo-submit="打开 Agent 编辑表单">' + CG.icon('pencil') + '编辑</button>' +
        '<button class="btn btn-primary" data-perm="agent:publish" data-demo-submit="已停止 Agent">' + CG.icon('pause') + '停止</button>' +
      '</div></div>' +
    CG.kpiBand([
      { label: '7 日调用量', value: '12,847', unit: '次', delta: '+12.5%', dir: 'up', note: '较上周期', accent: 'var(--azure)' },
      { label: '成功率', value: '98.5', unit: '%', delta: '+0.3%', dir: 'up', note: '较上周期', accent: 'var(--teal)' },
      { label: '当前版本', value: 'v1.3', unit: '', delta: '2026-12-16 发布', dir: 'flat', note: 'admin', accent: 'var(--violet)' }
    ]) +
    '<div class="card u-ov-hidden"><div data-tabs="agent">' +
      '<div class="u-px-18"><div class="tabs u-m-0">' +
        '<button class="tab is-on" data-tab="cfg">配置</button>' +
        '<button class="tab" data-tab="ver">版本历史 <span class="tab-n">4</span></button>' +
      '</div></div>' +
      '<div data-panel="cfg" data-panel-group="agent" class="u-pad-18">' +
        '<div class="grid grid-2">' +
          '<div>' + '<div class="section-head"><span class="section-title">基本信息</span></div>' +
            '<div class="desc-list cols-1">' +
            '<div class="desc-item"><div class="desc-key">Agent 类型</div><div class="desc-val">' + CG.esc(D.agentTypes[a.type]) + '</div></div>' +
            '<div class="desc-item"><div class="desc-key">模型</div><div class="desc-val is-mono">' + CG.esc(a.model) + '</div></div>' +
            '<div class="desc-item"><div class="desc-key">创建人</div><div class="desc-val is-mono">' + CG.esc(a.createdBy) + '</div></div>' +
            '<div class="desc-item"><div class="desc-key">创建时间</div><div class="desc-val is-mono">' + CG.esc(a.createdAt) + '</div></div>' +
            '<div class="desc-item"><div class="desc-key">更新时间</div><div class="desc-val is-mono">' + CG.esc(a.updatedAt) + '</div></div>' +
            '</div></div>' +
          '<div>' + '<div class="section-head"><span class="section-title">模型配置</span>' +
            '<span class="section-note">来自 config 字段</span></div>' +
            '<div class="kv">' + Object.keys(D.agentConfig).map(function (k) {
              return '<span class="k">' + CG.esc(k) + '</span>: ' + CG.esc(D.agentConfig[k]);
            }).join('\n') + '</div></div>' +
        '</div></div>' +
      '<div data-panel="ver" data-panel-group="agent" hidden class="u-pad-18">' +
        '<div class="timeline">' + D.agentVersions.map(function (v) {
          return '<div class="tl-item' + (v.current ? '' : '') + '"><span class="tl-dot"></span>' +
            '<div class="tl-head"><span class="tl-title">' + CG.esc(v.version) + '</span>' +
            (v.current ? '<span class="badge badge-success">当前版本</span>' : '<span class="badge badge-neutral">历史版本</span>') +
            '<span class="tl-time">' + CG.esc(v.publishedAt) + ' · ' + CG.esc(v.by) + '</span>' +
            (v.current ? '' : '<button class="link-act" data-perm="agent:publish" data-demo-submit="已回滚到 ' + CG.esc(v.version) + '">回滚</button>') +
            '</div><div class="tl-body">' + CG.esc(v.changelog) + '</div></div>';
        }).join('') + '</div>' +
        '<div class="u-mt-14"><a class="btn btn-default btn-sm" href="agent-versions.html">' + CG.icon('branch') + '查看完整版本列表</a></div>' +
      '</div></div></div>');
});

CG.register('agent-versions', function () {
  const D = CG.data;
  CG.fill('page-body', CG.card(null, '', { flush: true }).replace('<div class="card-body flush"></div>',
    '<div class="card-body flush"><div class="toolbar">' +
      '<a class="btn btn-ghost btn-sm" href="agent-detail.html">' + CG.icon('arrowLeft') + '返回 Agent 详情</a>' +
      '<span class="spacer"></span><span class="section-note">共 4 个版本 · 发布走权限码 <code class="cell-mono">agent:publish</code></span>' +
    '</div>' +
    '<div class="table-wrap"><table class="tbl"><thead><tr>' +
      '<th>版本</th><th>发布时间</th><th>发布人</th><th>状态</th><th>变更说明</th><th class="col-act">操作</th>' +
    '</tr></thead><tbody>' + D.agentVersions.map(function (v) {
      return '<tr data-row data-search="' + CG.esc(v.version + ' ' + v.by + ' ' + v.changelog) + '"><td><span class="badge-outline">' + CG.esc(v.version) + '</span></td>' +
        '<td class="cell-mono nowrap">' + CG.esc(v.publishedAt) + '</td>' +
        '<td><span class="cell-mono">' + CG.esc(v.by) + '</span></td>' +
        '<td>' + (v.current ? CG.badge('当前版本', 'success') : CG.badge('历史版本', 'neutral')) + '</td>' +
        '<td class="u-c-ink-2">' + CG.esc(v.changelog) + '</td>' +
        '<td class="col-act">' + (v.current ? '<span class="link-act muted">—</span>'
          : '<button class="link-act" data-perm="agent:publish" data-demo-submit="已回滚到 ' + CG.esc(v.version) + '">回滚</button>') + '</td></tr>';
    }).join('') + '</tbody></table></div>' + CG.pager() + '</div>'));
});

CG.register('agent-test', function () {
  const D = CG.data;
  const chat = D.agentTestChat.map(function (m) {
    return '<div class="chat-row' + (m.role === 'user' ? ' is-user' : '') + '">' +
      '<span class="chat-av ' + (m.role === 'user' ? 'is-me' : 'is-ai') + '">' + (m.role === 'user' ? '我' : 'AI') + '</span>' +
      '<div><div class="chat-bubble u-pre-wrap">' + CG.esc(m.text) + '</div>' +
      '<div class="chat-meta">' + CG.esc(m.time) + (m.tokens ? ' · ' + m.tokens + ' Token' : '') + '</div></div></div>';
  }).join('');

  const chain = D.agentTestChain.map(function (s, i) {
    return '<div class="step"><span class="step-n">' + (i + 1) + '</span><div class="step-body">' +
      '<div class="step-title">' + CG.esc(s.title) + '</div>' +
      '<div class="step-note">' + CG.esc(s.note) + '</div></div></div>';
  }).join('');

  const ret = D.agentRetrieval.map(function (r) {
    return '<div class="debug-item"><div class="row"><span class="u-flex-1 u-fs-sm u-fw-540 u-c-ink">' + CG.esc(r.doc) + '</span>' +
      '<span class="badge badge-info">相似度 ' + r.score + '</span></div>' +
      '<div class="u-fs-xs u-c-ink-3 u-mt-5">第 ' + r.position + ' 段</div>' +
      '<div class="u-fs-sm u-c-ink-2 u-mt-5 u-lh-165">' + CG.esc(r.snippet) + '</div></div>';
  }).join('');

  CG.fill('page-body',
    '<a class="back-link" href="agent-detail.html">' + CG.icon('arrowLeft') + '返回 Agent 详情</a>' +
    '<div class="test-layout">' +
      '<section class="card chat-panel">' +
        '<div class="card-head"><div><div class="card-title">对话窗口</div>' +
          '<div class="card-sub">智能客服Agent · v1.3 · gpt-4o</div></div>' +
          '<span class="spacer"></span><button class="btn btn-default btn-sm" data-demo-submit="已清空会话">' + CG.icon('refresh') + '清空</button></div>' +
        '<div class="chat">' + chat + '</div>' +
        '<div class="composer"><input class="input u-flex-1" placeholder="输入消息，回车发送…">' +
          '<button class="btn btn-primary" data-demo-submit="已发送（Demo）">' + CG.icon('play') + '发送</button></div>' +
      '</section>' +
      '<div class="stack">' +
        '<section class="card"><div class="card-head"><div class="card-title">调试面板</div></div>' +
          '<div class="card-body u-pt-6">' +
            '<div data-tabs="dbg"><div class="tabs u-mb-6">' +
              '<button class="tab is-on" data-tab="chain">推理链路</button>' +
              '<button class="tab" data-tab="rt">知识检索 <span class="tab-n">3</span></button>' +
              '<button class="tab" data-tab="tool">工具调用</button>' +
              '<button class="tab" data-tab="raw">原始响应</button>' +
            '</div>' +
            '<div data-panel="chain" data-panel-group="dbg" class="u-pt-6">' + chain +
              '<div class="row u-gap-18 u-mt-12 u-pt-12 u-bt-line">' +
              '<span class="debug-k">输入 Token<div class="debug-v">1,616</div></span>' +
              '<span class="debug-k">输出 Token<div class="debug-v">89</div></span>' +
              '<span class="debug-k">总延迟<div class="debug-v">1.21s</div></span></div></div>' +
            '<div data-panel="rt" data-panel-group="dbg" hidden class="u-pt-6">' + ret + '</div>' +
            '<div data-panel="tool" data-panel-group="dbg" hidden class="u-pt-6">' +
              '<div class="empty u-pad-32-12">' + CG.icon('wrench') +
              '<div class="empty-title">本次对话未调用工具</div>' +
              '<div class="empty-note">该 Agent 已启用工具调用，本次问答未命中任何工具触发条件。</div></div></div>' +
            '<div data-panel="raw" data-panel-group="dbg" hidden class="u-pt-6">' +
              '<div class="kv">' + CG.esc(JSON.stringify(D.agentRawResponse, null, 2)) + '</div></div>' +
          '</div></section>' +
        '<section class="card"><div class="card-head"><div class="card-title">参数覆盖</div>' +
          '<span class="spacer"></span><button class="btn btn-ghost btn-sm" data-demo-submit="参数已重置">重置参数</button></div>' +
          '<div class="card-body"><div class="field-grid">' +
            '<div class="field"><label class="field-label">Temperature</label><input class="input" value="0.7"></div>' +
            '<div class="field"><label class="field-label">Top K</label><input class="input" value="5"></div>' +
            '<div class="field field-full"><label class="field-label">模型</label><select class="select-sm u-w-full">' +
              '<option>gpt-4o</option><option>claude-sonnet-5</option><option>qwen-max</option></select></div>' +
          '</div></div></section>' +
      '</div>' +
    '</div>');
});

CG.register('agent-monitor', function () {
  const M = CG.data.agentMonitor;
  const maxLat = Math.max.apply(null, M.latencyBuckets.map(function (b) { return b.v; }));
  const cols = M.latencyBuckets.map(function (b) {
    return '<div class="col"><i class="u-h-var" style="--h:' + Math.round((b.v / maxLat) * 100) + '%"></i><span>' + CG.esc(b.label) + '</span></div>';
  }).join('');

  const recent = M.recent.map(function (r) {
    return '<tr><td class="cell-mono">' + CG.esc(r.time) + '</td>' +
      '<td class="col-num">' + CG.esc(r.duration) + '</td>' +
      '<td class="col-num">' + CG.esc(r.tokens) + '</td>' +
      '<td>' + (r.status === 'ok' ? CG.badge('成功', 'success') : CG.badge('失败', 'danger')) + '</td></tr>';
  }).join('');

  CG.fill('page-body',
    '<a class="back-link" href="agent-detail.html">' + CG.icon('arrowLeft') + '返回 Agent 详情</a>' +
    CG.kpiBand(M.kpi) +
    '<div class="grid grid-2-1 u-mb-16">' +
      CG.card('调用量趋势', CG.areaChart(CG.data.dashboard.throughput.slice(12), { labels: ['12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00','23:00'] }),
        { sub: '单位：调用次数 / 小时',
          actions: '<div class="segmented" data-seg><button data-seg-note="1 小时视图已切换（静态模拟数据）">1 小时</button><button data-seg-note="24 小时视图已切换（静态模拟数据）">24 小时</button><button class="is-on" data-seg-note="7 天视图已切换（静态模拟数据）">7 天</button><button data-seg-note="30 天视图已切换（静态模拟数据）">30 天</button></div>' }) +
      CG.card('错误构成', '<div class="donut-wrap">' + CG.donut(M.errorMix) + CG.legend(M.errorMix) + '</div>', { sub: '近 7 天' }) +
    '</div>' +
    '<div class="grid grid-2-1">' +
      CG.card('延迟分布', '<div class="col-chart">' + cols + '</div>', { sub: '单位：千次调用' }) +
      CG.card('最近调用', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>时间</th><th class="col-num">延迟</th><th class="col-num">Token</th><th>结果</th>' +
      '</tr></thead><tbody>' + recent + '</tbody></table></div>', { flush: true, sub: '最近 5 次' }) +
    '</div>');
});

CG.register('knowledge-detail', function () {
  const k = CG.data.knowledgeBases[0];
  const D = CG.data;
  const docRows = D.documents.map(function (d) {
    return '<tr data-row data-search="' + CG.esc(d.name) + '" data-status="' + d.status + '">' +
      '<td>' + CG.titleCell(d.name, d.error || (d.by + ' 上传')) + '</td>' +
      '<td><span class="badge-outline">' + CG.esc(d.type.toUpperCase()) + '</span></td>' +
      '<td class="col-num">' + CG.esc(d.size) + '</td>' +
      '<td class="col-num">' + (d.segments || '—') + '</td>' +
      '<td>' + CG.statusBadge(D.docStatus, d.status) + '</td>' +
      '<td class="cell-mono nowrap">' + CG.esc(d.uploadedAt) + '</td>' +
      '<td class="col-act"><div class="row-actions hover-actions">' +
        '<button class="icon-act is-primary" title="查看分段" ' + (d.status === 'completed' ? 'data-drawer-open="d-seg"' : 'disabled') + '>' + CG.icon('eye') + '</button>' +
        (d.status === 'failed' ? '<button class="icon-act" title="重试" data-perm="knowledge:upload" data-demo-submit="已重新提交解析">' + CG.icon('refresh') + '</button>' : '') +
        '<button class="icon-act is-danger" title="删除" data-perm="knowledge:delete" data-del="' + CG.esc(d.name) + '">' + CG.icon('trash') + '</button>' +
      '</div></td></tr>';
  }).join('');

  CG.fill('page-body',
    '<div class="detail-head"><div class="detail-avatar">' + CG.icon('database') + '</div>' +
      '<div class="detail-id"><div class="detail-name">' + CG.esc(k.name) + CG.statusBadge(D.kbStatus, k.status) + '</div>' +
      '<div class="detail-desc">' + CG.esc(k.desc) + '</div></div>' +
      '<div class="page-actions">' +
        '<a class="btn btn-default" href="knowledge-test.html" data-perm="knowledge:test">' + CG.icon('search') + '检索测试</a>' +
        '<button class="btn btn-primary" data-perm="knowledge:upload" data-demo-submit="打开文档上传（MinIO 硬依赖）">' + CG.icon('upload') + '上传文档</button>' +
      '</div></div>' +
    '<div class="card u-ov-hidden"><div data-tabs="kb">' +
      '<div class="u-px-18"><div class="tabs u-m-0">' +
        '<button class="tab is-on" data-tab="docs">文档管理 <span class="tab-n">7 / 24</span></button>' +
        '<button class="tab" data-tab="ov">概览</button>' +
        '<button class="tab" data-tab="cfg">配置</button>' +
      '</div></div>' +
      '<div data-panel="docs" data-panel-group="kb">' +
        '<div class="toolbar u-bt-0">' + CG.searchBox('搜索文档名称…') +
          '<select class="select-sm" data-status-filter><option value="*">全部状态</option>' +
          '<option value="completed">已完成</option><option value="processing">处理中</option>' +
          '<option value="pending">等待中</option><option value="failed">失败</option></select>' +
          '<span class="spacer"></span><span class="section-note">共 <strong data-count>0</strong> 份（展示最近 7 份）</span>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>文件名</th><th>类型</th><th class="col-num">大小</th><th class="col-num">分段数</th>' +
          '<th>状态</th><th>上传时间</th><th class="col-act">操作</th>' +
        '</tr></thead><tbody>' + docRows + '</tbody></table></div>' +
        CG.pager() + '</div>' +
      '<div data-panel="ov" data-panel-group="kb" hidden class="u-pad-18">' +
        CG.kpiBand([
          { label: '文档数', value: '24', unit: '份', delta: '+2', dir: 'up', note: '本周', accent: 'var(--azure)' },
          { label: '分段数', value: '1,863', unit: '段', delta: '+412', dir: 'up', note: '本月', accent: 'var(--violet)' },
          { label: 'Embedding 模型', value: '3-small', unit: '', delta: '1536 维', dir: 'flat', note: 'OpenAI', accent: 'var(--teal)' },
          { label: '状态', value: '就绪', unit: '', delta: '索引完成', dir: 'flat', note: '可检索', accent: 'var(--cyan)' }
        ]).replace('margin-bottom:18px', 'margin-bottom:14px') +
        '<div class="desc-list cols-3">' + [
          ['分段方式', D.chunkMethods[k.chunkMethod]], ['分段大小', k.chunkSize + ' tokens'], ['重叠大小', k.chunkOverlap + ' tokens'],
          ['检索策略', D.retrievalStrategies[k.retrievalStrategy]], ['Top K', String(k.topK)], ['相似度阈值', String(k.similarityThreshold)],
          ['创建人', k.createdBy], ['创建时间', k.createdAt], ['更新时间', k.updatedAt]
        ].map(function (x) {
          return '<div class="desc-item"><div class="desc-key">' + CG.esc(x[0]) + '</div>' +
            '<div class="desc-val' + (x[0].indexOf('时间') >= 0 ? ' is-mono' : '') + '">' + CG.esc(x[1]) + '</div></div>';
        }).join('') + '</div></div>' +
      '<div data-panel="cfg" data-panel-group="kb" hidden class="u-pad-18">' +
        '<div class="grid grid-2">' +
          '<div><div class="section-head"><span class="section-title">Embedding 模型</span></div>' +
            '<div class="field field-full"><label class="field-label">模型</label><select class="select-sm u-w-full">' +
              '<option>text-embedding-3-small（1536 维）</option><option>text-embedding-3-large（3072 维）</option>' +
              '<option>text-embedding-ada-002（1536 维）</option></select></div></div>' +
          '<div><div class="section-head"><span class="section-title">分段策略</span></div><div class="field-grid">' +
            '<div class="field"><label class="field-label">分段方式</label><select class="select-sm u-w-full">' +
              '<option>按段落</option><option>按句子</option><option>固定长度</option></select></div>' +
            '<div class="field"><label class="field-label">分段大小 (tokens)</label><input class="input" value="500"></div>' +
            '<div class="field"><label class="field-label">重叠大小 (tokens)</label><input class="input" value="50"></div>' +
            '<div class="field"><label class="field-label">—</label><span class="field-hint">修改分段策略需重新索引全部文档</span></div>' +
          '</div></div>' +
          '<div class="field-full"><div class="section-head"><span class="section-title">检索策略</span></div><div class="field-grid-3">' +
            '<div class="field"><label class="field-label">检索方式</label><select class="select-sm u-w-full">' +
              '<option>混合检索 (hybrid)</option><option>向量检索 (vector)</option><option>全文检索 (fulltext)</option></select></div>' +
            '<div class="field"><label class="field-label">Top K</label><input class="input" value="5"></div>' +
            '<div class="field"><label class="field-label">相似度阈值</label><input class="input" value="0.7"></div>' +
          '</div></div>' +
        '</div>' +
        '<div class="u-mt-16"><button class="btn btn-primary" data-perm="knowledge:update" data-demo-submit="已保存知识库配置">保存配置</button></div>' +
      '</div>' +
    '</div></div>' +
    '<div class="drawer-backdrop" id="d-seg-bg" hidden></div>' +
    '<aside class="drawer" id="d-seg" hidden>' +
      '<div class="drawer-head"><div><div class="modal-title">分段预览</div>' +
        '<div class="card-sub">产品手册_v3.pdf · 412 个分段（展示前 5 个）</div></div>' +
        '<span class="spacer u-flex-1"></span><button class="modal-x" data-drawer-close>' + CG.icon('x') + '</button></div>' +
      '<div class="drawer-body">' + D.segments.map(function (s) {
        return '<div class="card u-mb-10"><div class="card-body u-pad-14">' +
          '<div class="row u-gap-9 u-mb-8">' +
            '<span class="code-pill">#' + s.position + '</span>' +
            '<span class="tab-n">' + s.words + ' 字</span>' +
            '<span class="tab-n">' + s.tokens + ' Token</span>' +
            '<span class="tab-n">命中 ' + s.hits + ' 次</span>' +
            '<span class="spacer u-flex-1"></span>' +
            '<button class="link-act" data-perm="knowledge:update" data-demo-submit="打开分段编辑">编辑</button>' +
          '</div>' +
          '<div class="u-fs-sm u-c-ink-2 u-lh-17">' + CG.esc(s.content) + '</div>' +
        '</div></div>';
      }).join('') + '</div></aside>');
});

CG.register('knowledge-test', function () {
  const R = CG.data.retrievalResult;
  CG.fill('page-body',
    '<a class="back-link" href="knowledge-detail.html">' + CG.icon('arrowLeft') + '返回知识库详情</a>' +
    '<div class="test-layout">' +
      '<section class="card"><div class="card-head"><div><div class="card-title">查询</div>' +
        '<div class="card-sub">产品手册库 · 混合检索</div></div></div>' +
        '<div class="card-body"><div class="field"><label class="field-label">查询内容</label>' +
          '<textarea class="textarea">' + CG.esc(R.query) + '</textarea></div>' +
          '<div class="field-grid u-mt-14">' +
            '<div class="field"><label class="field-label">检索策略</label><select class="select-sm u-w-full">' +
              '<option>混合检索 (hybrid)</option><option>向量检索 (vector)</option><option>全文检索 (fulltext)</option></select></div>' +
            '<div class="field"><label class="field-label">Top K</label><input class="input" value="5"></div>' +
            '<div class="field"><label class="field-label">相似度阈值</label><input class="input" value="0.7"></div>' +
          '</div>' +
          '<div class="u-mt-16"><button class="btn btn-primary" data-perm="knowledge:test" data-demo-submit="检索完成：命中 4 条，耗时 0.42s">' +
            CG.icon('search') + '开始检索</button></div>' +
        '</div></section>' +
      '<section class="card"><div class="card-head"><div class="card-title">检索结果</div>' +
        '<span class="spacer"></span><span class="chart-note">' + CG.icon('clock') + '耗时 ' + R.elapsed + 's · ' + R.hits.length + ' 条</span></div>' +
        '<div class="card-body">' + R.hits.map(function (h) {
          return '<div class="card u-mb-10"><div class="card-body u-pad-14">' +
            '<div class="row u-gap-9 u-mb-7">' +
              '<span class="code-pill"># ' + h.rank + '</span>' +
              '<span class="badge ' + (h.score >= 0.8 ? 'badge-success' : h.score >= 0.7 ? 'badge-info' : 'badge-neutral') + '">相似度 ' + h.score + '</span>' +
              '<span class="section-note">' + CG.esc(h.doc) + ' · 第 ' + h.position + ' 段</span>' +
            '</div>' +
            '<div class="u-fs-sm u-c-ink-2 u-lh-17">' + CG.esc(h.content) + '</div>' +
          '</div></div>';
        }).join('') + '</div></section>' +
    '</div>');
});

CG.register('tool-detail', function () {
  const t = CG.data.tools[0];
  const D = CG.data;
  const params = t.fn.parameters.properties;
  CG.fill('page-body',
    '<div class="detail-head"><div class="detail-avatar">' + CG.icon('wrench') + '</div>' +
      '<div class="detail-id"><div class="detail-name">' + CG.esc(t.name) + CG.statusBadge(D.toolStatus, t.status) +
        '<span class="badge-outline">' + CG.esc(D.toolTypes[t.type]) + '</span></div>' +
      '<div class="detail-desc">' + CG.esc(t.desc) + '</div></div>' +
      '<div class="page-actions">' +
        '<button class="btn btn-default" data-perm="tool:update" data-demo-submit="打开工具编辑表单">' + CG.icon('pencil') + '编辑</button>' +
        '<button class="btn btn-default" data-perm="tool:update" data-demo-submit="已停用工具">' + CG.icon('pause') + '停用</button>' +
      '</div></div>' +
    CG.kpiBand([
      { label: '7 日调用量', value: '8,421', unit: '次', delta: '+8.1%', dir: 'up', note: '较上周期', accent: 'var(--azure)' },
      { label: '成功率', value: '99.2', unit: '%', delta: '+0.2%', dir: 'up', note: '较上周期', accent: 'var(--teal)' },
      { label: '平均延迟', value: '168', unit: 'ms', delta: '-12ms', dir: 'up', note: '较上周期', accent: 'var(--cyan)' }
    ]) +
    '<div class="card u-ov-hidden"><div data-tabs="tool">' +
      '<div class="u-px-18"><div class="tabs u-m-0">' +
        '<button class="tab is-on" data-tab="detail">详情</button>' +
        '<button class="tab" data-tab="test">测试</button>' +
      '</div></div>' +
      '<div data-panel="detail" data-panel-group="tool" class="u-pad-18">' +
        '<div class="grid grid-2">' +
          '<div><div class="section-head"><span class="section-title">基本信息</span></div>' +
            '<div class="desc-list cols-1">' +
              '<div class="desc-item"><div class="desc-key">工具类型</div><div class="desc-val">' + CG.esc(D.toolTypes[t.type]) + '</div></div>' +
              '<div class="desc-item"><div class="desc-key">状态</div><div class="desc-val">' + D.toolStatus[t.status][0] + '</div></div>' +
              '<div class="desc-item"><div class="desc-key">创建人</div><div class="desc-val is-mono">' + CG.esc(t.createdBy) + '</div></div>' +
              '<div class="desc-item"><div class="desc-key">更新时间</div><div class="desc-val is-mono">' + CG.esc(t.updatedAt) + '</div></div>' +
            '</div>' +
            '<div class="section-head u-mt-18"><span class="section-title">参数定义</span></div>' +
            '<div class="table-wrap"><table class="tbl"><thead><tr><th>参数名</th><th>类型</th><th>必填</th><th>描述</th></tr></thead><tbody>' +
            Object.keys(params).map(function (p) {
              return '<tr><td class="cell-mono u-c-ink">' + CG.esc(p) + '</td>' +
                '<td><span class="badge-outline">' + CG.esc(params[p].type) + '</span></td>' +
                '<td>' + (t.fn.parameters.required.indexOf(p) >= 0 ? CG.badge('必填', 'warning') : CG.badge('可选', 'neutral')) + '</td>' +
                '<td class="u-c-ink-2">' + CG.esc(params[p].description || '—') + '</td></tr>';
            }).join('') + '</tbody></table></div></div>' +
          '<div><div class="section-head"><span class="section-title">Function Definition</span>' +
            '<span class="section-note">传给模型的 JSON Schema</span></div>' +
            '<div class="kv">' + CG.esc(JSON.stringify(t.fn, null, 2)) + '</div>' +
            '<div class="section-head u-mt-18"><span class="section-title">配置信息</span></div>' +
            '<div class="kv">' + CG.esc(JSON.stringify(t.config, null, 2)) + '</div></div>' +
        '</div></div>' +
      '<div data-panel="test" data-panel-group="tool" hidden class="u-pad-18">' +
        '<div class="grid grid-2">' +
          '<div><div class="field"><label class="field-label">参数输入 (JSON)</label>' +
            '<textarea class="textarea mono u-minh-150">{\n  "user_id": "U-20261217-004",\n  "fields": ["name", "plan", "seats", "expire_at"]\n}</textarea></div>' +
            '<div class="u-mt-14"><button class="btn btn-primary" data-perm="tool:execute" data-demo-submit="执行成功：耗时 162ms">' +
              CG.icon('play') + '执行测试</button></div></div>' +
          '<div><div class="section-head"><span class="section-title">测试结果</span>' +
            '<span class="spacer u-flex-1"></span><span class="badge badge-success">成功</span>' +
            '<span class="chart-note">' + CG.icon('clock') + '162 ms</span></div>' +
            '<div class="kv">' + CG.esc(JSON.stringify({
              ok: true, latency_ms: 162,
              output: { user_id: 'U-20261217-004', name: '张伟', plan: '企业版', seats: 20, expire_at: '2027-06-30' }
            }, null, 2)) + '</div></div>' +
        '</div></div>' +
    '</div></div>');
});

CG.register('conversation-detail', function () {
  const C = CG.data.conversationDetail;
  const turns = C.turns.map(function (t) {
    return '<div class="chat-row' + (t.role === 'user' ? ' is-user' : '') + '">' +
      '<span class="chat-av ' + (t.role === 'user' ? 'is-me' : 'is-ai') + '">' + (t.role === 'user' ? CG.esc(C.user.charAt(0).toUpperCase()) : 'AI') + '</span>' +
      '<div><div class="chat-bubble">' + CG.esc(t.text) + '</div>' +
      '<div class="chat-meta">' + CG.esc(t.time) + (t.tokens ? ' · ' + t.tokens + ' Token' : '') + '</div></div></div>';
  }).join('');

  const traces = C.traces.map(function (t, i) {
    const typeLabel = { receive: '接收', retrieval: '检索', prompt_build: '拼装', llm_call: '模型调用', tool_call: '工具', response: '返回' }[t.type] || t.type;
    return '<div class="tl-item' + (t.ok ? ' is-ok' : ' is-err') + '"><span class="tl-dot"></span>' +
      '<div class="tl-head"><span class="code-pill">' + (i + 1) + '</span>' +
      '<span class="tl-title">' + CG.esc(t.name) + '</span>' +
      '<span class="badge-outline">' + CG.esc(typeLabel) + '</span>' +
      '<span class="spacer u-flex-1"></span>' +
      '<span class="tl-time">' + t.ms + ' ms</span>' +
      (t.ok ? '<span class="badge badge-success">成功</span>' : '<span class="badge badge-danger">失败</span>') + '</div>' +
      '<div class="tl-body">' + CG.esc(t.meta) + '</div></div>';
  }).join('');

  CG.fill('page-body',
    '<a class="back-link" href="conversations.html">' + CG.icon('arrowLeft') + '返回对话日志</a>' +
    '<div class="detail-head"><div class="detail-avatar">' + CG.icon('chat') + '</div>' +
      '<div class="detail-id"><div class="detail-name">对话 <span class="mono">' + CG.esc(C.id) + '</span> ' + CG.statusBadge(CG.data.convStatus, C.status) + '</div>' +
      '<div class="detail-desc">' + CG.esc(C.agent) + ' · 用户 <span class="mono">' + CG.esc(C.user) + '</span> · ' + CG.esc(C.startedAt) + '</div></div>' +
      '<div class="page-actions"><button class="btn btn-default" data-demo-submit="已导出对话记录（Demo）">' + CG.icon('download') + '导出</button></div></div>' +
    CG.kpiBand(C.kpi) +
    '<div class="grid grid-5-7 u-ai-start">' +
      '<section class="card"><div class="card-head"><div><div class="card-title">对话内容</div>' +
        '<div class="card-sub">共 6 轮 · 点击 Assistant 轮次可查看对应链路</div></div></div>' +
        '<div class="chat">' + turns + '</div></section>' +
      '<section class="card"><div class="card-head"><div class="card-title">链路追踪</div>' +
        '<span class="spacer"></span><span class="chart-note">' + CG.icon('clock') + '总计 1.234s</span></div>' +
        '<div class="card-body u-pt-6"><div class="timeline">' + traces + '</div></div></section>' +
    '</div>');
});

CG.register('prompt-versions', function () {
  const D = CG.data;
  const p = D.prompts[0];
  CG.fill('page-body',
    '<a class="back-link" href="prompts.html">' + CG.icon('arrowLeft') + '返回 Prompt 列表</a>' +
    '<div class="detail-head"><div class="detail-avatar">' + CG.icon('fileText') + '</div>' +
      '<div class="detail-id"><div class="detail-name">' + CG.esc(p.name) + '<span class="badge-outline">' + CG.esc(p.version) + '</span>' +
      CG.statusBadge(D.promptStatus, p.status) + '</div>' +
      '<div class="detail-desc">' + CG.esc(p.desc) + '</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" data-perm="prompt:publish" data-modal-open="m-pub">' + CG.icon('upload') + '发布新版本</button></div></div>' +
    '<div class="grid grid-1-2 u-ai-start">' +
      CG.card('版本列表', '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>版本</th><th>发布时间</th><th>状态</th><th class="col-act">操作</th></tr></thead><tbody>' +
        D.promptVersions.map(function (v, i) {
          return '<tr' + (i === 0 ? ' class="u-bg-azure-050"' : '') + '>' +
            '<td><span class="badge-outline">' + CG.esc(v.version) + '</span></td>' +
            '<td class="cell-mono nowrap">' + CG.esc(v.publishedAt) + '</td>' +
            '<td>' + (v.current ? CG.badge('当前', 'success') : CG.badge('历史', 'neutral')) + '</td>' +
            '<td class="col-act">' + (v.current ? '<span class="link-act muted">—</span>'
              : '<button class="link-act" data-perm="prompt:publish" data-demo-submit="已回滚到 ' + CG.esc(v.version) + '">回滚</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div>', { flush: true }) +
      CG.card('v1.4 内容', '<div class="field-hint u-mb-8">变更说明：' +
        CG.esc(D.promptVersions[0].changelog) + '</div>' +
        '<div class="kv is-dark">' + CG.esc(p.content) + '</div>' +
        '<div class="section-head u-mt-18"><span class="section-title">变量</span></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>变量</th><th>类型</th><th>必填</th></tr></thead><tbody>' +
        p.variables.map(function (v) {
          return '<tr><td class="cell-mono u-c-ink">{{' + CG.esc(v.name) + '}}</td>' +
            '<td><span class="badge-outline">' + CG.esc(v.type) + '</span></td>' +
            '<td>' + (v.required ? CG.badge('必填', 'warning') : CG.badge('可选', 'neutral')) + '</td></tr>';
        }).join('') + '</tbody></table></div>', { sub: '当前发布版本' }) +
    '</div>');

  CG.extra().innerHTML = CG.modal('m-pub', {
    title: '发布 Prompt',
    desc: '发布后创建新版本快照并置为当前版本，旧版本保留可回滚。',
    body: '<div class="field"><label class="field-label">版本号</label><input class="input mono" value="v1.5"></div>' +
      '<div class="field"><label class="field-label">变更说明（可选）</label>' +
      '<textarea class="textarea" placeholder="说明这次改了什么，便于日后回滚时判断"></textarea></div>',
    foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
          '<button class="btn btn-primary" data-demo-confirm="已发布 v1.5">确认发布</button>'
  });
});
