/* ==========================================================================
   辰光 Agent · 原型运行时
   职责：渲染外壳（侧边栏 / 顶栏 / 面包屑）、权限显隐、通用交互（分页 / 筛选 /
        模态框 / 抽屉 / 下拉 / Tab / Toast），并按页面名调用页面渲染器。
   原型说明：所有数据均来自 assets/js/mock-data.js，无后端请求。
   ========================================================================== */
window.CG = window.CG || {};

/* ==========================================================================
   1. 图标
   ========================================================================== */
CG.ICONS = {
  dashboard: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  bot: '<rect x="4" y="7.5" width="16" height="12" rx="3"/><path d="M12 3.5v4"/><circle cx="9" cy="13.5" r="1.2"/><circle cx="15" cy="13.5" r="1.2"/><path d="M2 12v3M22 12v3"/>',
  brain: '<path d="M9.5 4.5A3 3 0 0 0 6.6 8 3 3 0 0 0 5 13a3 3 0 0 0 2 4.6A2.8 2.8 0 0 0 12 19V5.6a2 2 0 0 0-2.5-1.1z"/><path d="M14.5 4.5A3 3 0 0 1 17.4 8 3 3 0 0 1 19 13a3 3 0 0 1-2 4.6A2.8 2.8 0 0 1 12 19"/><path d="M9 9.5h-2M15 9.5h2M9.6 14h-2.2M14.6 14h2"/>',
  fileText: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 16.5h4.5"/>',
  database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  wrench: '<path d="M15.6 3.4a5 5 0 0 0-4.7 8L4 18.3a1.6 1.6 0 0 0 2.2 2.2l6.9-6.9a5 5 0 0 0 7.9-4.6l-3 3-2.6-.6-.6-2.6z"/>',
  chat: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4z"/>',
  chart: '<path d="M5.5 20v-6.5M12 20V4.5M18.5 20v-9M20.5 20H3.5"/>',
  settings: '<path d="M10.6 3h2.8l.4 2.2 2 .8 1.9-1.1 2 2-1.1 1.9.8 2 2.2.4v2.8l-2.2.4-.8 2 1.1 1.9-2 2-1.9-1.1-2 .8-.4 2.2h-2.8l-.4-2.2-2-.8-1.9 1.1-2-2 1.1-1.9-.8-2L3 13.4v-2.8l2.2-.4.8-2L4.9 6.4l2-2 1.9 1.1 2-.8z"/><circle cx="12" cy="12" r="2.8"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.5-3.2 3-5 6-5s5.5 1.8 6 5"/><path d="M16 5.4a3.2 3.2 0 0 1 0 5.6"/><path d="M17.5 14.8c2.2.5 3.8 2.2 4.2 4.7"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6"/>',
  shield: '<path d="M12 3 5 6v6c0 4 3 7.4 7 9 4-1.6 7-5 7-9V6z"/>',
  shieldCheck: '<path d="M12 3 5 6v6c0 4 3 7.4 7 9 4-1.6 7-5 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  key: '<circle cx="8" cy="12" r="3.4"/><path d="M11.4 12H21l-1.6 2.6M17.4 12v2.6"/>',
  listChecks: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="m3 6 1.6 1.6L7.2 5"/><path d="m3 12 1.6 1.6L7.2 11"/><path d="m3 18 1.6 1.6L7.2 17"/>',
  bell: '<path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15z"/><path d="M9.5 18a2.5 2.5 0 0 0 5 0"/>',
  sliders: '<path d="M4 8h9M17.5 8H20M4 16h4M11.5 16H20"/><circle cx="15" cy="8" r="2.1"/><circle cx="9.6" cy="16" r="2.1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  download: '<path d="M12 3.5v12"/><path d="m7 10.5 5 5 5-5"/><path d="M4.5 20h15"/>',
  upload: '<path d="M12 20.5v-12"/><path d="m7 13.5 5-5 5 5"/><path d="M4.5 4h15"/>',
  play: '<path d="M7.5 4.6v14.8L19 12z"/>',
  pause: '<path d="M9.5 5v14M14.5 5v14"/>',
  playCircle: '<circle cx="12" cy="12" r="9"/><path d="M10 8.6v6.8l5.6-3.4z"/>',
  pencil: '<path d="M12.5 20H21"/><path d="M16.4 3.6a2.1 2.1 0 0 1 3 3L7.5 18.5 3.5 19.5l1-4z"/>',
  trash: '<path d="M4 6.5h16"/><path d="M10 10.5v6M14 10.5v6"/><path d="M6.5 6.5 7.5 20h9l1-13.5"/><path d="M9.5 6.5V3.5h5v3"/>',
  eye: '<path d="M2.5 12S6 5.6 12 5.6 21.5 12 21.5 12 18 18.4 12 18.4 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  more: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  check: '<path d="m5 12.8 4.4 4.4L19 7"/>',
  alert: '<path d="M10.3 4.4 2.7 17.6A1.8 1.8 0 0 0 4.3 20h15.4a1.8 1.8 0 0 0 1.6-2.4L13.7 4.4a1.8 1.8 0 0 0-3.4 0z"/><path d="M12 9.5v4.2"/><circle cx="12" cy="16.6" r="1" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11.2v5"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  arrowUp: '<path d="M12 19.5V5"/><path d="m6 11 6-6 6 6"/>',
  arrowDown: '<path d="M12 4.5V19"/><path d="m6 13 6 6 6-6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.4 5.7"/><path d="M20.5 4.5V11h-6.5"/>',
  zap: '<path d="M13.2 2.8 4.6 13.4H11l-1 7.8 9-11h-6.4z"/>',
  branch: '<circle cx="6.5" cy="6" r="2.4"/><circle cx="6.5" cy="18" r="2.4"/><circle cx="17.5" cy="9" r="2.4"/><path d="M6.5 8.4v7.2"/><path d="M17.5 11.4c0 3.2-4.2 3.4-7 4.4"/>',
  activity: '<path d="M3 12.5h3.8L9.4 5l4 14 2.4-6.5H21"/>',
  folder: '<path d="M3 7.5A2 2 0 0 1 5 5.5h4l2 2.5h8a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.4V12l3.2 2"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="m3.6 7.4 8.4 5.8 8.4-5.8"/>',
  logout: '<path d="M15 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3"/><path d="M15.5 12H5.5"/><path d="m9 8-4 4 4 4"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  externalLink: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M15 6.6V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h.6"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M9 4v5h6V4"/><path d="M9 20v-6h6v6"/>',
  trendingUp: '<path d="m3 16.5 5.5-5.5 4 4L21 6.5"/><path d="M15.5 6.5H21V12"/>',
  trendingDown: '<path d="m3 7.5 5.5 5.5 4-4L21 17.5"/><path d="M15.5 17.5H21V12"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z" fill="currentColor" stroke="none"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  sparkles: '<path d="M12 3.6 13.8 9l5.4 1.8L13.8 12.6 12 18l-1.8-5.4L4.8 10.8 10.2 9z"/><path d="M18.6 3.4v3M20.1 4.9h-3"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2.2"/><path d="M10 3.5v3.5M14 3.5v3.5M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="m7.5 10 2.5 2.5-2.5 2.5M13 15.5h4"/>',
  pieChart: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M12 3v9h9A9 9 0 0 0 12 3z"/>',
  gauge: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="m12 14.2 4.2-4.4"/><circle cx="12" cy="14.4" r="1.5" fill="currentColor" stroke="none"/>',
  calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="2.2"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4"/>',
  filter: '<path d="M4 6.5h16"/><path d="M7 12h10"/><path d="M10 17.5h4"/>',
  book: '<path d="M4 5.5A2 2 0 0 1 6 3.5h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 5.5v13"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  route: '<circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><path d="M8.5 18.5H14a3 3 0 0 0 3-3v-1M15.5 5.5H10a3 3 0 0 0-3 3v1"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1.5"/><path d="M5.5 9v9.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>'
};

CG.icon = function (name, cls) {
  const d = CG.ICONS[name];
  if (!d) return '';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round"' + (cls ? ' class="' + cls + '"' : '') + '>' + d + '</svg>';
};

/* ==========================================================================
   2. 通用工具
   ========================================================================== */
CG.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
  });
};

CG.num = function (n) { return Number(n).toLocaleString('en-US'); };

/** 状态徽标：map 形如 { active: ['运行中', 'badge-success'] } */
CG.statusBadge = function (map, key, withDot) {
  const v = map[key] || [key, 'badge-neutral'];
  const dot = withDot === false ? '' : '<i class="dot"></i>';
  return '<span class="badge ' + v[1] + '">' + dot + CG.esc(v[0]) + '</span>';
};

CG.badge = function (label, tone, withDot) {
  return '<span class="badge badge-' + tone + '">' + (withDot === false ? '' : '<i class="dot"></i>') + CG.esc(label) + '</span>';
};

CG.stars = function (score, max) {
  max = max || 5;
  let out = '<span class="stars">';
  for (let i = 1; i <= max; i++) out += CG.icon('star', i <= Math.round(score) ? '' : 'off');
  return out + '</span>';
};

CG.trendIco = function (dir) {
  if (dir === 'up') return '<span class="trend-up">' + CG.icon('trendingUp') + '</span>';
  if (dir === 'down') return '<span class="trend-down">' + CG.icon('trendingDown') + '</span>';
  return '<span class="trend-flat">' + CG.icon('minus') + '</span>';
};

/** 迷你趋势线（sparkline） */
CG.spark = function (values, color, w, h) {
  w = w || 92; h = h || 28;
  const min = Math.min.apply(null, values), max = Math.max.apply(null, values);
  const span = (max - min) || 1;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map(function (v, i) {
    return [i * step, h - 3 - ((v - min) / span) * (h - 8)];
  });
  const line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
  const area = line + ' L' + w + ' ' + h + ' L0 ' + h + ' Z';
  const c = color || '#1B6FE0';
  const id = 'sp' + Math.random().toString(36).slice(2, 8);
  return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="' + c + '" stop-opacity=".26"/>' +
    '<stop offset="100%" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#' + id + ')"/>' +
    '<path d="' + line + '" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
};

/** 面积图（仪表盘吞吐趋势） */
CG.areaChart = function (values, opts) {
  opts = opts || {};
  const w = opts.w || 720, h = opts.h || 190, pad = { t: 14, r: 10, b: 22, l: 34 };
  const min = 0;
  const max = Math.max.apply(null, values) * 1.12;
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const x = function (i) { return pad.l + (iw * i) / (values.length - 1); };
  const y = function (v) { return pad.t + ih - ((v - min) / (max - min)) * ih; };
  let line = '', i;
  for (i = 0; i < values.length; i++) line += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(values[i]).toFixed(1);
  const area = line + ' L' + x(values.length - 1) + ' ' + y(min) + ' L' + x(0) + ' ' + y(min) + ' Z';
  let grid = '';
  for (i = 0; i <= 4; i++) {
    const gy = pad.t + (ih * i) / 4;
    grid += '<line class="grid-line" x1="' + pad.l + '" y1="' + gy.toFixed(1) + '" x2="' + (w - pad.r) + '" y2="' + gy.toFixed(1) + '"/>';
  }
  let labels = '';
  const every = Math.ceil(values.length / 8);
  for (i = 0; i < values.length; i += every) {
    labels += '<text x="' + x(i).toFixed(1) + '" y="' + (h - 5) + '" font-size="10" fill="#A9BACB" font-family="var(--font-mono)" text-anchor="middle">' +
      ((opts.labels && opts.labels[i]) || (i + ':00').padStart(5, '0')) + '</text>';
  }
  const last = values.length - 1;
  return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="--h:' + h + 'px">' +
    '<defs><linearGradient id="acg" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#1B6FE0" stop-opacity=".30"/>' +
    '<stop offset="100%" stop-color="#1B6FE0" stop-opacity="0"/></linearGradient></defs>' +
    grid +
    '<path d="' + area + '" fill="url(#acg)"/>' +
    '<path d="' + line + '" class="series-line" stroke="#1B6FE0"/>' +
    '<circle class="pt" cx="' + x(last).toFixed(1) + '" cy="' + y(values[last]).toFixed(1) + '" r="3.6" fill="#1B6FE0"/>' +
    labels + '</svg>';
};

/** 圆环图 */
CG.donut = function (slices, opts) {
  opts = opts || {};
  const size = opts.size || 148, sw = opts.stroke || 18, r = (size - sw) / 2, cx = size / 2, cy = size / 2;
  const total = slices.reduce(function (a, s) { return a + s.value; }, 0) || 1;
  const C = 2 * Math.PI * r;
  let off = 0, out = '';
  slices.forEach(function (s) {
    const len = (s.value / total) * C;
    const color = { 'is-cyan': '#0AA6C9', 'is-teal': '#0E9F87', 'is-violet': '#2B77B8', 'is-slate': '#5E7488', 'is-amber': '#B57607', 'is-rust': '#C0561A' }[s.tone] || '#1B6FE0';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + sw +
      '" stroke-dasharray="' + (len - 3).toFixed(2) + ' ' + (C - len + 3).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) +
      '" transform="rotate(-90 ' + cx + ' ' + cy + ')" stroke-linecap="butt"/>';
    off += len;
  });
  return '<svg class="donut-svg" viewBox="0 0 ' + size + ' ' + size + '" style="--size:' + size + 'px">' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#EBF2F9" stroke-width="' + sw + '"/>' + out + '</svg>';
};

CG.legend = function (slices) {
  const color = { 'is-cyan': '#0AA6C9', 'is-teal': '#0E9F87', 'is-violet': '#2B77B8', 'is-slate': '#5E7488', 'is-amber': '#B57607', 'is-rust': '#C0561A' };
  return '<div class="donut-legend">' + slices.map(function (s) {
    return '<div class="li"><i class="sw" style="--sw:' + (color[s.tone] || '#1B6FE0') + '"></i>' +
      CG.esc(s.name) + '<span class="val">' + s.value + '%</span></div>';
  }).join('') + '</div>';
};

/* ==========================================================================
   3. 导航定义（与 DashboardLayout.tsx / PROJECT_SPEC_V2 §2.5.7 一致）
   ========================================================================== */
CG.NAV = {
  main: [
    { page: 'dashboard', href: 'dashboard.html', icon: 'dashboard', label: '工作台', perm: null },
    { page: 'agents', href: 'agents.html', icon: 'bot', label: 'Agent管理', perm: 'agent:read' },
    { page: 'models', href: 'models.html', icon: 'brain', label: '模型管理', perm: 'model:read' },
    { page: 'providers', href: 'providers.html', icon: 'cpu', label: '供应商', perm: 'provider:read', sub: true },
    { page: 'prompts', href: 'prompts.html', icon: 'fileText', label: 'Prompt管理', perm: 'prompt:read' },
    { page: 'knowledge', href: 'knowledge.html', icon: 'database', label: '知识库', perm: 'knowledge:read' },
    { page: 'tools', href: 'tools.html', icon: 'wrench', label: '工具管理', perm: 'tool:read' },
    { page: 'conversations', href: 'conversations.html', icon: 'chat', label: '对话日志', perm: 'conversation:read' },
    { page: 'analytics', href: 'analytics-usage.html', icon: 'chart', label: '数据统计', perm: 'analytics:read' }
  ],
  system: [
    { page: 'users', href: 'system-users.html', icon: 'users', label: '用户管理', perm: 'user:read' },
    { page: 'roles', href: 'system-roles.html', icon: 'shield', label: '角色管理', perm: 'role:read' },
    { page: 'permissions', href: 'system-permissions.html', icon: 'key', label: '权限管理', perm: 'permission:read' },
    { page: 'apikeys', href: 'system-api-keys.html', icon: 'lock', label: 'API 密钥', perm: 'system:apikey' },
    { page: 'audit', href: 'system-audit.html', icon: 'listChecks', label: '审计日志', perm: 'system:audit' },
    { page: 'alerts', href: 'system-alerts.html', icon: 'bell', label: '告警规则', perm: 'system:alert' },
    { page: 'settings', href: 'system-settings.html', icon: 'sliders', label: '系统配置', perm: 'system:settings' }
  ]
};

/* ==========================================================================
   4. 外壳渲染
   ========================================================================== */
CG.shell = function () {
  const body = document.body;
  const page = body.dataset.page || '';
  const crumb = (function () {
    try { return JSON.parse(body.dataset.crumb || '[]'); } catch (e) { return []; }
  })();

  const link = function (item) {
    const visible = !item.perm || CG.has(item.perm);
    if (!visible) return '';
    const active = item.page === page ? ' is-active' : '';
    return '<a class="nav-link' + active + '" href="' + item.href + '">' +
      CG.icon(item.icon) + '<span>' + CG.esc(item.label) + '</span></a>';
  };

  const mainLinks = CG.NAV.main.map(function (i) {
    const h = link(i);
    if (!h) return '';
    return i.sub ? '<div class="nav-sub">' + h + '</div>' : h;
  }).join('');
  const sysLinks = CG.NAV.system.map(link).join('');
  const sysVisible = CG.NAV.system.some(function (i) { return CG.has(i.perm); });

  const sidebar =
    '<aside class="sidebar">' +
      '<a class="brand" href="index.html">' +
        '<span class="brand-mark">' + CG.icon('sparkles') + '</span>' +
        '<span class="brand-text"><span class="brand-name">辰光 Agent</span>' +
        '<span class="brand-sub">Enterprise</span></span>' +
      '</a>' +
      '<nav class="sidebar-scroll">' +
        '<div class="nav-group"><div class="nav-group-title">平台功能</div>' + mainLinks + '</div>' +
        (sysVisible ? '<div class="nav-group"><div class="nav-group-title">系统管理</div>' + sysLinks + '</div>' : '') +
        '<div class="nav-group"><div class="nav-group-title">原型</div>' +
          '<a class="nav-link' + (page === 'gallery' ? ' is-active' : '') + '" href="index.html">' + CG.icon('layers') + '<span>原型总览</span></a>' +
          '<a class="nav-link' + (page === 'forbidden' ? ' is-active' : '') + '" href="forbidden.html">' + CG.icon('lock') + '<span>无权限页</span></a>' +
          '<a class="nav-link' + (page === 'login' ? ' is-active' : '') + '" href="login.html">' + CG.icon('externalLink') + '<span>登录页</span></a>' +
        '</div>' +
      '</nav>' +
      '<div class="sidebar-foot"><div class="dd" data-dd>' +
        '<button class="account" data-dd-toggle>' +
          '<span class="avatar">' + CG.user().initial + '</span>' +
          '<span class="account-meta"><span class="account-name">' + CG.esc(CG.user().name) + '</span>' +
          '<span class="account-role">' + CG.esc(CG.role().label) + '</span></span>' +
          CG.icon('chevronRight') +
        '</button>' +
        '<div class="dd-menu is-up" hidden>' +
          '<div class="dd-label">我的账户</div>' +
          '<a class="dd-item" href="profile.html">' + CG.icon('user') + '个人资料</a>' +
          '<a class="dd-item" href="settings.html">' + CG.icon('sliders') + '账户设置</a>' +
          '<div class="dd-sep"></div>' +
          '<a class="dd-item is-danger" href="login.html">' + CG.icon('logout') + '退出登录</a>' +
        '</div>' +
      '</div></div>' +
    '</aside>';

  const crumbs = '<a href="index.html">' + CG.icon('home') + '原型首页</a>' +
    crumb.map(function (c, i) {
      return '<span class="sep">' + CG.icon('chevronRight') + '</span>' +
        (c[1] ? '<a href="' + c[1] + '">' + CG.esc(c[0]) + '</a>' : '<span class="crumb-current">' + CG.esc(c[0]) + '</span>');
    }).join('');

  const topbar =
    '<header class="topbar">' +
      '<nav class="crumbs">' + crumbs + '</nav>' +
      '<span class="topbar-spacer"></span>' +
      '<span class="env-tag"><i class="dot"></i>演示数据</span>' +
      '<div class="topbar-tools">' +
        '<div class="dd" data-dd>' +
          '<button class="btn btn-default btn-sm" data-dd-toggle>' + CG.icon('user') +
            '<span>演示视角 · ' + CG.esc(CG.role().label) + '</span>' + CG.icon('chevronDown') + '</button>' +
          '<div class="dd-menu u-minw-236" hidden>' +
            '<div class="dd-label">切换权限视角</div>' +
            CG.ROLES.map(function (r) {
              return '<a class="dd-item" href="#" data-role="' + r.id + '">' + CG.icon(r.id === CG.roleId() ? 'check' : 'shield') +
                '<span>' + CG.esc(r.label) + '<br><span class="muted u-fs-11">' + CG.esc(r.note) + '</span></span></a>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<button class="btn btn-ghost btn-icon btn-sm" title="通知" data-demo-submit="您有 3 条未读通知">' + CG.icon('bell') + '</button>' +
      '</div>' +
    '</header>';

  const host = document.querySelector('main.page');
  const wrap = document.createElement('div');
  wrap.className = 'app';
  wrap.innerHTML = sidebar + '<div class="main">' + topbar + '<main class="content"></main></div>';
  document.body.insertBefore(wrap, host);
  wrap.querySelector('.content').appendChild(host);
};

/* ==========================================================================
   5. 权限显隐 + 页面级拦截
   ========================================================================== */
CG.gate = function () {
  document.querySelectorAll('[data-perm]').forEach(function (el) {
    if (!CG.has(el.dataset.perm)) el.remove();
  });
  document.querySelectorAll('[data-perm-any]').forEach(function (el) {
    const ok = el.dataset.permAny.split(',').some(function (c) { return CG.has(c.trim()); });
    if (!ok) el.remove();
  });
  // 页面级：无权访问时以「无权限」提示替换页面主体（对应验收项 9）
  const need = document.body.dataset.pagePerm;
  if (need && !CG.has(need)) {
    const host = document.querySelector('main.page');
    const want = CG.PERMISSIONS[need] || need;
    host.innerHTML =
      '<div class="forbidden-card forbid-inline">' +
        '<div class="forbidden-mark">' + CG.icon('alert') + '</div>' +
        '<div class="forbidden-code">403 · FORBIDDEN</div>' +
        '<h1>你没有访问这个页面的权限</h1>' +
        '<p>当前演示视角为「' + CG.esc(CG.role().label) + '」，缺少权限码 <code class="cell-mono">' + CG.esc(need) + '</code>（' + CG.esc(want) + '）。' +
        '页面已被拦截，且不会跳转到登录页 —— 身份没有问题，只是这件事不归你来做。</p>' +
        '<div class="forbidden-meta">' +
          '<span><span class="k">所需权限</span> <span class="v">' + CG.esc(need) + '</span></span>' +
          '<span><span class="k">当前角色</span> <span class="v">' + CG.esc(CG.role().label) + '</span></span>' +
        '</div>' +
        '<div class="forbidden-actions">' +
          '<a class="btn btn-primary" href="dashboard.html">返回工作台</a>' +
          '<a class="btn btn-default" href="index.html">原型总览</a>' +
        '</div>' +
      '</div>';
    return false;
  }
  return true;
};

/* ==========================================================================
   6. 通用交互
   ========================================================================== */
CG.initDropdowns = function () {
  document.querySelectorAll('[data-dd]').forEach(function (dd) {
    const toggle = dd.querySelector('[data-dd-toggle]');
    const menu = dd.querySelector('.dd-menu');
    if (!toggle || !menu) return;
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      const willOpen = menu.hidden;
      document.querySelectorAll('.dd-menu').forEach(function (m) { m.hidden = true; });
      menu.hidden = !willOpen;
    });
  });
  document.addEventListener('click', function () {
    document.querySelectorAll('.dd-menu').forEach(function (m) { m.hidden = true; });
  });
};

CG.initModals = function () {
  if (document.querySelector('[data-del]') && !document.getElementById('m-del-confirm')) {
    const wrap = document.createElement('div');
    wrap.innerHTML = CG.modal('m-del-confirm', {
      cls: 'is-narrow', title: '确认删除',
      desc: '<span data-del-text>确定要删除吗？此操作无法撤销。</span>',
      body: '<div class="callout is-rust">' + CG.icon('alert') +
        '<div>原型演示：删除操作不会真正执行，仅展示确认交互。</div></div>',
      foot: '<button class="btn btn-default" data-modal-close>取消</button>' +
            '<button class="btn btn-primary u-bg-rust" data-demo-confirm="已删除">确认删除</button>'
    });
    document.body.appendChild(wrap.firstElementChild);
  }
  document.querySelectorAll('[data-modal-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const m = document.getElementById(btn.dataset.modalOpen);
      if (m) { m.hidden = false; document.body.classList.add('is-modal-open'); }
    });
  });
  const closeAll = function () {
    document.querySelectorAll('.modal-backdrop').forEach(function (m) { m.hidden = true; });
    document.querySelectorAll('.drawer, .drawer-backdrop').forEach(function (m) { m.hidden = true; });
    document.body.classList.remove('is-modal-open');
  };
  document.querySelectorAll('[data-modal-close]').forEach(function (b) { b.addEventListener('click', closeAll); });
  document.querySelectorAll('.modal-backdrop, .drawer-backdrop').forEach(function (bg) {
    bg.addEventListener('click', function (e) { if (e.target === bg) closeAll(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

  document.querySelectorAll('[data-drawer-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const d = document.getElementById(btn.dataset.drawerOpen);
      const bg = document.getElementById(btn.dataset.drawerOpen + '-bg');
      if (d) { d.hidden = false; if (bg) bg.hidden = false; document.body.classList.add('is-modal-open'); }
    });
  });
  document.querySelectorAll('[data-drawer-close]').forEach(function (b) { b.addEventListener('click', closeAll); });
};

CG.initTabs = function () {
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    const btns = group.querySelectorAll('[data-tab]');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        const scope = group.dataset.tabs || '';
        document.querySelectorAll('[data-panel]').forEach(function (p) {
          if (scope && p.dataset.panelGroup && p.dataset.panelGroup !== scope) return;
          p.hidden = p.dataset.panel !== b.dataset.tab;
        });
      });
    });
  });
};

CG.initSegmented = function () {
  document.querySelectorAll('[data-seg]').forEach(function (g) {
    g.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        g.querySelectorAll('button').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        const panel = b.dataset.segPanel;
        if (panel) {
          const parent = g.closest('.card') || document;
          parent.querySelectorAll('[data-seg-show]').forEach(function (el) { el.hidden = el.dataset.segShow !== panel; });
        }
        if (b.dataset.segNote) CG.toast({ title: b.dataset.segNote, note: '原型演示：数据为静态模拟。' });
      });
    });
  });
};

CG.toast = function (o) {
  let host = document.querySelector('.toast-host');
  if (!host) { host = document.createElement('div'); host.className = 'toast-host'; document.body.appendChild(host); }
  const t = document.createElement('div');
  t.className = 'toast' + (o.tone ? ' is-' + o.tone : '');
  const ico = o.tone === 'ok' ? 'check' : o.tone === 'warn' ? 'alert' : o.tone === 'rust' ? 'alert' : 'info';
  t.innerHTML = CG.icon(ico) + '<div><div class="toast-title">' + CG.esc(o.title) + '</div>' +
    (o.note ? '<div class="toast-note">' + CG.esc(o.note) + '</div>' : '') + '</div>';
  host.appendChild(t);
  setTimeout(function () { t.remove(); }, 3200);
};

/** 演示性动作：原型内不产生真实数据变更 */
CG.demoAction = function (title, note, tone) {
  return function (e) {
    if (e) e.preventDefault();
    CG.toast({ title: title, note: note || '原型演示，未发起真实请求。', tone: tone });
  };
};

/* 列表：分页 + 关键字筛选 + 状态筛选 */
CG.initLists = function () {
  document.querySelectorAll('[data-list], .card').forEach(function (card) {
    const size = parseInt(card.dataset.pageSize || '5', 10);
    const rows = Array.prototype.slice.call(card.querySelectorAll('tbody tr[data-row]'));
    if (!rows.length) return;
    if (card.dataset.listInit) return;
    card.dataset.listInit = '1';
    const pager = card.querySelector('.pager');
    const search = card.querySelector('input[data-search]');
    const statusSel = card.querySelector('select[data-status-filter]');
    const filterSels = Array.prototype.slice.call(card.querySelectorAll('select[data-filter-field]'));
    const countEls = card.querySelectorAll('[data-count]');
    let page = 1;

    function filtered() {
      const q = search ? search.value.trim().toLowerCase() : '';
      const s = statusSel ? statusSel.value : '';
      return rows.filter(function (r) {
        const textOk = !q || (r.dataset.search || r.textContent).toLowerCase().indexOf(q) >= 0;
        const tagOk = !s || s === '*' || r.dataset.status === s;
        const filterOk = filterSels.every(function (sel) {
          const v = sel.value;
          if (!v || v === '*') return true;
          return (r.dataset[sel.dataset.filterField] || '') === v;
        });
        return textOk && tagOk && filterOk;
      });
    }

    const tbody = rows[0].parentElement;
    const colCount = card.querySelectorAll('thead th').length || 1;

    function render() {
      const list = filtered();
      const totalPages = Math.max(1, Math.ceil(list.length / size));
      if (page > totalPages) page = totalPages;
      rows.forEach(function (r) { r.hidden = true; });
      list.slice((page - 1) * size, page * size).forEach(function (r) { r.hidden = false; });
      tbody.querySelectorAll('tr[data-empty-state]').forEach(function (r) { r.remove(); });
      if (!list.length) {
        const tr = document.createElement('tr');
        tr.dataset.emptyState = '1';
        tr.innerHTML = '<td colspan="' + colCount + '"><div class="empty u-pad-32-12">' +
          '<div class="empty-title">没有匹配的结果</div>' +
          '<div class="empty-note">请调整搜索关键字或状态筛选条件。</div></div></td>';
        tbody.appendChild(tr);
      }
      countEls.forEach(function (el) { el.textContent = list.length; });
      if (!pager) return;
      pager.innerHTML =
        '<div>共 <strong class="u-c-ink u-mono">' + list.length + '</strong> 条 · 每页 ' + size + ' 条</div>' +
        '<div class="pager-pages">' +
          '<button data-pg="prev"' + (page <= 1 ? ' disabled' : '') + '>' + CG.icon('chevronLeft') + '</button>' +
          Array.from({ length: totalPages }, function (_, i) { return i + 1; }).map(function (p) {
            return '<button data-pg="' + p + '"' + (p === page ? ' class="is-on"' : '') + '>' + p + '</button>';
          }).join('') +
          '<button data-pg="next"' + (page >= totalPages ? ' disabled' : '') + '>' + CG.icon('chevronRight') + '</button>' +
        '</div>';
      pager.querySelectorAll('[data-pg]').forEach(function (b) {
        b.addEventListener('click', function () {
          const v = b.dataset.pg;
          if (v === 'prev') page = Math.max(1, page - 1);
          else if (v === 'next') page = Math.min(totalPages, page + 1);
          else page = parseInt(v, 10);
          render();
        });
      });
    }

    if (search) search.addEventListener('input', function () { page = 1; render(); });
    if (statusSel) statusSel.addEventListener('change', function () { page = 1; render(); });
    filterSels.forEach(function (sel) { sel.addEventListener('change', function () { page = 1; render(); }); });
    render();
  });
};

/* 表单：提交/确认类按钮统一给演示反馈 */
CG.initForms = function () {
  document.querySelectorAll('[data-demo-submit]').forEach(function (b) {
    b.addEventListener('click', CG.demoAction(b.dataset.demoSubmit, b.dataset.demoNote, b.dataset.demoTone || 'ok'));
  });
  document.querySelectorAll('[data-demo-confirm]').forEach(function (b) {
    b.addEventListener('click', function () {
      CG.toast({ title: b.dataset.demoConfirm, note: '原型演示：已关闭弹窗，未提交数据。', tone: 'ok' });
      const m = b.closest('.modal-backdrop');
      if (m) m.hidden = true;
      document.body.classList.remove('is-modal-open');
    });
  });
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      const text = b.dataset.copy;
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
      CG.toast({ title: '已复制到剪贴板', note: text, tone: 'ok' });
    });
  });
  document.querySelectorAll('[data-del]').forEach(function (b) {
    b.addEventListener('click', function () {
      const m = document.getElementById('m-del-confirm');
      if (!m) return;
      const t = m.querySelector('[data-del-text]');
      if (t) t.textContent = '确定要删除「' + b.dataset.del + '」吗？此操作无法撤销。';
      m.hidden = false;
      document.body.classList.add('is-modal-open');
    });
  });
  document.querySelectorAll('form[data-prevent]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); });
  });
};

CG.initRoles = function () {
  document.querySelectorAll('[data-role]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      CG.setRole(a.dataset.role);
      location.reload();
    });
  });
};

/* ==========================================================================
   7. 启动
   ========================================================================== */
CG.pages = {};
CG.register = function (name, fn) { CG.pages[name] = fn; };

CG.boot = function () {
  if (!document.body.classList.contains('no-shell')) CG.shell();
  const allowed = CG.gate();
  const name = document.body.dataset.page;
  if (allowed && name && CG.pages[name]) {
    try { CG.pages[name](); } catch (err) { console.error('[CG] 页面渲染失败：' + name, err); }
  }
  if (allowed) CG.gate();
  CG.initDropdowns();
  CG.initModals();
  CG.initTabs();
  CG.initSegmented();
  CG.initForms();
  CG.initRoles();
  CG.initLists();
  if (document.body.dataset.onload === 'toast') {
    CG.toast({ title: '已加载演示数据', note: '原型使用静态模拟数据，未连接后端。' });
  }
};

document.addEventListener('DOMContentLoaded', CG.boot);
