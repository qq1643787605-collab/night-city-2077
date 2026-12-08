/* 夜之城 2077 · 引擎（角色脚本，无外部依赖）
 * 职责：读 chat 变量 → 应用 <UpdateVariable> 补丁 → 规范化 → 交火 → 成就 → 随机遭遇
 *       → 写回 chat 变量 → 在消息末尾留一行隐藏状态（给模型）+ 顶部裁决行
 * 给 Dock 的接口：window.NC = { getState, subscribe, patch, refresh, DEFAULTS }
 */
(() => {
  'use strict';
  const BUILD = '2077.1';
  const NS = 'stat_data';

  // ---------------- 默认值（= 世界书《初始变量》的镜像） ----------------
  const DEFAULTS = {
    世界: { 日期: '2077.06.01', 时段: '夜晚', 天气: '阴雨', 区域: '沃森', 地点: '来生酒吧', 危机: '低', 遭遇冷却: 12, 动向: {}, 流水: [] },
    主角: {
      姓名: '{{user}}', 性别: '男', 年龄: 27, 出身: '街头小子', 职业: '独狼佣兵', 阶级: '街头混混',
      属性: { 肉体: 5, 反射: 5, 技术: 5, 智力: 5, 冷静: 5, 感知: 5 },
      技能: { 枪械: 2, 近战: 1, 重武器: 0, 破解: 1, 潜行: 1, 技术: 1, 社交: 1, 驾驶: 1 },
      道行: 0, 境界: { 境: '练气', 层: 1 },
      生命: 100, 人性: 100, 神经负荷: 0, 声望: 0, 欧元: 500, 通缉: 0, 伤势: '完好', 状态: [],
      背包: { 动能手枪: { 类: '武器', 数: 1, 效: '标配，弹匣 12' }, 治疗针: { 类: '消耗品', 数: 2, 效: '回血 25' } },
      义体: {}, 武器: { 动能手枪: { 档: 2, 精度: 3, 弹匣: 12, 弹药: 12 } },
      事件录: [], 流水: [],
    },
    众生: {},
    合欢: { 模式: '普通', 当前神魂: '', 双修次数: 0, 元阳: 100, 借力: { 神魂: '', 加成: 0, 剩余: 0 }, 重铸: { 目标: '', 阶段: 0 } },
    战斗: { 交战中: false, 敌人: '', 敌DC: 0, 回合: 0, 距离: '中距', 掩体: '无', 动作: '', 武器: '', 部位: '躯干', 我方状态: [], 敌方: { HP: 100, 甲: 0, 状态: [] }, 骰: [], 结论: '', 结算: '' },
    成就: [], 任务: {}, 计数: { 委托: 0, 击杀: 0, 潜入: 0, 破解: 0, 义体: 0, 劫车: 0, 修好: 0 },
  };

  // ---------------- 八神魂（合欢模块） ----------------
  const SOULS = [
    { id: 'ling_shuang', 姓名: '凌霜', 仙号: '太乙剑仙', 境: '元婴', 层: 2, 道行: 62, 好感: 10, 信任: 20, art: 'ling_shuang' },
    { id: 'fu_qizhen', 姓名: '傅绮真', 仙号: '玉华圣女', 境: '金丹', 层: 1, 道行: 40, 好感: 10, 信任: 15, art: 'fu_qizhen' },
    { id: 'fu_yiran', 姓名: '傅漪然', 仙号: '玄牝真君', 境: '元婴', 层: 3, 道行: 75, 好感: 5, 信任: 25, art: 'fu_yiran' },
    { id: 'miao_bola', 姓名: '喵波菈', 仙号: '绯月真君', 境: '元婴', 层: 3, 道行: 80, 好感: 15, 信任: 30, art: 'miao_bola' },
    { id: 'zhan_jiyue', 姓名: '湛霁月', 仙号: '碧渊仙子', 境: '元婴', 层: 3, 道行: 70, 好感: 20, 信任: 35, art: 'zhan_jiyue' },
    { id: 'fei', 姓名: '绯', 仙号: '绯渊仙子', 境: '金丹', 层: 3, 道行: 35, 好感: 15, 信任: 20, art: '' },
    { id: 'wanwan', 姓名: '绾绾', 仙号: '白魅仙子', 境: '元婴', 层: 3, 道行: 68, 好感: 12, 信任: 18, art: '' },
    { id: 'linda', 姓名: '琳达', 仙号: '百巧仙子', 境: '金丹', 层: 2, 道行: 30, 好感: 18, 信任: 22, art: '' },
  ];
  const ART = (typeof window !== 'undefined' && window.NC_ART) || /*ART*/ {};
  const REALM_DC = { 练气: [15, 18, 22, 26, 30, 34, 38, 42, 46], 筑基: [48, 58, 68, 78], 金丹: [92, 100, 108, 118], 元婴: [150, 170, 190, 220] };
  const REALM_COST = { 练气: 100, 筑基: 150, 金丹: 220, 元婴: 300 };
  const REALM_MAX = { 练气: 9, 筑基: 4, 金丹: 4, 元婴: 4 };
  const REALMS = ['练气', '筑基', '金丹', '元婴'];
  const STAGES = ['初期', '中期', '后期', '大圆满'];

  function stageName(jing, ceng) {
    if (!jing || jing === '练气') return (ceng || 1) + ' 层';
    return STAGES[Math.min(Math.max(num(ceng, 1) - 1, 0), 3)];
  }
  function realmDC(jing, ceng) {
    const arr = REALM_DC[jing] || REALM_DC['练气'];
    return arr[Math.min(Math.max(num(ceng, 1) - 1, 0), arr.length - 1)];
  }
  function lendInfo(st) {
    const L = st.合欢 && st.合欢.借力;
    return L && L.神魂 && num(L.剩余, 0) > 0 ? L : null;
  }

  // ---------------- 工具 ----------------
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const clone = v => JSON.parse(JSON.stringify(v));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const deepMerge = (base, over) => {
    if (!isObj(base)) return over === undefined ? base : over;
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!isObj(over)) return out;
    for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
    return out;
  };
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] = a[k] || {}), o); t[last] = v; };
  const toPath = s => String(s || '').replace(/^\//, '').split('/').filter(x => x !== '');
  const nowISO = () => new Date().toISOString().slice(0, 10);

  // ---------------- 状态读写（chat 变量） ----------------
  const hasST = () => typeof getVariables === 'function';
  let state = null;
  const listeners = new Set();

  function loadState() {
    try {
      const vars = hasST() ? getVariables({ type: 'chat' }) : null;
      const raw = (vars && vars[NS]) || null;
      return raw ? deepMerge(clone(DEFAULTS), raw) : clone(DEFAULTS);
    } catch (e) { warn('读变量失败', e); return clone(DEFAULTS); }
  }

  function saveState(s) {
    state = s;
    try {
      if (hasST()) updateVariablesWith(v => Object.assign({}, v, { [NS]: state }), { type: 'chat' });
    } catch (e) { warn('写变量失败', e); }
    listeners.forEach(fn => { try { fn(state); } catch (_) {} });
  }

  const warn = (...a) => { try { console.warn('[夜之城]', ...a); } catch (_) {} };
  const log = (...a) => { try { console.log('[夜之城]', ...a); } catch (_) {} };

  // ---------------- 物品：按名字定位 ----------------
  function itemKey(list, name) {
    if (!isObj(list)) return null;
    const k = String(name || '').trim();
    if (list[k]) return k;
    return Object.keys(list).find(x => x === k || x.includes(k) || String(list[x]?.名 || '').includes(k)) || null;
  }

  function applyItemOp(st, path, kind, value) {
    // /主角/背包/<名>  /主角/背包/<名>/数  /主角/义体/<名>  /主角/义体/<名>/损耗
    const ks = path.split('.');
    if (ks[0] !== '主角' || !['背包', '义体', '武器'].includes(ks[1]) || ks.length < 3) return false;
    const bucket = st.主角[ks[1]] = st.主角[ks[1]] || {};
    const rest = ks.slice(2);
    const name = rest[0];
    const field = rest[1];
    const key = itemKey(bucket, name);
    if (kind === 'remove' && !field) {
      if (!key) { warn('没有这件东西：' + name); return true; }
      delete bucket[key]; return true;
    }
    if (!key) {
      if (kind === 'insert' || kind === 'set') { bucket[name] = isObj(value) ? value : { 数: num(value, 1) }; return true; }
      return true;
    }
    if (!field) {
      if (kind === 'set') bucket[key] = isObj(value) ? value : bucket[key];
      else if (kind === 'add' && isObj(bucket[key])) bucket[key].数 = num(bucket[key].数, 1) + num(value, 0);
      if (bucket[key] && num(bucket[key].数, 1) <= 0) delete bucket[key];
      return true;
    }
    const item = bucket[key];
    if (kind === 'set') item[field] = value;
    else if (kind === 'add') item[field] = num(item[field], 0) + num(value, 0);
    else if (kind === 'remove') item[field] = 0;
    if (num(item.数, 1) <= 0) delete bucket[key];
    return true;
  }

  // ---------------- JSON Patch ----------------
  function applyOps(st, ops) {
    let n = 0;
    for (const op of ops) {
      const kind = op.op === 'replace' ? 'set' : op.op === 'delta' ? 'add' : op.op === 'insert' || op.op === 'add' ? 'insert' : op.op === 'remove' ? 'remove' : 'set';
      const p = toPath(op.path ?? op.to).join('.');
      if (applyItemOp(st, p, kind, op.value)) { n++; continue; }
      try {
        if (kind === 'set') setPath(st, p, op.value);
        else if (kind === 'add') { const cur = getPath(st, p); setPath(st, p, num(cur, 0) + num(op.value, 0)); }
        else if (kind === 'remove') { const ks = p.split('.'); const last = ks.pop(); const parent = ks.length ? getPath(st, ks.join('.')) : st; if (Array.isArray(parent)) { const i = num(last, -1); if (i >= 0 && i < parent.length) parent.splice(i, 1); } else if (parent && isObj(parent)) delete parent[last]; }
        else if (kind === 'insert') { const cur = getPath(st, p); if (Array.isArray(cur)) cur.push(op.value); else setPath(st, p, op.value); }
        n++;
      } catch (e) { warn('补丁失败', p, e); }
    }
    return n;
  }

  function extractPatches(text) {
    const out = [];
    const re1 = /<UpdateVariable>([\s\S]*?)<\/UpdateVariable>/gi;
    const re2 = /<JSONPatch>([\s\S]*?)<\/JSONPatch>/gi;
    let m, chunk = null;
    while ((m = re1.exec(text))) chunk = m[1].replace(/<\/?JSONPatch>/gi, '');
    if (!chunk) { const m2 = re2.exec(text); if (m2) chunk = m2[1]; }
    if (!chunk) return out;
    try { const arr = JSON.parse(chunk.trim()); return Array.isArray(arr) ? arr : [arr]; }
    catch (e) { warn('补丁不是合法 JSON', String(chunk).slice(0, 100)); return out; }
  }

  // ---------------- 规范化 ----------------
  const CLAMPS = [['主角.生命', 0, 100], ['主角.人性', 0, 100], ['主角.神经负荷', 0, 100], ['主角.声望', 0, 100], ['主角.通缉', 0, 5], ['主角.欧元', -1e7, 1e8]];
  const ATTRS = ['肉体', '反射', '技术', '智力', '冷静', '感知'];
  const SKILLS = ['枪械', '近战', '重武器', '破解', '潜行', '技术', '社交', '驾驶'];

  function normalize(st) {
    st.主角 = st.主角 || {};
    for (const a of ATTRS) st.主角.属性[a] = clamp(num(st.主角.属性[a], 5), 1, 10);
    for (const s of SKILLS) st.主角.技能[s] = clamp(num(st.主角.技能[s], 0), 0, 6);
    for (const [p, lo, hi] of CLAMPS) { const v = getPath(st, p); if (v !== undefined) setPath(st, p, clamp(num(v, 0), lo, hi)); }
    // 阶级：按声望推
    const r = num(st.主角.声望, 0);
    st.主角.阶级 = st.主角.阶级 && st.主角.阶级 !== '街头混混'
      ? st.主角.阶级
      : (r >= 70 ? '公司特种级' : r >= 55 ? '传奇' : r >= 40 ? '老练独狼' : r >= 25 ? '精英佣兵' : r >= 10 ? '帮派打手' : '街头混混');
    // 众生：补姓名/类别，同名同类合并
    const ppl = st.众生 = st.众生 || {};
    for (const [id, p] of Object.entries(ppl)) {
      if (!isObj(p)) { delete ppl[id]; continue; }
      if (!p.姓名) p.姓名 = p.别名 || id;
      if (!p.类别) p.类别 = '路人';
      p.好感 = clamp(num(p.好感, 0), -100, 100);
      p.信任 = clamp(num(p.信任, 0), 0, 100);
      p.HP = clamp(num(p.HP, 100), -50, 100);
      if (!Array.isArray(p.事件录)) p.事件录 = [];
    }
    // 合欢 / 神魂
    st.合欢 = st.合欢 || {};
    st.合欢.模式 = st.合欢.模式 === '神魂' ? '神魂' : '普通';
    st.合欢.元阳 = clamp(num(st.合欢.元阳, 100), 0, 100);
    st.合欢.双修次数 = Math.max(0, num(st.合欢.双修次数, 0));
    st.合欢.借力 = Object.assign({ 神魂: '', 加成: 0, 剩余: 0 }, st.合欢.借力 || {});
    st.合欢.重铸 = Object.assign({ 目标: '', 阶段: 0 }, st.合欢.重铸 || {});
    st.主角.道行 = Math.max(0, num(st.主角.道行, 0));
    if (!st.主角.境界 || !REALM_DC[st.主角.境界.境]) st.主角.境界 = { 境: '练气', 层: 1 };
    st.主角.境界.层 = clamp(num(st.主角.境界.层, 1), 1, REALM_MAX[st.主角.境界.境] || 9);
    if (st.合欢.模式 === '神魂') seedSouls(st);
    // 遭遇冷却
    st.世界 = st.世界 || {};
    st.世界.遭遇冷却 = num(st.世界.遭遇冷却, 12);
    // 成就去重
    st.成就 = (Array.isArray(st.成就) ? st.成就 : []).filter((x, i, a) => x && x.名 && a.findIndex(y => y && y.名 === x.名) === i).slice(0, 18);
    return st;
  }

  // ---------------- 战力 / 敌人 DC ----------------
  const ENEMY = [
    [/亚当|重锤|Smasher/i, 92, '亚当·重锤'], [/摩根|黑手|Blackhand/i, 94, '摩根·黑手'],
    [/黑墙|奥特|Alt/i, 118, '黑墙 / 奥特'], [/暴恐|MaxTac/i, 82, '暴恐机动队'],
    [/荒坂.*(特种|部队|安保)/i, 76, '荒坂特种部队'], [/李德|Reed/i, 72, '所罗门·李德'],
    [/罗格|Rogue/i, 70, '罗格'], [/汉森|Hansen/i, 68, '库尔特·汉森'], [/竹村|Takemura/i, 62, '竹村五郎'],
    [/大卫|Martinez/i, 60, '大卫·马丁内斯'], [/曼恩|Maine/i, 60, '曼恩'], [/赛博精神病/i, 58, '赛博精神病'],
    [/帕南|Panam/i, 48, '帕南'], [/丽贝卡|Rebecca/i, 46, '丽贝卡'], [/露西|Lucy/i, 38, '露西'],
    [/琪薇|Kiwi/i, 42, '琪薇'], [/法尔科|Falco/i, 42, '法尔科'], [/皮拉尔|Pilar/i, 34, '皮拉尔'],
    [/虎爪|Tyger/i, 28, '虎爪帮'], [/漩涡|Maelstrom/i, 26, '漩涡帮'], [/NCPD|警察|巡警/i, 24, 'NCPD'],
    [/朱迪|Judy/i, 22, '朱迪'], [/老维|Viktor/i, 18, '老维'], [/混混|劫匪|流氓|小偷|打手/i, 12, '街头混混'],
  ];
  function enemyOf(st) {
    const name = String(st.战斗?.敌人 || '');
    let dc = num(st.战斗?.敌DC, 0);
    let label = '';
    for (const [re, d, l] of ENEMY) if (re.test(name)) { dc = d; label = l; break; }
    if (!dc) dc = 20;
    return { dc, label: label || name || '对手', name };
  }
  function myPower(st) {
    if (st.合欢 && st.合欢.模式 === '神魂') {
      const L = lendInfo(st);
      return realmDC(st.主角.境界?.境, st.主角.境界?.层) + (L ? num(L.加成, 0) : 0);
    }
    const c = st.主角.阶级 || '街头混混';
    const base = { 街头混混: 12, 帮派打手: 30, 精英佣兵: 52, 老练独狼: 67, 传奇: 91, 公司特种级: 79 }[c] ?? 12;
    const cyber = Object.keys(st.主角.义体 || {}).length * 2;
    return base + cyber + Math.floor(num(st.主角.声望, 0) / 10);
  }
  const TIER = (me, foe) => {
    const gap = me - foe;
    return gap >= 15 ? { gap, tier: '绝对压制（你占优）', verdict: '你可以随意决定他的生死' }
      : gap >= 0 ? { gap, tier: '同层博弈（你占优）', verdict: '你能赢，但要付点代价' }
        : gap > -15 ? { gap, tier: '被压制（你吃亏）', verdict: '你打不动他，只能周旋或撤' }
          : { gap, tier: '阶级代差（不可能）', verdict: '你的攻击不成立，连破防都做不到' };
  };

  // ---------------- 交火 ----------------
  const W_TABLE = [
    [/空手|拳|肘|膝|踢|擒/, { 档: 1, 精度: 1, 类: '近战' }],
    [/螳螂刀|武士刀|刀|剑|斧|撬棍|钢管/, { 档: 3, 精度: 1, 类: '近战' }],
    [/手枪|M-10AF|左轮|冲锋枪|SMG/i, { 档: 2, 精度: 3, 类: '枪械' }],
    [/步枪|突击|霰弹|散弹|狙击|精准/i, { 档: 3, 精度: 3, 类: '枪械' }],
    [/机枪|重机枪|榴弹|火箭|重武器/i, { 档: 4, 精度: 1, 类: '重武器' }],
    [/原型|传奇|军用级|荒坂|实验/i, { 档: 4, 精度: 3, 类: '枪械' }],
  ];
  const DIST = { 贴身: -2, 近距: 1, 中距: 3, 远距: 6, 超远: 10 };
  const COVER = { 无: 0, 半掩体: 3, 全掩体: 6, 战术位: 8 };
  const PART = { 躯干: 0, 四肢: 2, 头: 7 };

  function weaponOf(st, kind) {
    const b = st.战斗 || {};
    const want = String(b.武器 || '').trim();
    const bag = st.主角.背包 || {};
    const names = Object.keys(bag).filter(n => (bag[n].类 || '') === '武器' || /枪|刀|棍|拳/i.test(n));
    const pickName = want && (bag[want] ? want : names.find(n => n.includes(want))) || (kind === '近战' ? names.find(n => /刀|棍|拳|刃/i.test(n)) : names.find(n => /枪|步枪|手枪/i.test(n))) || (kind === '近战' ? '空手' : '空手');
    const nm = pickName;
    for (const [re, w] of W_TABLE) if (re.test(nm)) return Object.assign({ 名: nm }, w);
    return { 名: nm, 档: 2, 精度: 1, 类: '枪械' };
  }
  const d20 = () => 1 + Math.floor(Math.random() * 20);

  function resolveCombat(st) {
    const b = st.战斗;
    if (!b || !b.交战中) return '';
    const act = String(b.动作 || '').trim();
    if (!act) return '';
    b.回合 = num(b.回合, 0) + 1;
    b.敌方 = isObj(b.敌方) ? b.敌方 : { HP: 100, 甲: 0, 状态: [] };
    b.骰 = Array.isArray(b.骰) ? b.骰 : [];
    b.我方状态 = Array.isArray(b.我方状态) ? b.我方状态 : [];
    const me = myPower(st), foe = enemyOf(st).dc;
    const tier = Math.round((me - foe) / 8);
    const kind = act === '近战' ? '近战' : act === '破解' ? '破解' : act === '重武器' ? '重武器' : '枪械';
    const W = weaponOf(st, kind);
    const part = PART[b.部位] !== undefined ? b.部位 : '躯干';
    const a = st.主角.属性, s = st.主角.技能;
    const attr = kind === '近战' ? a.肉体 : kind === '破解' ? a.技术 : a.反射;
    const skill = kind === '近战' ? s.近战 : kind === '破解' ? s.破解 : kind === '重武器' ? s.重武器 : s.枪械;
    let line = '', d = 0, atk = 0, dv = 0, hit = false, crit = false, dmg = 0;

    if (act === '换弹') {
      const cap = num(st.主角.武器?.[W.名]?.弹匣, 12);
      if (!st.主角.武器[W.名]) st.主角.武器[W.名] = { 档: W.档, 精度: W.精度, 弹匣: 12, 弹药: 0 };
      st.主角.武器[W.名].弹药 = cap;
      line = '换弹到 ' + cap + ' 发';
    } else if (act === '瞄准') {
      b.瞄准 = 4; line = '瞄准（下一击 +4）';
    } else if (act === '闪避') {
      b.闪避 = 5; line = '闪避（本轮更耐打）';
    } else if (act === '移动') {
      b.掩体 = COVER[b.掩体] >= 3 ? '全掩体' : '半掩体';
      line = '转移到' + b.掩体;
    } else if (act === '破解') {
      d = d20(); atk = d + attr + skill + tier; dv = 18 + (COVER[b.掩体] || 0);
      hit = atk >= dv;
      line = '快速破解 d20 ' + d + ' + ' + (attr + skill + tier) + ' = ' + atk + ' vs DV ' + dv + ' → ' + (hit ? '成功' : '被 ICE 挡下');
      if (hit) { addState(b, '敌', '瘫痪'); dmg = 6; b.敌方.HP = num(b.敌方.HP, 100) - dmg; }
    } else {
      const wObj = st.主角.武器[W.名] || (st.主角.武器[W.名] = { 档: W.档, 精度: W.精度, 弹匣: 12, 弹药: 12 });
      if (num(wObj.弹药, 0) <= 0) { line = '弹匣空了，先换弹'; }
      else {
        wObj.弹药 = num(wObj.弹药, 1) - 1;
        d = d20();
        atk = d + attr + skill + W.精度 + tier + num(b.瞄准, 0);
        dv = 18 + (DIST[b.距离] ?? 3) + (COVER[b.掩体] ?? 0) + (PART[part] ?? 0);
        hit = atk >= dv; crit = hit && atk - dv >= 8;
        const m = Math.max(0, atk - dv);
        dmg = hit ? Math.round((6 + W.档 * 4 + m) * (crit ? 1.6 : 1) * (part === '头' ? 2 : part === '四肢' ? 0.7 : 1)) : 0;
        dmg = Math.max(0, dmg - num(b.敌方.甲, 0));
        if (dmg > 0) {
          b.敌方.HP = num(b.敌方.HP, 100) - dmg;
          if (dmg >= 28) addState(b, '敌', '流血');
          if (crit) addState(b, '敌', '眩晕');
        }
        line = (kind === '近战' ? '近战' : '射击') + '（' + W.名 + '）d20 ' + d + ' + ' + (attr + skill + W.精度 + tier) + ' = ' + atk
          + ' vs DV ' + dv + ' → ' + (hit ? (crit ? '暴击' : '命中') : '落空') + (dmg > 0 ? ' ' + dmg + ' 伤（甲 ' + num(b.敌方.甲, 0) + '）' : '');
        b.瞄准 = 0;
      }
    }

    let back = '';
    const down = (b.敌方.状态 || []).includes('瘫痪') || (b.敌方.状态 || []).includes('眩晕');
    if (!down && act !== '闪避' && num(b.敌方.HP, 100) > 0) {
      const ed = d20(), eAttr = foe >= 90 ? 8 : foe >= 60 ? 6 : foe >= 30 ? 4 : 2;
      const eatk = ed + eAttr + Math.round((foe - me) / 8);
      const edv = 18 + (COVER[b.掩体] ?? 0) + (act === '移动' ? 2 : 0);
      const ehit = eatk >= edv;
      let edmg = 0;
      if (ehit) {
        edmg = Math.max(0, Math.round(8 + Math.max(0, eatk - edv) * 1.2) - num(st.主角.义体护甲, 0) - cyberArmor(st));
        if (edmg > 0) { st.主角.生命 = num(st.主角.生命, 100) - edmg; if (edmg >= 25) pushUnique(b.我方状态, '流血'); }
      }
      back = '｜敌反击 d20 ' + ed + ' + ' + (eAttr + Math.round((foe - me) / 8)) + ' = ' + eatk + ' vs DV ' + edv + ' → ' + (ehit ? '命中 ' + edmg + ' 伤' : '未中');
    } else if (down) back = '｜敌方 ' + (b.敌方.状态 || []).join('、') + '，这一轮打不出来';

    let tick = '';
    if ((b.我方状态 || []).includes('流血')) { st.主角.生命 = num(st.主角.生命, 100) - 6; tick += '｜我流血 -6'; }
    if ((b.敌方.状态 || []).includes('流血')) { b.敌方.HP = num(b.敌方.HP, 100) - 6; tick += '｜敌流血 -6'; }

    if (num(st.主角.生命, 100) <= 0) { st.主角.伤势 = '濒死'; pushUnique(b.我方状态, '濒死'); }
    if (num(st.主角.生命, 100) <= -20) { st.主角.伤势 = '死亡'; b.交战中 = false; b.结论 = '你死了'; }
    if (num(b.敌方.HP, 100) <= 0) { b.交战中 = false; b.结论 = (b.敌人 || '对方') + ' 倒下'; pushUnique(b.敌方.状态, '击倒'); }

    b.骰.push({ 轮: b.回合, 动作: act, d20: d, 总: atk, DV: dv, 果: hit ? (crit ? '暴击' : '命中') : (['换弹', '瞄准', '闪避', '移动'].includes(act) ? act : '落空'), 伤: dmg });
    if (b.骰.length > 20) b.骰 = b.骰.slice(-20);

    b.结算 = '【交火 · 回合 ' + b.回合 + '】我 ' + Math.max(0, num(st.主角.生命, 100)) + '/100 · 弹药 ' + num(st.主角.武器?.[W.名]?.弹药, 0)
      + ' ｜ 敌 ' + Math.max(0, num(b.敌方.HP, 100)) + '/100 · 甲 ' + num(b.敌方.甲, 0)
      + ' ｜ ' + line + back + tick + (b.结论 ? ' ｜ ' + b.结论 : '');
    b.动作 = ''; b.闪避 = 0;
    return b.结算;
  }
  function pushUnique(arr, v) { if (Array.isArray(arr) && v && !arr.includes(v)) arr.push(v); }
  function addState(b, side, s) {
    if (side === '敌') { b.敌方.状态 = Array.isArray(b.敌方.状态) ? b.敌方.状态 : []; pushUnique(b.敌方.状态, s); }
    else pushUnique(b.我方状态, s);
  }
  function cyberArmor(st) {
    const c = st.主角.义体 || {};
    return Object.keys(c).reduce((n, k) => n + (/皮下装甲|军用甲|钛合金|装甲/i.test(k) ? 4 : /义体|植入/i.test(k) ? 1 : 0), 0);
  }

  // ---------------- 合欢 · 神魂 ----------------
  function seedSouls(st) {
    st.众生 = st.众生 || {};
    for (const s of SOULS) {
      const cur = st.众生[s.id];
      if (cur && cur.类别 === '神魂') continue;
      st.众生[s.id] = {
        姓名: s.姓名, 仙号: s.仙号, 别名: s.仙号, 类别: '神魂', 阵营: '识海', 阶级: '神魂',
        DC: realmDC(s.境, s.层), HP: 100, 好感: s.好感, 信任: s.信任, 在场: '离场', 状态: '神魂态',
        简介: s.仙号 + '，寄在你识海里的神魂，只有你看得见。',
        境界: { 境: s.境, 层: s.层 }, 道行: s.道行, 立绘: s.art ? 'art:' + s.art : '',
        事件录: [], 神魂: true,
      };
    }
  }

  function soulList(st) { return SOULS.map(s => ({ id: s.id, 姓名: s.姓名, 仙号: s.仙号 })); }

  /** 双修：道行 +5~15（元阳<30 减半），元阳 −5~15 */
  function dual(st, id) {
    const h = st.合欢;
    const sid = id || h.当前神魂;
    const p = st.众生[sid];
    if (!p) return { ok: false, msg: '没有这位神魂' };
    const low = num(h.元阳, 100) < 30;
    let gain = 5 + Math.floor(Math.random() * 11);
    if (low) gain = Math.max(2, Math.ceil(gain / 2));
    const cost = 5 + Math.floor(Math.random() * 11);
    st.主角.道行 = num(st.主角.道行, 0) + gain;
    h.元阳 = clamp(num(h.元阳, 100) - cost, 0, 100);
    h.双修次数 = num(h.双修次数, 0) + 1;
    p.道行 = num(p.道行, 0) + 2;
    p.好感 = clamp(num(p.好感, 0) + 2, -100, 100);
    const up = settleRealm(st);
    return { ok: true, gain, cost, low, up };
  }

  function settleRealm(st) {
    const a = st.主角;
    let ups = 0, guard = 0;
    while (guard++ < 50) {
      const need = REALM_COST[a.境界.境] || 100;
      if (num(a.道行, 0) < need) break;
      a.道行 = num(a.道行, 0) - need;
      const max = REALM_MAX[a.境界.境] || 9;
      if (num(a.境界.层, 1) >= max) {
        const i = REALMS.indexOf(a.境界.境);
        a.境界 = { 境: REALMS[Math.min(i + 1, REALMS.length - 1)], 层: 1 };
        if (a.境界.境 === '元婴' && a.境界.层 === 4) { a.道行 = Math.min(a.道行, 299); break; }
      } else a.境界.层 = num(a.境界.层, 1) + 1;
      ups++;
    }
    return ups;
  }

  /** 借力：扣元阳 10，加成 +5~8，3 轮 */
  function lend(st, id) {
    const h = st.合欢;
    const sid = id || h.当前神魂;
    if (!st.众生[sid]) return { ok: false, msg: '没有这位神魂' };
    if (num(h.元阳, 100) < 30) return { ok: false, msg: '元阳低于 30，借不动' };
    const bonus = 5 + Math.floor(Math.random() * 4);
    h.借力 = { 神魂: sid, 加成: bonus, 剩余: 3 };
    h.元阳 = clamp(num(h.元阳, 100) - 10, 0, 100);
    return { ok: true, bonus };
  }

  function setMode(st, mode) {
    st.合欢.模式 = mode === '神魂' ? '神魂' : '普通';
    if (st.合欢.模式 === '神魂') {
      seedSouls(st);
      if (!st.合欢.当前神魂) st.合欢.当前神魂 = SOULS[Math.floor(Math.random() * SOULS.length)].id;
    } else {
      st.合欢.借力 = { 神魂: '', 加成: 0, 剩余: 0 };
    }
  }

  // ---------------- 随机遭遇（道渊的 RANDOM_TIER 思路，引擎内实现） ----------------
  const NPC_FIRST = ['老周', '玛拉', '维克', '小六', '阿杰', '洛琪', '巴特', '静子', '铁头', '米拉', '老K', '桑尼', '阿曼', '德克', '灰狼'];
  const NPC_ROLE = [
    { 名: '街头小贩', 类别: '路人', dc: 8 }, { 名: '拾荒者', 类别: '路人', dc: 8 },
    { 名: '六街帮跑腿', 类别: '敌对', dc: 14 }, { 名: '虎爪帮打手', 类别: '敌对', dc: 28 },
    { 名: '漩涡帮混混', 类别: '敌对', dc: 26 }, { 名: 'NCPD 巡警', 类别: '敌对', dc: 24 },
    { 名: '中间人', 类别: '中间人', dc: 20 }, { 名: '义体医生', 类别: '盟友', dc: 18 },
    { 名: '酒保', 类别: '路人', dc: 8 }, { 名: '莫克斯女孩', 类别: '盟友', dc: 16 },
  ];
  function spawnNPC(st) {
    const use = Object.values(st.众生 || {});
    if (use.length >= 14) return null;
    const role = NPC_ROLE[Math.floor(Math.random() * NPC_ROLE.length)];
    let name = NPC_FIRST[Math.floor(Math.random() * NPC_FIRST.length)];
    if (use.some(p => p.姓名 === name)) name = name + '·' + Math.floor(Math.random() * 90 + 10);
    const id = 'npc_' + name + '_' + Math.floor(Math.random() * 900 + 100);
    st.众生[id] = { 姓名: name, 类别: role.类别, 阵营: role.类别 === '敌对' ? '街头帮派' : '中立', 阶级: role.名, DC: role.dc, HP: 100, 好感: 0, 信任: 0, 在场: '离场', 状态: '常规', 简介: role.名 + '，在夜之城讨生活。', 事件录: [] };
    st.世界.遭遇冷却 = 8 + Math.floor(Math.random() * 6);
    log('随机登场：' + name + '（' + role.名 + '）');
    return name;
  }

  // ---------------- 成就 ----------------
  const ACH = [
    { id: 's01', 名: '初入夜之城', auto: s => num(s.计数.委托, 0) >= 1 },
    { id: 's02', 名: '名字被人记住', auto: s => num(s.主角.声望, 0) >= 10 },
    { id: 's04', 名: '铁与血肉', auto: s => Object.keys(s.主角.义体 || {}).length >= 1 },
    { id: 's12', 名: '不留活口', auto: s => num(s.计数.击杀, 0) >= 15 },
    { id: 's13', 名: '静默的刀', auto: s => num(s.计数.潜入, 0) >= 1 },
    { id: 's15', 名: '载具劫案', auto: s => num(s.计数.劫车, 0) >= 1 },
    { id: 's16', 名: '网络幽灵', auto: s => num(s.计数.破解, 0) >= 8 },
    { id: 's17', 名: '公敌', auto: s => num(s.主角.通缉, 0) >= 5 },
    { id: 's18', 名: '传奇', auto: s => num(s.主角.声望, 0) >= 40 },
  ];
  function grant(st) {
    for (const a of ACH) {
      if (st.成就.some(x => x.名 === a.名)) continue;
      let ok = false; try { ok = !!a.auto(st); } catch (_) {}
      if (ok) st.成就.push({ id: a.id, 名: a.名, 时: st.世界.日期 });
    }
  }

  // ---------------- 状态行（给模型，隐藏） ----------------
  function statusLine(st) {
    const a = st.主角, w = st.世界, b = st.战斗;
    const L = [];
    L.push('《' + w.日期 + ' ' + w.时段 + ' · ' + w.区域 + '·' + w.地点 + ' · 危机 ' + w.危机 + '》');
    if (st.合欢 && st.合欢.模式 === '神魂') {
      const L2 = lendInfo(st) ? '｜借力+' + st.合欢.借力.加成 + '(' + st.合欢.借力.剩余 + '轮)' : '';
      L.push('我：' + a.姓名 + '｜坠世散仙｜' + (a.境界.境) + '·' + stageName(a.境界.境, a.境界.层) + '｜战力 ' + myPower(st) + L2
        + '｜道行 ' + a.道行 + '｜元阳 ' + st.合欢.元阳 + '｜HP ' + a.生命 + '｜€' + a.欧元);
      L.push('神魂：' + (st.众生[st.合欢.当前神魂]?.姓名 || '未定') + '｜双修 ' + st.合欢.双修次数 + ' 次');
    } else {
      L.push('我：' + a.姓名 + '｜' + a.职业 + '｜' + a.阶级 + '｜战力 ' + myPower(st) + '｜HP ' + a.生命 + '｜人性 ' + a.人性 + '｜€' + a.欧元 + '｜通缉 ' + a.通缉 + '/5');
    }
    const attrs = ATTRS.map(k => k + a.属性[k]).join(' ');
    const skills = SKILLS.filter(k => a.技能[k] > 0).map(k => k + a.技能[k]).join(' ');
    L.push('属性：' + attrs + '｜技能：' + skills);
    const bag = Object.keys(a.背包 || {}).map(n => n + '×' + num(a.背包[n].数, 1)).join('、') || '空';
    const cy = Object.keys(a.义体 || {}).join('、') || '无';
    L.push('行囊：' + bag + '｜义体：' + cy);
    if (b.交战中) L.push('交火：第' + b.回合 + '回合｜' + b.敌人 + ' ' + Math.max(0, num(b.敌方.HP, 100)) + '/100｜距离 ' + b.距离 + '｜掩体 ' + b.掩体);
    return '<selfmvu>' + L.join('\n') + '</selfmvu>';
  }

  /** 给玩家看的状态栏（纯文本，不是 HTML 面板） */
  function visibleBar(st, patchCount) {
    const a = st.主角, w = st.世界, h = st.合欢 || {};
    const soul = h.模式 === '神魂'
      ? ' ｜ 道行 ' + num(a.道行, 0) + ' · 元阳 ' + num(h.元阳, 100) + (lendInfo(st) ? ' · 借力+' + h.借力.加成 : '')
      : ' ｜ 人性 ' + num(a.人性, 100) + ' · 声望 ' + num(a.声望, 0);
    const fight = st.战斗 && st.战斗.交战中 ? ' ｜ 交火·' + st.战斗.敌人 : '';
    return '> **【夜之城 2077】** ' + w.日期 + ' ' + w.时段 + ' · ' + w.区域 + '·' + w.地点
      + ' ｜ €' + num(a.欧元, 0) + ' ｜ HP ' + Math.max(0, num(a.生命, 100)) + '/100' + soul + fight
      + ' ｜ 补丁 ' + (patchCount == null ? '?' : patchCount) + ' ｜ MVU v' + BUILD;
  }

  // ---------------- 消息处理 ----------------
  const VERDICT = st => {
    const b = st.战斗;
    const me = myPower(st), foe = enemyOf(st).dc, t = TIER(me, foe);
    if (b.交战中) return '【交火】我 ' + me + ' vs ' + enemyOf(st).label + ' ' + foe + ' ｜ ' + t.tier + ' —— ' + t.verdict;
    if (b.敌人) return '【战力对比】我 ' + me + ' vs ' + enemyOf(st).label + ' ' + foe + ' ｜ ' + t.tier;
    return '';
  };

  async function handle(id) {
    let msg;
    try { msg = (await getChatMessages(id))[0]; } catch (_) { return; }
    if (!msg || msg.role !== 'assistant') return;
    const st = state || loadState();
    const body0 = String(msg.message || '');
    const ops = extractPatches(body0);
    if (ops.length) applyOps(st, ops);
    normalize(st);
    resolveCombat(st);
    if (st.合欢 && num(st.合欢.借力?.剩余, 0) > 0) {
      st.合欢.借力.剩余 = num(st.合欢.借力.剩余, 0) - 1;
      if (st.合欢.借力.剩余 <= 0) st.合欢.借力 = { 神魂: '', 加成: 0, 剩余: 0 };
    }
    grant(st);
    if (num(st.世界.遭遇冷却, 12) <= 0) spawnNPC(st);
    else st.世界.遭遇冷却 = num(st.世界.遭遇冷却, 12) - 1;
    saveState(st);

    const body = body0.replace(/<selfmvu>[\s\S]*?<\/selfmvu>/gi, '').replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '').trim();
    const verdict = st.战斗.结算 || VERDICT(st);
    const out = (verdict ? verdict + '\n\n' : '') + body + '\n\n' + visibleBar(st, (ops || []).length) + '\n\n' + statusLine(st);
    try { await setChatMessages([{ message_id: id, message: out }], { refresh: 'affected' }); } catch (e) { warn('写消息失败', e); }
    log('v' + BUILD + ' 处理完成：patch ' + ops.length + ' 条');
  }

  // ---------------- 对外接口（给 Dock） ----------------
  window.NC = {
    BUILD, DEFAULTS,
    getState: () => (state = state || loadState()),
    reload: () => { state = loadState(); listeners.forEach(f => { try { f(state); } catch (_) {} }); return state; },
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    patch: (ops) => { const st = state || loadState(); applyOps(st, ops); normalize(st); resolveCombat(st); grant(st); if (num(st.世界.遭遇冷却, 12) <= 0) spawnNPC(st); saveState(st); return st; },
    set: (path, value) => { const st = state || loadState(); setPath(st, path, value); normalize(st); resolveCombat(st); grant(st); saveState(st); return st; },
    save: (st) => { normalize(st); saveState(st); return st; },
    refresh: (id) => handle(id == null ? Math.max(0, getLastMessageId()) : id),
    art: (key) => ART[key] || '',
    souls: () => SOULS.map(x => ({ id: x.id, 姓名: x.姓名, 仙号: x.仙号, 立绘: x.art ? (ART[x.art] || '') : '' })),
    soulList: () => soulList(state || loadState()),
    dual: (id) => { const st = state || loadState(); const r = dual(st, id); saveState(st); return r; },
    lend: (id) => { const st = state || loadState(); const r = lend(st, id); saveState(st); return r; },
    setMode: (m) => { const st = state || loadState(); setMode(st, m); saveState(st); return st; },
    settleRealm: () => { const st = state || loadState(); const n = settleRealm(st); saveState(st); return n; },
    myPower, enemyOf, TIER, statusLine,
  };

  // ---------------- 启动 ----------------
  try {
    eventOn(tavern_events.MESSAGE_RECEIVED, id => handle(id).catch(e => warn('处理消息出错', e)));
    eventOn(tavern_events.CHAT_CHANGED, () => { state = loadState(); listeners.forEach(f => { try { f(state); } catch (_) {} }); });
    state = loadState();
    try { const v0 = getVariables({ type: 'chat' }); if (!v0 || !v0[NS]) saveState(state); } catch (_) {}
    log('引擎 v' + BUILD + ' 已挂载');
    try { toastr.info('夜之城 2077 引擎 v' + BUILD + ' 已挂载', 'night-city'); } catch (_) {}
  } catch (e) { warn('挂载失败', e); }
})();
