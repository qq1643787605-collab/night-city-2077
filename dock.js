/* 夜之城 2077 · Dock（可编辑面板；角色脚本，无外部依赖）
 * 依赖 engine 暴露的 window.NC。所有改动直接写 chat 变量并刷新。
 */
(() => {
  'use strict';
  if (window.__NC_DOCK__) return;
  window.__NC_DOCK__ = true;

  const CSS = `
  #ncDockBtn{position:fixed;right:14px;bottom:78px;z-index:99998;width:52px;height:52px;border-radius:14px;
    border:1px solid #2b6c8a;background:linear-gradient(160deg,#0b1a24,#050a0f);color:#8fd6ff;
    font:700 13px/1 ui-monospace,Consolas,monospace;cursor:pointer;box-shadow:0 6px 22px #000c,0 0 0 1px #0ff1 inset}
  #ncDockBtn:active{transform:scale(.96)}
  #ncDock{position:fixed;right:10px;bottom:132px;z-index:99999;width:min(380px,calc(100vw - 20px));max-width:calc(100vw - 20px);
    box-sizing:border-box;max-height:74vh;
    display:flex;flex-direction:column;border:1px solid #2b6c8a;border-radius:14px;overflow:hidden;
    background:linear-gradient(180deg,#08131c,#04080c);color:#cfe3ff;
    font:12.5px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 18px 60px #000d}
  #ncDock.hidden{display:none}
  #ncDock .hd{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #12303f;
    background:linear-gradient(90deg,#0a2030,#071019)}
  #ncDock .hd b{font:700 12px/1 ui-monospace,Consolas,monospace;letter-spacing:2px;color:#8fd6ff}
  #ncDock .hd .sp{flex:1}
  #ncDock .hd button{background:none;border:1px solid #1b4256;color:#8fd6ff;border-radius:8px;padding:3px 8px;cursor:pointer;font-size:11px}
  #ncDock .tabs{display:flex;flex-wrap:wrap;gap:4px;padding:7px 8px;border-bottom:1px solid #12303f;background:#050d13;max-width:100%;box-sizing:border-box}
  #ncDock .tabs button{flex:0 0 auto;background:#0a1922;border:1px solid #12303f;color:#7fa8bc;border-radius:999px;
    padding:3px 9px;font-size:11px;cursor:pointer}
  #ncDock .tabs button.on{background:#12384a;color:#9fe8ff;border-color:#2b6c8a}
  #ncDock .bd{padding:8px 10px 12px;overflow:auto;flex:1}
  #ncDock .row{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px dashed #0e2634;flex-wrap:wrap}
  #ncDock .row .k{color:#5d7f93;min-width:64px;font-size:11.5px}
  #ncDock .row .v{flex:1;text-align:right;color:#eaf7ff;font-size:12px}
  #ncDock .row .v.ed{cursor:pointer;border-bottom:1px dotted #235; }
  #ncDock .num{display:flex;align-items:center;gap:4px;margin-left:auto}
  #ncDock .num button{width:22px;height:22px;border-radius:6px;border:1px solid #1b4256;background:#0a1922;color:#8fd6ff;cursor:pointer}
  #ncDock .num span{min-width:34px;text-align:center;color:#eaf7ff}
  #ncDock .bar{height:6px;border-radius:3px;background:#0d2230;overflow:hidden;flex:1;margin-left:6px}
  #ncDock .bar i{display:block;height:100%;background:linear-gradient(90deg,#2b6c8a,#4be3a2)}
  #ncDock .sec{color:#4be3a2;font-size:11px;letter-spacing:1px;padding:9px 0 3px}
  #ncDock .item{display:flex;align-items:center;gap:6px;padding:5px 0;border-bottom:1px dashed #0e2634}
  #ncDock .item .n{flex:1;color:#d7ecff}
  #ncDock .item .m{color:#4f7d94;font-size:11px}
  #ncDock .item button{background:#0a1922;border:1px solid #1b4256;color:#8fd6ff;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:11px}
  #ncDock .item button.del{border-color:#5a2230;color:#ff7b8a}
  #ncDock .add{width:100%;margin-top:6px;background:#0a2030;border:1px dashed #2b6c8a;color:#8fd6ff;border-radius:8px;padding:6px;cursor:pointer;font-size:11.5px}
  #ncDock .acts{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
  #ncDock .acts button{flex:1 1 30%;background:#0d2a38;border:1px solid #2b6c8a;color:#9fe8ff;border-radius:8px;padding:7px 4px;cursor:pointer;font-size:11.5px}
  #ncDock .acts button:active{background:#164a60}
  #ncDock .note{color:#4f7d94;font-size:11px;padding:4px 0 6px}
  #ncDock .settle{color:#8fd6ff;font-size:11.5px;line-height:1.6;padding:6px 0;white-space:pre-wrap}
  #ncDock .ava{width:34px;height:46px;border-radius:6px;object-fit:cover;object-position:top center;border:1px solid #1b4256;flex:0 0 auto;cursor:pointer;background:#0a1922}
  #ncDock .ava.ph{display:flex;align-items:center;justify-content:center;color:#3f6b80;font-size:15px}
  #ncDock .soul{display:flex;align-items:center;gap:7px;padding:5px 0;border-bottom:1px dashed #0e2634}
  #ncDock .soul .n{flex:1;color:#d7ecff;font-size:12px}
  #ncDock .soul .m{color:#6f628f;font-size:10.5px}
  #ncDock .soul button{background:#0a1922;border:1px solid #1b4256;color:#8fd6ff;border-radius:6px;padding:2px 6px;cursor:pointer;font-size:10.5px}
  #ncDock .soul button.on{background:#3a2350;border-color:#7a4fa8;color:#e0c8ff}
  `;

  const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

  let tab = '档案';
  let el = null;

  function artSrc(p) {
    const v = (p && p.立绘) || '';
    if (!v) return '';
    if (v.indexOf('art:') === 0) return (window.NC && window.NC.art && window.NC.art(v.slice(4))) || '';
    if (v.indexOf('local:') === 0) { try { return localStorage.getItem('nc_art_' + v.slice(6)) || ''; } catch (_) { return ''; } }
    return v;
  }
  function pickLocalArt(name, cb) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { try { localStorage.setItem('nc_art_' + name, String(fr.result)); } catch (_) {} cb('local:' + name); };
      fr.readAsDataURL(f);
    };
    inp.click();
  }

  function st() { return (window.NC && window.NC.getState()) || {}; }
  // 注意：st() 每次都返回快照，保存必须把「改过的那份」传进来，不能重新 getState
  function save(snap) { const s = snap || st(); if (window.NC) window.NC.save(s); }

  function edit(text, cb) {
    const v = window.prompt('修改', text);
    if (v === null) return;
    cb(String(v).trim());
  }

  // ---------- 渲染 ----------
  function render() {
    if (!el) return;
    const s = st();
    const a = s.主角 || {}, w = s.世界 || {}, b = s.战斗 || {};
    const body = el.querySelector('.bd');
    const tabs = ['档案', '属性', '合欢', '背包', '义体', '众生', '交火', '成就', '世界'];
    el.querySelector('.tabs').innerHTML = tabs.map(t => `<button data-t="${t}" class="${t === tab ? 'on' : ''}">${t}</button>`).join('');
    el.querySelector('.tabs').onclick = e => { const t = e.target.closest('button'); if (!t) return; tab = t.dataset.t; render(); };

    const rowNum = (label, val, path, step = 1, lo = -1e9, hi = 1e9) =>
      `<div class="row"><span class="k">${label}</span>
        <span class="num"><button data-dec="${path}" data-step="${step}" data-lo="${lo}" data-hi="${hi}">−</button>
        <span>${esc(val)}</span><button data-inc="${path}" data-step="${step}" data-lo="${lo}" data-hi="${hi}">+</button></span></div>`;
    const rowTxt = (label, val, path) => `<div class="row"><span class="k">${label}</span><span class="v ed" data-edit="${path}">${esc(val)}</span></div>`;
    const bar = (label, val, max) => `<div class="row"><span class="k">${label}</span><span class="v" style="flex:0 0 auto">${val}</span><div class="bar"><i style="width:${Math.max(0, Math.min(100, (num(val) / max) * 100))}%"></i></div></div>`;

    let h = '';
    if (tab === '档案') {
      h += rowTxt('姓名', a.姓名, '主角.姓名') + rowTxt('性别', a.性别, '主角.性别') + rowTxt('年龄', a.年龄, '主角.年龄')
        + rowTxt('出身', a.出身, '主角.出身') + rowTxt('职业', a.职业, '主角.职业') + rowTxt('阶级', a.阶级, '主角.阶级')
        + (s.合欢 && s.合欢.模式 === '神魂'
          ? rowTxt('境界', (a.境界?.境 || '') + ' · ' + ((a.境界?.层 || 1) + (a.境界?.境 === '练气' ? ' 层' : ' 阶')), '主角.境界.层')
          : '')
        + bar('生命', a.生命, 100) + bar('人性', a.人性, 100) + bar('神经负荷', a.神经负荷, 100)
        + rowNum('声望', a.声望, '主角.声望', 1, 0, 100)
        + rowNum('欧元', a.欧元, '主角.欧元', 50, 0, 1e8)
        + rowNum('通缉', a.通缉, '主角.通缉', 1, 0, 5)
        + rowTxt('伤势', a.伤势, '主角.伤势')
        + `<div class="note">战力 ${window.NC ? window.NC.myPower(s) : '—'}</div>`;
    } else if (tab === '属性') {
      h += `<div class="sec">属性（1–10）</div>`;
      for (const k of ['肉体', '反射', '技术', '智力', '冷静', '感知']) h += rowNum(k, a.属性?.[k] ?? 5, '主角.属性.' + k, 1, 1, 10);
      h += `<div class="sec">技能（0–6）</div>`;
      for (const k of ['枪械', '近战', '重武器', '破解', '潜行', '技术', '社交', '驾驶']) h += rowNum(k, a.技能?.[k] ?? 0, '主角.技能.' + k, 1, 0, 6);
    } else if (tab === '合欢') {
      const hh = s.合欢 || {}; const on = hh.模式 === '神魂';
      h += `<div class="row"><span class="k">模式</span><span class="v" style="flex:0 0 auto">
        <button class="pick" data-mode="普通" style="margin-left:4px;background:${!on ? '#164a60' : '#0a1922'};border:1px solid #1b4256;color:#8fd6ff;border-radius:6px;padding:2px 8px">普通</button>
        <button class="pick" data-mode="神魂" style="margin-left:4px;background:${on ? '#3a2350' : '#0a1922'};border:1px solid #7a4fa8;color:#e0c8ff;border-radius:6px;padding:2px 8px">神魂</button></span></div>`;
      if (!on) {
        h += `<div class="note">现在是普通模式。点「神魂」觉醒合欢系统：八位神魂进识海，战力改按境界算。</div>`;
      } else {
        h += bar('元阳', hh.元阳, 100)
          + `<div class="row"><span class="k">当前神魂</span><span class="v">${esc((s.众生[hh.当前神魂] || {}).姓名 || '未定')}</span></div>`
          + rowNum('道行', a.道行, '主角.道行', 5, 0, 999)
          + `<div class="row"><span class="k">双修</span><span class="v">${hh.双修次数 || 0} 次</span></div>`
          + `<div class="row"><span class="k">借力</span><span class="v">${hh.借力 && hh.借力.神魂 ? (s.众生[hh.借力.神魂] || {}).姓名 + ' +' + hh.借力.加成 + '（剩 ' + hh.借力.剩余 + ' 轮）' : '无'}</span></div>`
          + `<div class="acts"><button data-act2="dual">双修</button><button data-act2="lend">借力</button><button data-act2="settle">结算境界</button></div>`
          + `<div class="sec">八位神魂</div>`;
        for (const so of ((window.NC && window.NC.souls && window.NC.souls()) || [])) {
          const p = s.众生[so.id] || {};
          const src = artSrc(p) || so.立绘 || '';
          const chip = src ? `<img class="ava" data-art="${esc(so.id)}" src="${esc(src)}">` : `<div class="ava ph" data-art="${esc(so.id)}">${esc((so.姓名 || '?')[0])}</div>`;
          h += `<div class="soul">${chip}<span class="n">${esc(so.姓名)} <span class="m">${esc(so.仙号 || '')} · HP${Math.max(0, num(p.HP, 100))}</span></span>
            <button data-pick="${esc(so.id)}" class="${hh.当前神魂 === so.id ? 'on' : ''}">${hh.当前神魂 === so.id ? '当前' : '选她'}</button></div>`;
        }
        h += `<div class="note">元阳 < 30 时双修收益减半；借力扣元阳 10，持续 3 轮。</div>`;
      }
    } else if (tab === '背包') {
      h += `<div class="sec">行囊（${Object.keys(a.背包 || {}).length} 种）</div>`;
      for (const [n, it] of Object.entries(a.背包 || {})) {
        h += `<div class="item"><span class="n">${esc(n)}</span><span class="m">${esc(it.类 || '')} ×${num(it.数, 1)}</span>
          <button data-dec="主角.背包.${esc(n)}.数" data-step="1" data-lo="0" data-hi="999">−</button>
          <button data-inc="主角.背包.${esc(n)}.数" data-step="1" data-lo="0" data-hi="999">+</button>
          <button class="del" data-del="主角.背包.${esc(n)}">删</button></div>`;
      }
      h += `<button class="add" data-new="背包">＋ 新增物品</button>`;
    } else if (tab === '义体') {
      h += `<div class="sec">义体（${Object.keys(a.义体 || {}).length} 件）</div>`;
      for (const [n, it] of Object.entries(a.义体 || {})) {
        h += `<div class="item"><span class="n">${esc(n)}</span><span class="m">${esc(it.位 || '')} · ${esc(it.效 || '')}</span>
          <button class="del" data-del="主角.义体.${esc(n)}">拆</button></div>`;
      }
      h += `<button class="add" data-new="义体">＋ 植入义体</button>`;
    } else if (tab === '众生') {
      const ppl = Object.entries(s.众生 || {});
      h += `<div class="sec">众生（${ppl.length} 人）</div>`;
      for (const [id, p] of ppl) {
        const src = artSrc(p);
        const chip = src ? `<img class="ava" data-art="${esc(id)}" src="${esc(src)}">` : `<div class="ava ph" data-art="${esc(id)}">${esc((p.姓名 || '?')[0])}</div>`;
        h += `<div class="item">${chip}<span class="n">${esc(p.姓名)} <span class="m">${esc(p.类别 || '')} · DC${num(p.DC, 12)} · HP${Math.max(0, num(p.HP, 100))}</span></span>
          <button data-here="${esc(id)}">${p.在场 === '在场' ? '在场' : '叫来'}</button>
          <button class="del" data-delppl="${esc(id)}">删</button></div>`;
      }
      h += `<button class="add" data-new="众生">＋ 登记新面孔</button>`;
    } else if (tab === '交火') {
      h += rowTxt('敌人', b.敌人 || '—', '战斗.敌人') + rowNum('敌DC', b.敌DC ?? 0, '战斗.敌DC', 2, 0, 200)
        + `<div class="row"><span class="k">距离</span><span class="v">${['贴身', '近距', '中距', '远距', '超远'].map(v => `<button class="pick" data-dist="${v}" style="margin-left:4px;background:${b.距离 === v ? '#164a60' : '#0a1922'};border:1px solid #1b4256;color:#8fd6ff;border-radius:6px;padding:2px 6px">${v}</button>`).join('')}</span></div>`
        + `<div class="row"><span class="k">掩体</span><span class="v">${['无', '半掩体', '全掩体', '战术位'].map(v => `<button class="pick" data-cover="${v}" style="margin-left:4px;background:${b.掩体 === v ? '#164a60' : '#0a1922'};border:1px solid #1b4256;color:#8fd6ff;border-radius:6px;padding:2px 6px">${v}</button>`).join('')}</span></div>`
        + `<div class="row"><span class="k">敌方</span><span class="v">HP ${Math.max(0, num(b.敌方?.HP, 100))} · 甲 ${num(b.敌方?.甲, 0)} ${(b.敌方?.状态 || []).join('、')}</span></div>`
        + `<div class="acts">${['射击', '近战', '破解', '换弹', '瞄准', '闪避', '移动'].map(x => `<button data-act="${x}">${x}</button>`).join('')}</div>`
        + `<div class="settle">${esc(b.结算 || '（还没开打）')}</div>`;
    } else if (tab === '成就') {
      h += `<div class="sec">成就（${(s.成就 || []).length}/18）</div>`;
      for (const x of (s.成就 || [])) h += `<div class="row"><span class="k">◆</span><span class="v">${esc(x.名)}</span></div>`;
      if (!(s.成就 || []).length) h += `<div class="note">还没有解锁成就</div>`;
    } else {
      h += rowTxt('日期', w.日期, '世界.日期') + rowTxt('时段', w.时段, '世界.时段')
        + rowTxt('区域', w.区域, '世界.区域') + rowTxt('地点', w.地点, '世界.地点')
        + rowTxt('天气', w.天气, '世界.天气') + rowTxt('危机', w.危机, '世界.危机')
        + rowNum('遭遇冷却', w.遭遇冷却, '世界.遭遇冷却', 1, 0, 20)
        + `<button class="add" data-spawn="1">＋ 立刻生成一个路人</button>`;
    }
    body.innerHTML = h;
  }

  // ---------- 事件 ----------
  function bind() {
    el.addEventListener('click', (e) => {
      const t = e.target.closest('button, .v.ed');
      if (!t) return;
      const s = st();
      const inc = t.dataset.inc, dec = t.dataset.dec;
      if (inc || dec) {
        const p = inc || dec, step = num(t.dataset.step, 1) * (inc ? 1 : -1), lo = num(t.dataset.lo, -1e9), hi = num(t.dataset.hi, 1e9);
        const cur = num(get(s, p), 0);
        set(s, p, Math.min(hi, Math.max(lo, cur + step)));
        save(s); render(); return;
      }
      if (t.dataset.edit) { const p = t.dataset.edit; edit(get(s, p) ?? '', v => { set(s, p, /^\d+$/.test(v) ? Number(v) : v); save(s); render(); }); return; }
      if (t.dataset.del) { const p = t.dataset.del; const ks = p.split('.'); const last = ks.pop(); const par = get(s, ks.join('.')); if (par) delete par[last]; save(s); render(); return; }
      if (t.dataset.delppl) { delete s.众生[t.dataset.delppl]; save(s); render(); return; }
      if (t.dataset.here) { const p = s.众生[t.dataset.here]; p.在场 = p.在场 === '在场' ? '离场' : '在场'; save(s); render(); return; }
      if (t.dataset.dist) { s.战斗.距离 = t.dataset.dist; save(s); render(); return; }
      if (t.dataset.cover) { s.战斗.掩体 = t.dataset.cover; save(s); render(); return; }
      if (t.dataset.act) { window.NC.patch([{ op: 'replace', path: '/战斗/动作', value: t.dataset.act }, { op: 'replace', path: '/战斗/交战中', value: true }]); render(); return; }
      if (t.dataset.mode) { window.NC.setMode(t.dataset.mode); save(window.NC.getState()); render(); return; }
      if (t.dataset.pick) { s.合欢.当前神魂 = t.dataset.pick; save(s); render(); return; }
      if (t.dataset.act2 === 'dual') { const r = window.NC.dual(); render(); return; }
      if (t.dataset.act2 === 'lend') { window.NC.lend(); render(); return; }
      if (t.dataset.act2 === 'settle') { window.NC.settleRealm(); render(); return; }
      if (t.dataset.art) {
        const id = t.dataset.art; const p = s.众生[id] || {};
        const url = window.prompt('立绘 URL（留空 = 从本地选图）', p.立绘 && p.立绘.indexOf(':') < 0 ? p.立绘 : '');
        if (url) { p.立绘 = url; save(s); render(); }
        else if (url === '') { pickLocalArt(p.姓名 || id, v => { p.立绘 = v; save(s); render(); }); }
        return;
      }
      if (t.dataset.spawn) { window.NC.patch([{ op: 'replace', path: '/世界/遭遇冷却', value: 0 }]); save(s); render(); return; }
      if (t.dataset.new) {
        const kind = t.dataset.new;
        if (kind === '背包') { const n = prompt('物品名'); if (!n) return; const c = num(prompt('数量', '1'), 1); s.主角.背包[n] = { 类: prompt('类别（武器/消耗品/材料/杂项）', '杂项') || '杂项', 数: c, 效: prompt('效果/说明', '') || '' }; }
        if (kind === '义体') { const n = prompt('义体名（如：螳螂刀）'); if (!n) return; s.主角.义体[n] = { 位: prompt('部位', '手臂') || '手臂', 效: prompt('效果', '') || '', 损耗: 0 }; }
        if (kind === '众生') { const n = prompt('姓名'); if (!n) return; const id = 'npc_' + Date.now().toString(36); s.众生[id] = { 姓名: n, 类别: prompt('类别（路人/盟友/中间人/敌对）', '路人') || '路人', 阵营: '中立', 阶级: '街头混混', DC: num(prompt('威胁 DC', '12'), 12), HP: 100, 好感: 0, 信任: 0, 在场: '在场', 状态: '常规', 简介: prompt('一句话简介', '') || '', 事件录: [] }; }
        save(s); render(); return;
      }
    });
  }
  function get(o, p) { return p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
  function set(o, p, v) { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] = a[k] || {}), o); t[last] = v; }

  // ---------- 挂载 ----------
  function mount() {
    if (!document.body || document.getElementById('ncDockBtn')) return;
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    const btn = $('<button id="ncDockBtn" title="夜之城 2077">夜<br>都</button>');
    el = $(`<div id="ncDock" class="hidden">
      <div class="hd"><b>NIGHT CITY 2077</b><span class="sp"></span>
        <button data-close="1">收起</button></div>
      <div class="tabs"></div><div class="bd"></div></div>`);
    document.body.appendChild(btn); document.body.appendChild(el);
    el.querySelector('[data-close]').onclick = () => el.classList.add('hidden');
    btn.onclick = () => { el.classList.toggle('hidden'); render(); };
    bind();
    render();
    if (window.NC && window.NC.subscribe) window.NC.subscribe(() => render());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
