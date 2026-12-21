/* 《冬夜流星》第二版 · 可玩版本引擎
 * 数据：window.YD2（js/v2/data-v2.js，由 yuanding-graph/build-game-v2.cjs 生成）
 * 页面、跳转、线索都来自页面模型（model-v2.cjs）：
 *   点＝链接；搜＝搜索框；输＝登录、密码、地址栏、页面上的小锁；触发＝剧情事件；下载＝安装加速器；提交＝报警
 */
(function () {
  'use strict';
  const D = window.YD2, C = D.cfg, N = D.N;
  const KEY = 'ydv2-save-1';
  const $ = s => document.querySelector(s);
  const app = document.getElementById('app');
  const def = () => ({ started: false, seen: {}, solved: {}, vpn: false, vpnInstalled: false, sess: 'ds', sms: false, toasts: {}, ends: {}, recent: [], q: {}, rsel: [] });
  let S;
  try { S = Object.assign(def(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = def(); }
  let LAST_SAVED = '';
  /* V2.21z：存档合并——几个标签页同时开着时，各存各的会互相覆盖（网页标签手里的旧存档把桌面刚记下的"通知已发"冲掉，同一条通知弹两次）。
     现在每次存档先读最新的存档，只把这个标签页自己改过的地方（和上次读到的存档比）写上去，别的标签页改的都留着 */
  const jcopy = v => JSON.parse(JSON.stringify(v));
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function merge3(base, mine, theirs) {
    if (isObj(mine) && isObj(theirs)) { const b = isObj(base) ? base : {}; const out = {}; for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs), ...Object.keys(b)])) { const v = merge3(b[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v; } return out; }
    return JSON.stringify(mine) === JSON.stringify(base) ? theirs : mine;   /* 这个标签页没改过的，用最新存档里的；改过的，用自己的 */
  }
  function applyInPlace(dst, src) { for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k]; for (const k of Object.keys(src)) { if (isObj(dst[k]) && isObj(src[k])) applyInPlace(dst[k], src[k]); else dst[k] = src[k]; } }
  let BASE = jcopy(S);   /* 上次读到（或写下）的存档 */
  const save = () => { try { const raw = localStorage.getItem(KEY); if (raw && raw !== LAST_SAVED) { try { applyInPlace(S, merge3(BASE, jcopy(S), Object.assign(def(), JSON.parse(raw)))); } catch (e) { } } const j = JSON.stringify(S); BASE = JSON.parse(j); if (j === LAST_SAVED) return; LAST_SAVED = j; localStorage.setItem(KEY, j); } catch (e) { } };
  /* 整页模式：#/p/页面，在玩家自己的浏览器标签页里只显示这一个网页 */
  const PAGE = () => /^#\/p\//.test(location.hash);
  const REVIEW = () => /^#\/end\/E[123]$/.test(location.hash) && /^(127\.0\.0\.1|localhost|192\.168\.\d+\.\d+)$/.test(location.hostname);   /* V2.33：审阅结局只在本机和局域网能用；线上（github.io）输 #/end/E1 不会直接看到结局 */
  const PT = () => document.documentElement.classList.contains('pt');   /* V2.22：竖版标记（只由下面的 ptApply 挂上、拿掉） */
  const OLREAD = {};   /* V2.22：竖版的 Outlook 正在读哪封（只在这个标签页里记，不进存档） */   /* 审阅结局：#/end/E1 等，直接看结局正文，不动存档 */
  const pageId = () => decodeURIComponent(location.hash.replace(/^#\/p\//, '').split(/[/?]/)[0]);
  let OPENED_AT = 0;   /* V2.21z2：这个标签页刚新开了一个标签页（马上要退到后台），1.2 秒内的通知留给新标签页弹 */
  function openReal(id) { S.seen[id] = 1; save(); OPENED_AT = Date.now(); const w = window.open(location.href.split('#')[0] + '#/p/' + encodeURIComponent(id), '_blank'); if (!w) { OPENED_AT = 0; toast('浏览器拦截了新标签页，请允许本页弹出窗口。'); } }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const half = s => String(s == null ? '' : s).replace(/[\uff01-\uff5e]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, ' ');
  const nz = s => half(s).trim().toLowerCase().replace(/[\s·•・]/g, '');

  /* ---------- 跳转关系 ---------- */
  const OUT = {}, IN = {};
  for (const e of D.E) { (OUT[e[0]] = OUT[e[0]] || []).push(e); IN[e[1]] = e; }
  const ek = e => e[0] + '>' + e[1];
  const title = id => (D.text[id] && D.text[id].title) || (N[id] ? N[id].name : id);
  const short = id => title(id).replace(/（[^）]*）$/, '');

  /* ---------- 剧情触发 ---------- */
  const TRIG = {
    W9: () => !!S.seen.M1,   /* V3.99f：登进夏语冰的 Outlook 就开（以前还要看过长河钓者——按攻略直接输答案、跳过它的人永远没有报警入口） */
    R2: () => !!(S.seen.M1 && (S.seen.MY || S.solved['BRL>BRX'])),   /* 结局二：网上报警开通以后，看过余绍辉的 Outlook，或解开《交换杀人》（答案冯长波只在他的邮箱里）（V3.99f） */
    R3: () => !!(S.seen.M1 && S.m1dSent),   /* 结局三：把夏语冰那封没发出去的信发出去（V3.46）；发信前必须先解开《流星》，它要的几点几分只在园丁信箱（V3.99f：不再要求看过余绍辉邮箱、警务通、园丁信箱） */
    WMM: () => { const h = S.ds && S.ds.hist ? [].concat(S.ds.hist.ds || [], S.ds.hist.opus || []) : []; return h.some(x => String(x.q || '').replace(/\s/g, '').includes('赵德贵')) || !!S.seen.ZDN; }   /* 搜过赵德贵以后，许禾问了妈妈 */
  };
  function canOpen(id) {
    if (!N[id]) return false;
    if (id === 'D1') return true;
    if (id === 'WBS') return true;   /* 微博搜索：每个微博页头都能进（进过微博后 Edge 常用网站里也有），是浏览操作 */
    const e = IN[id]; if (!e) return true;
    const [f, , how] = e;
    if (how === '点') return f === 'D1' || !!S.seen[f];
    if (how === '搜') return !!S.seen[id];
    if (how === '输') return !!S.solved[ek(e)];
    if (how === '触发') return (TRIG[id] ? TRIG[id]() : true) && (!!S.seen[f] || f === 'W0');
    if (how === '下载') return !!S.vpnInstalled;
    if (how === '提交') return !!S.ends[id];
    return true;
  }
  const EXIT_TOASTS = { W9: 1, R2: 1, R3: 1 };  /* 报警出口：提示停在屏幕上，点了打开微信里的"澜城公安" */
  let TRIG_DIRTY = false;   /* V3.94：这一轮有没有新消息（有就重画，红点马上出来） */
  function toastOnce(k) { const t = C.toasts[k]; if (!t || !t[1] || S.toasts[k]) return; S.toasts[k] = 1; TRIG_DIRTY = true; if (k === 'R2' || k === 'R3') { wxNew('W9'); S.w9At = nowTime(); }   /* 记下服务通知发出的时间，列表上不跟着时钟走 */ if (k === 'WM') wxNew('WMM'); (S.toastAt = S.toastAt || {})[k] = Date.now();   /* 记下发出的时间（V3.70）：新打开的网页标签页据此补弹 */ save(); if (canShowNow()) { SHOWN.add(k); toastFor(k); } }   /* V2.21z：只在正看着的标签页弹（玩家在网页标签里时，许禾桌面不弹，由那个网页标签弹） */
  /* 弹一条剧情通知（V3.69 抽出来：桌面标签页发出时弹，网页标签页同步到新通知时也弹） */
  function toastFor(k) { const t = C.toasts[k]; if (!t || !t[1] || (S.toastDone || {})[k]) return;
    S.toastShown = S.toastShown || {}; if (!S.toastShown[k]) { S.toastShown[k] = 1; save(); }   /* V2.21z2：记下已经有标签页弹过，新开的、切回来的标签页就不再补 */
    const goId = EXIT_TOASTS[k] ? 'W9' : k === 'WM' ? 'WMM' : k === 'W2N' ? 'W2' : k === 'MF' ? (canOpen('M1') ? 'M1' : '') : '';
    if (k === 'MF') toast(t[1], t[0], goId, { k, stay: true, link: '点击打开草稿箱 ›' });   /* 点了真能打开（浏览器新标签页里的草稿箱）；还没登过他的邮箱就只告诉这件事，不能点 */
    else if (PAGE() && goId) toast(t[1], t[0], '', { k, stay: true, foot: '请回到“许禾的电脑”标签页，在微信里查看。' });   /* V2.21z：网页标签切不回许禾的电脑，不给能点的样子，只说清楚要自己切回去 */
    else toast(t[1], t[0], goId, { k, stay: true }); }
  /* V2.21z：每条剧情通知只弹一次、只在正看着的标签页弹；关掉过的不再弹；新开的、刷新的标签页不再"补弹"（V3.70 的 10 秒补弹去掉了） */
  const SHOWN = new Set();
  const canShowNow = () => document.visibilityState === 'visible' && Date.now() - OPENED_AT > 1200;
  const pendingToasts = () => Object.keys(S.toasts || {}).filter(k => !(S.toastShown || {})[k] && !(S.toastDone || {})[k] && Date.now() - ((S.toastAt || {})[k] || 0) < 8000);   /* V2.21z2：8 秒内发出、还没有任何标签页弹过的 */
  function showToasts(keys) { if (!canShowNow()) return; (keys || []).filter(k => !SHOWN.has(k) && !(S.toastDone || {})[k]).forEach(k => { SHOWN.add(k); toastFor(k); }); }
  function checkTriggers() {
    if (PAGE()) return;  /* 另开的网页标签不弹提示，留给桌面那个标签页 */
    if (TRIG.W9()) toastOnce('W9');
    
    if (TRIG.R2()) toastOnce('R2');
    if (MAILFIX()) { if (!S.toasts.MF) wxNew('W3'); toastOnce('MF'); }   /* 微软修好：Outlook 通知＋项目群红点 */
    if (TRIG.R3()) toastOnce('R3');
    if (S.seen.ZW && !S.toasts.W2N) { wxNew('W2'); toastOnce('W2N'); }   /* 看过长河钓者：室友群 21:41 来新消息（通知＋红点） */
    if (TRIG.WMM()) { toastOnce('WM'); if (!S.wm) { S.wm = 1; save(); } wmPump(); }   /* 妈妈先来第一条，后面一条一条到 */
    if (TRIG_DIRTY) { TRIG_DIRTY = false; render(); }   /* V3.94：新消息到了马上重画，微信列表、桌面和任务栏的红点立刻出来 */
  }

  /* ---------- 提示 ---------- */
  /* V2.21z：一条通知就一条——网页标签里指向许禾电脑的通知不能点（灰字说明要自己切回去）；能点的（真能打开的）才有蓝字；剧情通知（带 k）不重复、关一处全关、点 × 前不自己消失 */
  function toast(msg, from, goId, o) {
    o = o || {};
    let box = $('#v2-toasts'); if (!box) { box = document.createElement('div'); box.id = 'v2-toasts'; document.body.appendChild(box); }
    if (o.k && box.querySelector('.v2-toast[data-k="' + o.k + '"]')) return;
    const live = !!goId;
    const t = document.createElement('div'); t.className = 'v2-toast' + (live ? ' sticky' : '') + (o.stay && !live ? ' still' : ''); if (o.k) t.setAttribute('data-k', o.k);
    t.innerHTML = (from ? '<b>' + esc(from) + '</b>' : '') + '<span>' + esc(msg).replace(/\n/g, '<br>') + '</span>' + (live ? '<em>' + esc(goId === 'RELOAD' ? '点这里刷新' : (o.link || '点击查看')) + '</em>' : '') + (o.foot ? '<i class="v2-foot">' + esc(o.foot) + '</i>' : '') + '<button type="button" class="v2-tx" title="关闭" aria-label="关闭">×</button>';
    const done = () => { if (o.k) { S.toastDone = S.toastDone || {}; if (!S.toastDone[o.k]) { S.toastDone[o.k] = 1; save(); } } };   /* 关过、点过：记在存档里，别的标签页的同一条一起收起，以后也不再弹 */
    t.querySelector('.v2-tx').addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); done(); t.classList.add('out'); setTimeout(() => t.remove(), 250); });   /* V3.93：每条通知都能点 × 关掉（不触发"点击查看"） */
    if (goId === 'RELOAD') { t.addEventListener('click', () => location.reload()); box.appendChild(t); return; }
    if (live) { t.addEventListener('click', () => { t.remove(); done();
        if (goId === 'M1') { S.mailFolder = Object.assign({}, S.mailFolder, { M1: S.m1dSent ? '收件箱' : '草稿' }); save(); }   /* "发送功能已恢复"：信退回到了草稿箱，打开就停在草稿；信已经发出去就停在收件箱 */
        if (!PAGE() && N[goId] && appOf(goId) === 'br') openReal(goId); else go(goId); }); box.appendChild(t); return; }   /* Q-055：桌面点指向网页的通知，在浏览器里新开标签页；网页标签里 go() 本来就新开 */
    box.appendChild(t); if (o.stay) return;   /* 剧情通知：点 × 才关 */
    setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 5800);
  }

  /* 网页标签里点了微信通知（V3.69）：让桌面标签页打开那条消息；能切过去就切（多数浏览器不让），切不过去就提示玩家自己切回去 */
  const CMD_KEY = 'ydv2-cmd';
  function deskGo(id) { try { localStorage.setItem(CMD_KEY, JSON.stringify({ go: id, t: Date.now() })); } catch (e) {} try { if (window.opener && !window.opener.closed) window.opener.focus(); } catch (e) {} { const a = appOf(id); toast(a === 'wx' ? '请回到“许禾的电脑”标签页，在微信里查看。' : a === 'vpn' ? '请回到“许禾的电脑”标签页，打开灯塔加速器。' : '请回到“许禾的电脑”标签页继续。', a === 'wx' ? '微信' : a === 'vpn' ? '灯塔加速器' : ''); } }   /* V3.99m：不只是微信 */
  window.addEventListener('storage', e => { if (e.key !== CMD_KEY || !e.newValue || PAGE()) return; try { const c = JSON.parse(e.newValue); if (c && c.go && N[c.go] && Date.now() - (c.t || 0) < 15000) { if (appOf(c.go) === 'wx' && !S.seen.W0) go('W0');   /* 微信还没打开过：先打开微信，再打开那条消息 */ go(c.go); } } catch (err) {} });

  /* ---------- 正文渲染 ---------- */
  function children(id) {
    return (OUT[id] || []).filter(e => e[2] === '点' || (e[2] === '触发' && TRIG[e[1]])).map(e => e[1]);
  }
  const FAVABLE = new Set(['M0']);
  const isFav = id => (S.favs || []).includes(id);
  const starSVG = on => '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.7l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="' + (on ? '#f5b301' : 'none') + '" stroke="' + (on ? '#d39200' : '#6b7684') + '" stroke-width="1.6" stroke-linejoin="round"/></svg>';   /* V3.80：收藏星星，没收藏灰色空心、收藏了金色实心 */
  const favStar = id => '<span class="fav-star' + (isFav(id) ? ' on' : '') + '" data-act="fav:' + id + '" role="button" title="' + (isFav(id) ? '从收藏夹中删除' : '添加到收藏夹') + '">' + starSVG(isFav(id)) + '</span>';
  const listIcon = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';   /* 收藏夹按钮：三道横线，不用星星 */
  function richText(id, raw, opt) {
    opt = opt || {};
    let s = String(raw || '');
    const links = [], extra = [];
    const kids = (opt.kids || children(id)).filter(k => !(opt.skip || []).includes(k));
    for (const k of kids) {
      const vis = canOpenAfterVisit(k);
      if (!vis) continue;
      const anchors = (C.anchors[k] || []).concat(opt.anchorsFor ? (opt.anchorsFor[k] || []) : []);
      let done = false;
      for (const a of anchors) {
        const i = findOutsideBold(s, a);
        if (i >= 0) { links.push(k); s = s.slice(0, i) + '\u0002' + (links.length - 1) + '\u0003' + a + '\u0006' + s.slice(i + a.length); done = true; break; }
      }
      if (!done) extra.push(k);
    }
    let h = esc(s)
      .replace(/\*\*([^*]+?)\*\*/g, (m, x) => '<b class="kw" title="点击复制" data-copy="' + x + '">' + x + '</b>')
      .replace(/\^\^([^^]+?)\^\^/g, (m, x) => '<b class="hb">' + x + '</b>')   /* V3.99f：只加粗、不能点了复制（不是直接拿去输入的词，比如园丁信箱里那个时间） */
      .replace(/\u0002(\d+)\u0003([\s\S]*?)\u0006/g, (m, i, a) => '<a class="lk" data-go="' + links[+i] + '">' + a + '</a>' + (FAVABLE.has(links[+i]) ? '<span class="fav-btn' + (isFav(links[+i]) ? ' on' : '') + '" data-act="fav:' + links[+i] + '" title="' + (isFav(links[+i]) ? '从收藏夹中删除' : '添加到收藏夹') + '">' + starSVG(isFav(links[+i])) + (isFav(links[+i]) ? '已收藏' : '收藏') + '</span>' : ''));
    return { html: h, extra };
  }
  // 父页面已读过就能点（目标页本身的门槛在打开时再检查）
  const canOpenAfterVisit = k => { const e = IN[k]; if (!e) return true; if (e[2] === '触发') return TRIG[k] ? TRIG[k]() : true; if (e[4] && e[4].pages && !e[4].pages.every(p => S.seen[p])) return false;   /* "看过某页才有"的链接（室友群转来的陶雨微博）：条件没满足就不显示，页尾也不放 */ return true; };
  function findOutsideBold(s, a) {
    let from = 0;
    while (true) {
      const i = s.indexOf(a, from); if (i < 0) return -1;
      const before = s.slice(0, i); const n = (before.match(/\*\*/g) || []).length;
      if (n % 2 === 0) return i; from = i + a.length;
    }
  }
  function paras(h) {
    return h.split(/\n{2,}/).map(b => '<p>' + b.replace(/\n/g, '<br>') + '</p>').join('');
  }
  function linksFoot(list) {
    list = (list || []).filter(k => k !== 'WBS');
    if (!list.length) return '';
    return '<div class="v2-links"><span>页面上的链接：</span>' + list.map(k => '<a class="lk" data-go="' + k + '">' + esc(C.linkLabel[k] || short(k)) + '</a>').join('') + '</div>';
  }
  const AVC = ['#7aa6c2', '#c79b6d', '#8fb98b', '#b38bc2', '#d08b8b', '#6fb3a8', '#a3a3c9'];
  const avColor0 = nm => { let h = 0; for (const ch of String(nm)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AVC[h % AVC.length]; };
  /* 头像：有图片的用图片（下面两张表），没有图片的按名字取色、取首字；表情头像只剩兜底 */
  const AVEMO = nm => { const t = String(nm); if (/禾/.test(t)) return '🌾'; if (/雨/.test(t)) return '☂️'; if (/冰|博主/.test(t)) return '🌠'; return ''; };
  const avColor = nm => ({ '🌾': '#f4e7c3', '☂️': '#dbe9f6', '🌠': '#1e2b4a' })[AVEMO(nm)] || avColor0(nm);
  const avIn = nm => AVEMO(nm) ? '<span class="av-emo">' + AVEMO(nm) + '</span>' : esc(String(nm).slice(0, 1));
  /* 头像图片（V3.43）：微信、微博分开——夏语冰微信是流星，微博"阿冰"是念念画的蜡笔灯塔；许禾是《河灯秘事》里的麦穗，高峰是《柳林雨夜旧案》里的那张 */
  const AV_WX = { '许禾': 'xuhe', '陶雨': 'taoyu', '夏语冰': 'xia', '阿冰': 'xia', '小夏': 'xia', '韩青': 'hanqing', '妈妈': 'mom', '高峰': 'gaofeng', '王姐': 'wangjie', '安琪': 'anqi', '彭彭': 'pengpeng' };
  const AV_WB = { '禾禾': 'xuhe', '小雨点点': 'taoyu', '一只夏虫': 'abing_wb', '长河钓者': 'changhe', '朵朵爸爸': 'duoduo', '罗成': 'luocheng', '嘉乐面包': 'jiale', '写字的沈老师': 'shen' };
  const avPic = (nm, wb) => { const k = (wb ? AV_WB : AV_WX)[String(nm).replace(/^@/, '').trim()]; return k ? 'img/avatars/' + k + '.jpg' : ''; };
  const avBg = (nm, wb) => { const p = avPic(nm, wb); return p ? 'background:#ddd url(' + p + ') center/cover' : 'background:' + avColor(nm); };
  const avTx = (nm, wb) => avPic(nm, wb) ? '' : avIn(nm);
  /* 微信群聊头像：成员头像拼起来（3、4 个拼成两列，5 个拼成三列，和真微信一样） */
  const GROUPS = { G1: ['陶雨', '夏语冰', '许禾'], W2: ['安琪', '彭彭', '陶雨', '许禾'], W3: ['高峰', '王姐', '小夏', '韩青', '许禾'] };
  const groupAv = ms => '<div class="wx-av grp' + (ms.length > 4 ? ' g3' : '') + '">' + ms.map(n => '<span style="' + avBg(n) + '">' + (avPic(n) ? '' : esc(String(n).slice(0, 1))) + '</span>').join('') + '</div>';
  /* 聊天记录：〔时间〕、［系统消息］、"名字：内容"；许禾自己的消息靠右 */
  function chatHTML(h, opt) {
    opt = opt || {};
    return '<div class="chatlog">' + h.split('\n').map(line => {
      const t = line.trim(); if (!t) return '';
      const tm = /^〔(.+)〕$/.exec(t);
      if (tm) return '<div class="ctime"><span>' + tm[1] + '</span></div>';
      if (/^［[^］]*］/.test(t) || /^\[[^\]]*\]/.test(t)) {
        if (/^［群公告］/.test(t) && opt.pinned) return '';
        return '<div class="csys"><span>' + t.replace(/^［系统消息］\s*/, '') + '</span></div>';   /* 真微信里只显示那句话，不带"［系统消息］" */
      }
      const m = /^([^：<>\s][^：<>]{0,11}?)：(.*)$/.exec(t);
      if (m) {
        const me = /^许禾/.test(m[1]); const nm = m[1];
        /* 转发的网页："［链接］来源｜标题"画成微信里的链接卡片，整张卡片可点 */
        const lk = /^［链接］(.*)$/.exec(m[2]);
        if (lk) m[2] = linkCard(lk[1]);
        return '<div class="cmsg' + (me ? ' me' : '') + '"><div class="cav" style="' + avBg(nm) + '">' + avTx(nm) + '</div><div class="cbody">' + (opt.group && !me ? '<div class="cname">' + nm + '</div>' : '') + '<div class="cbub' + (lk ? ' cbub-card' : '') + '">' + m[2] + '</div></div></div>';
      }
      return '<div class="csys"><span>' + t.replace(/^［系统消息］\s*/, '') + '</span></div>';   /* 真微信里只显示那句话，不带"［系统消息］" */
    }).join('') + '</div>';
  }
  /* 剧情时间：游戏开始是 11-13 21:12，晚于这个时间的消息要等对应的事件发生后才出现 */
  const MAILFIX = () => !!S.solved['BRL>BRM'];   /* 微软修好发邮件：解开日记《流星》以后（项目群 23:52）；之前收得到、发不出 */
  const TIMED = { WMM: [['11月13日 23:16', () => TRIG.WMM()]], W3: [['11月13日 23:52', () => MAILFIX()]], W2: [['11月13日 21:41', () => !!S.seen.ZW]] };   /* 室友群 21:41：看过长河钓者以后，室友为报辅导员捋陶雨的行踪、转来她最后一条微博 */
  /* 现在几点：游戏开始是 21:12；剧情触发后出现的消息（比如解开《流星》以后，23:52 项目群里说微软修好了）会把电脑右下角的时钟往后拨 */
  const nowTime = () => { let t = D.meta.time; for (const rules of Object.values(TIMED)) for (const [k, cond] of rules) { const hm = (/(\d{1,2}:\d{2})$/.exec(k) || [])[1]; if (hm && hm.padStart(5, '0') > t.padStart(5, '0') && cond()) t = hm; } return t; };
  function timedText(id) {
    const t = D.text[id]; if (!t) return '';
    const rules = TIMED[id]; if (!rules) return t.text;
    let hide = false, chat = false, n = 0;
    return t.text.split('\n').filter(l => {
      const m = /^〔(.+)〕$/.exec(l.trim());
      if (m) { const r = rules.find(([k]) => m[1].includes(k)); hide = !!(r && !r[1]()); chat = !!(r && id === 'WMM'); n = 0; return !hide; }
      if (hide) return false;
      if (chat && l.trim()) { n++; return n <= (S.wm || 0); }   /* 妈妈那段：按进度一句一句放出来（互动） */
      return true;
    }).join('\n');
  }
  /* 妈妈的对话（V3.44）：搜过赵德贵以后 23:16 妈妈先来消息；轮到许禾时，她要说的话填在输入框里，点发送（或回车）发出去；
     轮到妈妈时标题栏显示"对方正在输入…"，1.5～3 秒后一条一条到；不在这个对话里就亮红点。进度存在 S.wm（已经放出来的句数） */
  const FAST = () => !!(window.YD2GAME && window.YD2GAME.fast);   /* 页面检查用：不真等 */
  const wmLines = () => { const ls = ((D.text.WMM || {}).text || '').split('\n'); const i = ls.findIndex(l => /^〔[^〕]*23:16〕$/.test(l.trim())); return i < 0 ? [] : ls.slice(i + 1).map(x => x.trim()).filter(Boolean); };
  const wmNext = () => { const L = wmLines(), k = S.wm || 0; return k < L.length ? L[k] : null; };
  const wmMine = () => { const x = wmNext(); return !!x && /^许禾：/.test(x); };
  let wmTyping = false;
  function wmPump() {
    if (PAGE() || wmTyping || !TRIG.WMM()) return;
    const x = wmNext(); if (!x || /^许禾：/.test(x)) return;
    wmTyping = true; render();
    const len = x.replace(/^[^：]+：/, '').replace(/\*\*|\^\^/g, '').length;
    setTimeout(() => { wmTyping = false; S.wm = (S.wm || 0) + 1; wxNew('WMM'); save(); render(); wmPump(); }, FAST() ? 5 : Math.max(1500, Math.min(3000, 900 + len * 45)));
  }
  function wxInput(id) {
    const tools = '<div class="wx-tools">☺　📁　✂</div>';
    if (id === 'WMM' && TRIG.WMM() && wmNext()) {
      if (wmMine() && !wmTyping) return '<div class="wx-input on">' + tools + '<div class="wx-ta"><span class="wx-draft">' + esc(wmNext().replace(/^许禾：/, '')) + '</span><i class="wx-caret"></i></div><span class="wx-send on" data-act="wmsend" title="发送（回车）">发送(S)</span></div>';
      return '<div class="wx-input off">' + tools + '<div class="wx-ta"><span class="wx-hint">等妈妈回消息……</span></div><span class="wx-send">发送(S)</span></div>';
    }
    return '<div class="wx-input off">' + tools + '<div class="wx-ta"><span class="wx-hint">' + esc(NOREPLY[id] || '暂时不用回复') + '</span></div><span class="wx-send">发送(S)</span></div>';
  }
  /* 会话列表里的预览：最后一条消息、最后的时间 */
  function lastOf(id) {
    const t = D.text[id]; if (!t) return { msg: '', time: '' };
    const lines = timedText(id).split('\n').map(x => x.trim()).filter(Boolean);
    let msg = '', time = '';
    for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; if (!msg && !/^〔/.test(l)) msg = l; if (!time && /^〔/.test(l)) time = l; if (msg && time) break; }
    msg = msg.replace(/\*\*|\^\^/g, '').replace(/^［[^］]*］/, '');
    const tm = /(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}:\d{2})/.exec(time) || /(\d{1,2})月(\d{1,2})日\s*(\d{1,2}:\d{2})/.exec(time);
    let tt = '';
    if (tm) { const a = tm.length === 5 ? [tm[2], tm[3], tm[4]] : [tm[1], tm[2], tm[3]]; tt = (a[0] === '11' && a[1] === '13') ? a[2] : (a[0] + '/' + a[1]); }
    return { msg: msg.length > 18 ? msg.slice(0, 18) + '…' : msg, time: tt };
  }
  const WXLIST = () => (TRIG.W9() ? ['W9'] : []).concat(['G1', 'W5', 'WTY', 'W2', 'W3', 'WMM']);   /* V2.21z：澜城公安一开通就置顶（排第一个，浅灰底），回到桌面一眼能看到报警入口 */
  /* V3.94—V3.96：微信未读——没点开过的对话，或者有新消息（室友群、澜城公安、妈妈、项目群；正看着这个对话时来的也算）；红点一直在，直到再点一下这个对话，或者从它切到别的对话 */
  const NEWKEY = { W2: 'w2New', W9: 'w9New', WMM: 'wmNew', W3: 'w3New' };
  const WXALL = ['G1', 'W5', 'WTY', 'W2', 'W3', 'WMM', 'W9'];
  const wxRd = () => { if (!S.wxr) { S.wxr = {}; WXALL.forEach(k => { if (S.seen[k]) S.wxr[k] = 1; }); } return S.wxr; };   /* V3.97：玩家在微信列表里点过的对话（老存档：打开过的算点过） */
  const wxUnread = k => !wxRd()[k] || !!(NEWKEY[k] && S[NEWKEY[k]]);
  const wxAnyUnread = () => WXLIST().some(wxUnread);
  function wxRead(k) { if (!k) return; S.seen[k] = 1; wxRd()[k] = 1; if (NEWKEY[k]) S[NEWKEY[k]] = 0; }
  function wxNew(k) { if (NEWKEY[k]) S[NEWKEY[k]] = 1; }
  let WX_CLICK = null;   /* V3.97：玩家刚在微信列表里点的是哪个对话（只有这样点开的才算读过） */   /* V3.96：新消息一律加红点——正看着这个对话时来的也加（和正式微信一样） */
  /* 微信里的聊天都只能看、不能回：输入框置灰，写一句为什么不用回 */
  const NOREPLY = { W5: '他不会再回复了', G1: '小雨还没有回复', WTY: '小雨还没有回复' };
  function wechatShell(id) {
    const items = WXLIST().map(k => {
      const L = k === 'W9' ? (TRIG.R2() ? { msg: '服务通知：可继续提交新的案件线索', time: S.w9At || nowTime() } : { msg: '服务通知：网上报警已开通', time: '21:05' }) : lastOf(k);
      const nm = k === 'W9' ? '澜城公安' : short(k).replace(/^(群聊|私聊)：/, '');
      const on = k === id || (/^(RT|R0)$/.test(id) && k === 'W9');
      return '<div class="wx-item' + (on ? ' on' : '') + (k === 'W9' ? ' pin' : '') + '" data-go="' + k + '">' + (GROUPS[k] ? groupAv(GROUPS[k]) : '<div class="wx-av' + (k === 'W9' ? ' gov' : '') + '" style="' + (k === 'W9' ? 'background:#1d4e89' : avBg(nm)) + '">' + (k === 'W9' ? '警' : avTx(nm)) + '</div>') + '<div class="wx-it"><div class="wx-r1"><b>' + esc(nm) + '</b><i>' + esc(L.time) + '</i></div><div class="wx-r2">' + esc(L.msg) + '</div></div>' + (wxUnread(k) ? '<span class="dot"></span>' : '') + '</div>';
    }).join('');
    let main; const wxBack = PT() ? '<span class="wx-back" data-go="W0" title="返回">‹</span>' : '';   /* V2.22：竖版聊天顶上的返回 */
    if (id === 'W0') main = '<div class="wx-empty"><div class="wx-logo">💬</div><p>微信</p></div>';
    else if (id === 'W9') main = '<div class="wx-head">' + wxBack + '<b>澜城公安</b><span class="muted">小程序</span></div><div class="wx-body mini-in">' + SPECIAL.W9() + '</div>';
    else if (/^(RT|R0)$/.test(id)) { const backTo = id === 'R0' ? 'RT' : 'W9'; main = '<div class="wx-head"><span class="mini-back" data-go="' + backTo + '">‹</span><b>澜城公安 · 网上报警</b><span class="muted">小程序</span></div><div class="wx-body mini-in">' + (id === 'RT' ? SPECIAL.RT() : reportHTML()) + '</div>'; }
    else {
      const t = D.text[id]; const r = richText(id, t ? timedText(id) : '');
      const nm = short(id).replace(/^(群聊|私聊)：/, '');
      main = '<div class="wx-head">' + wxBack + '<b>' + (id === 'WMM' && wmTyping ? '对方正在输入…' : esc(nm)) + '</b>' + '<span class="wx-more off">···</span>' + '</div>' +
        '<div class="wx-body">' + chatHTML(r.html, { group: !/^(W5|WTY|WMM)$/.test(id) }) + linksFoot(r.extra) + '</div>' + '<div class="wx-placeholder-end"></div>' + wxInput(id);
    }
    const MOM = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3.2v6.4M20.4 9.3l-6.1 2M17.2 19.2l-3.8-5.2M6.8 19.2l3.8-5.2M3.6 9.3l6.1 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
    return '<div class="wx' + (PT() ? (id === 'W0' ? ' pt-list' : ' pt-chat') : '') + '"><div class="wx-bar"><div class="wx-me" style="' + avBg('许禾') + '"></div><div class="wx-bi' + ' on' + '" data-go="W0" title="聊天">💬</div><div class="wx-bi">👤</div><div class="wx-bi">⭐</div><div class="wx-bi">🗂</div></div><div class="wx-listpane"><div class="wx-search">🔍 搜索</div>' + items + '</div><div class="wx-main">' + main + '</div></div>';
  }
  function blocksHTML(h, cls) {
    const blocks = h.split(/\n{2,}/);
    return blocks.map((b, i) => '<div class="' + cls + (i === 0 ? ' first' : '') + '">' + b.replace(/\n/g, '<br>') + '</div>').join('');
  }

  /* ---------- 主题与网址 ---------- */
  function themeOf(id) {
    const n = N[id]; const nm = n.name; const a = n.app;
    if (a === '搜索') return (id === 'WBS' || (IN[id] && IN[id][0] === 'WBS')) ? 'weibo' : 'search';
    if (a === '微信') return id === 'W9' ? 'mini' : 'wechat';
    if (a === '卷宗') return 'qc';
    if (a === '诊所') return 'clinic';
    if (a === '加密邮箱') return 'mail';
    if (a === '博客') return /后台|日记|？？？/.test(nm) ? 'blogadmin' : 'blog';
    if (a === '报警') return 'report';
    if (a === '警务通') return 'jwt';
    if (a === '学校邮箱') return 'edu';
    if (a === '结局') return 'ending';
    if (/^知乎/.test(nm)) return 'zhihu';
    if (/^微博|^微博话题/.test(nm)) return 'weibo';
    if (/^宁川新闻网/.test(nm)) return 'ncnews';
    if (/晚报|日报/.test(nm)) return 'news';
    if (/同学录/.test(nm)) return 'txl';
    if (/钓友会/.test(nm)) return 'forum';
    if (/公安/.test(nm)) return 'gov';
    if (/裁判文书/.test(nm)) return 'court';
    if (/燃气/.test(nm)) return 'corp';
    if (/知文的小屋/.test(nm)) return 'archive';
    if (/灯塔/.test(nm)) return 'vpn';
    return 'plain';
  }
  const URLS = {
    news: id => 'news.lancheng-daily.lc/' + id.toLowerCase(), weibo: id => 'veibo.lc/' + id.toLowerCase(), txl: () => 'tongxue.lc/bld2005', forum: id => (id === 'TXL' ? 'tongxue.lc/bld2005' : 'bbs.lancheng-daily.lc/diaoyu/thread-' + id.toLowerCase()),
    gov: id => 'www.lcga.gov.lc/' + (id === 'GA0' ? '' : id.toLowerCase()), court: () => 'caipan.court.lc/case/2025-0316', corp: () => 'www.lcgas.lc/notice/2023', archive: () => 'pastweb.lc/2005/blog.lc/zhiwen',
    vpn: () => 'www.dengta.lc', zhihu: () => 'www.zhihoo.lc/question/20260625', clinic: id => 'www.zhiwenxinli.lc/' + id.toLowerCase(), mail: () => 'www.outmail.lc/mail/0/', blog: id => 'www.yubing.blog.lc/' + (id === 'B0' ? '' : id.toLowerCase()),
    blogadmin: () => 'www.yubing.blog.lc/admin', qc: () => 'qc.wenyuan-digital.lc/wyqc/', jwt: () => 'jwt.lcga.gov.lc/', edu: () => 'mail.lcu.edu.lc/', ncnews: id => 'pastweb.lc/' + NC_ARC + '/' + ((NC[id] || {}).url || id.toLowerCase()), plain: id => id.toLowerCase()
  };
  const BROWSER = new Set(['news', 'ncnews', 'weibo', 'zhihu', 'txl', 'forum', 'gov', 'court', 'corp', 'archive', 'vpn', 'clinic', 'mail', 'blog', 'blogadmin', 'qc', 'jwt', 'edu', 'plain']);

  /* ---------- 页面 ---------- */
  /* 每个页面属于哪个程序：微信（含澜城公安小程序和网上报警）、DeepSeek Harness、灯塔加速器；其余都是网页，在 Edge 里打开 */
  const WXP = ['W0', 'G1', 'W5', 'WTY', 'W2', 'W3', 'WMM', 'W9', 'RT', 'R0'];
  const appOf = id => WXP.includes(id) ? 'wx' : id === 'H0' ? 'ds' : id === 'V0' ? 'vpn' : 'br';
  /* 页面里的［图片：……］［图片］……【照片】……：画成配图，描述留在图下 */
  const PH_RX = /［图片：(.*?)］|［图片］(.*?)(?=<\/p>|<br>|\n|<\/div>|$)|【照片】(.*?)(?=<\/p>|<br>|\n|<\/div>|$)/g;
  function photos(h) { return h.replace(PH_RX, (m, a, b, c) => { const d = (a != null ? a : b != null ? b : c || '').trim(); if (/^加载失败/.test(strip(d))) return '<span class="ph-fail">🖼 图片加载失败</span>'; const src = window.YD2PH && window.YD2PH.photoSrc ? window.YD2PH.photoSrc(strip(d)) : ''; if (src) return '<span class="ph-img"><img src="' + src + '" alt="' + esc(strip(d)) + '" loading="lazy" data-zoom="' + src + '"></span>'; const svg = window.YD2PH ? window.YD2PH.photoSVG(strip(d)) : ''; return '<figure class="ph">' + svg + '<figcaption>' + d + '</figcaption></figure>'; }); }
  function pageHTML(id) { let h = photos(pageHTML0(id)); const rt = C.redTail && C.redTail[id]; if (rt && h.includes(rt)) h = h.split(rt).join('<span class="red-tail">' + rt + '</span>'); return h; }
  function pageHTML0(id) {
    const n = N[id]; const th = themeOf(id);
    if (WXP.includes(id)) return wechatShell(id);
    if (id === 'H0') return harnessHTML();
    if (id === 'V0') return SPECIAL.V0();
    if (SPLITPAGES[id]) return SPLITPAGES[id](id);
    if (GOV_IDS.has(id)) return govPage(id);
    if (th === 'ncnews') return ncPage(id);
    if (themeOf(id) === 'clinic') return clinicPage(id);
    let body = '';
    const special = SPECIAL[id] || null;
    if (special) body = special(id);
    else if (n.kind === 'form') body = formHTML(id);
    else if (n.kind === 'result') body = resultHTML(id);
    else body = contentHTML(id);
    return '<div class="site site-' + th + (id === 'F1' ? ' site-bbs' : '') + '">' + siteHead(id, th) + '<div class="pg pg-' + th + '" data-id="' + id + '">' + body + '</div>' + siteFoot(id, th) + '</div>';
  }
  /* ---------- 版式：把正文里的约定（导航行、【栏目】、· 列表、问答、键：值）排成网页的样子 ---------- */
  const DOCLIKE = new Set(['qc', 'jwt', 'court', 'corp', 'edu', 'mail', 'report', 'blogadmin', 'plain', 'clinicsys']);
  const strip = h => String(h).replace(/<[^>]+>/g, '');
  function fmt(h, th) {
    const out = []; let list = null;
    const flush = () => { if (list) { out.push('<ul class="fl">' + list.join('') + '</ul>'); list = null; } };
    const doc = DOCLIKE.has(th);
    for (const raw of h.split('\n')) {
      const l = raw.trim(); const txt = strip(l);
      if (!l) { flush(); out.push('<div class="gap"></div>'); continue; }
      if (/^[·•]/.test(txt)) { (list = list || []).push('<li>' + l.replace(/^[·•]\s*/, '') + '</li>'); continue; }
      flush();
      const bars = (txt.match(/｜/g) || []).length;
      if (bars >= 2 && txt.length <= 110) {
        const items = l.split('｜').map(x => x.trim()).filter(Boolean);
        const avg = txt.length / items.length;
        out.push(avg <= 7 ? '<nav class="snav">' + items.map(x => '<span>' + x + '</span>').join('') + '</nav>' : '<div class="smeta">' + items.map(x => '<span>' + x + '</span>').join('') + '</div>');
        continue;
      }
      let m = /^【([^】›]{1,16})】(.*)$/.exec(l);
      if (m) { out.push('<h3 class="sec">' + m[1] + '</h3>' + (m[2].trim() ? '<p class="sec-sub">' + m[2].trim() + '</p>' : '')); continue; }
      if (/^[—\-─]{4,}$/.test(txt)) { out.push('<hr>'); continue; }
      if (/^问：/.test(txt)) { out.push('<p class="qa q">' + l + '</p>'); continue; }
      if (/^答：/.test(txt)) { out.push('<p class="qa a">' + l + '</p>'); continue; }
      if (/^[（(][^）)]*[）)]$/.test(txt)) { out.push('<p class="note">' + l + '</p>'); continue; }
      m = /^([^：<>\s]{1,10})：(.+)$/.exec(l);
      if (doc && m) { out.push('<div class="kv"><span class="k">' + m[1] + '</span><span class="v">' + m[2] + '</span></div>'); continue; }
      if (doc && th !== 'mail' && txt.length <= 24 && !/^[（(]/.test(txt) && !/[。！？；，,.!?：、…]$/.test(txt) && !/\d{1,2}:\d{2}/.test(txt)) { out.push('<h4 class="sub">' + l + '</h4>'); continue; }
      out.push('<p>' + l + '</p>');
    }
    flush();
    return out.join('').replace(/(<div class="gap"><\/div>)+/g, '<div class="gap"></div>');
  }
  const isStat = t => /^(转发|评论|赞|阅读|♡)\s*[\d一-龥]/.test(t) && /\d/.test(t) && t.length < 40;
  /* 微博头像：有图片的用图片（AV_WB），警方蓝底"警"，匿名用户灰色，其余按名字取色、取首字 */
  const WB_AV = { '长河钓者': ['#2f5d62', '🎣', 1], '城北分局': ['#1d4e89', '警'], '匿名用户': ['#b9b9b9', '匿'], '嘉乐面包': ['#e2b46a', '🥐', 1] };
  const wbAv = (nm, cls) => { const n = String(nm).replace(/^@/, '').trim(); const pic = avPic(n, true); if (pic) return '<span class="' + (cls || 'wb-av') + ' pic" style="background:#ddd url(' + pic + ') center/cover"></span>'; const s = WB_AV[n]; const inner = s ? (s[2] ? '<span class="av-emo">' + s[1] + '</span>' : esc(s[1])) : avIn(n); return '<span class="' + (cls || 'wb-av') + '" style="background:' + (s ? s[0] : avColor(n)) + '">' + inner + '</span>'; };
  const WB_COVER = { '长河钓者': 'linear-gradient(120deg,#203a43,#2c5364 55%,#7f9fb0)', '一只夏虫': 'linear-gradient(120deg,#0f1a33,#1e2b4a 55%,#4a5f8f)', '小雨点点': 'linear-gradient(120deg,#dbe9f6,#c7dcf2 45%,#f3d6e0)' };
  const WB_COVERS = ['linear-gradient(120deg,#f6d1b7,#f3b9a4 40%,#c9d6ee)', 'linear-gradient(120deg,#d8efd3,#a8d5c2 50%,#cfe3f5)', 'linear-gradient(120deg,#f2e6c9,#e7c99a 50%,#d7b98e)', 'linear-gradient(120deg,#e3dcf3,#c9bfe8 50%,#f1d9e6)'];
  /* 互动栏：转发、评论、赞（数字取自原文"赞 189　评论 36"） */
  const wbBar = stats => { if (!stats.length) return ''; const st = strip(stats.join(' ')); const g = k => (new RegExp(k + '\\s*([\\d.]+\\s*万?)').exec(st) || [])[1]; if (!g('赞') && !g('评论') && !g('转发')) return '<div class="wb-stat">' + stats.join('　') + '</div>'; return '<div class="wb-bar"><span>' + WB_IC.rt + (g('转发') || '转发') + '</span><span>' + WB_IC.cm + (g('评论') || '评论') + '</span><span>' + WB_IC.up + (g('赞') || '赞') + '</span></div>'; };
  /* 评论人的名字：链接（如"阿冰"点进他的微博）收在名字里，去掉结尾的冒号和"（18:51）"这样的时间 */
  const wbName = (name, rest) => { let n = name, r = rest; if (/^<\/a>/.test(r)) { n += '</a>'; r = r.slice(4); } n = n.replace(/\s*[：:]\s*(<\/a>)?$/, '$1').replace(/（[^）]*）/, '').trim(); return [n, r]; };
  const wbCover = n => WB_COVER[n] || WB_COVERS[(avColor0(n).charCodeAt(2) || 0) % WB_COVERS.length];
  /* 个人主页的性别、每条微博的来源（"来自 iPhone客户端"），和真微博一样 */
  const WB_SEX = { '小雨点点': '女', '一只夏虫': '男', '长河钓者': '男', '朵朵爸爸': '男', '罗成': '男', '嘉乐面包': '女', '写字的沈老师': '女' };
  const WB_SRC = { '小雨点点': 'iPhone客户端', '一只夏虫': 'Android', '长河钓者': 'HUAWEI Mate 60', '朵朵爸爸': 'vivo X100', '罗成': 'iPhone客户端', '嘉乐面包': '微博 HTML5 版', '写字的沈老师': 'iPad客户端', '城北分局': '微博网页版' };
  const wbSrc = n => WB_SRC[n] || (avColor0(n).charCodeAt(1) % 2 ? 'iPhone客户端' : 'Android');
  /* 有自己主页的账号：名字和 @ 都能点进去（自己主页上的不链） */
  const wbAcc = () => C.wbAccounts || {};
  const wbUser = (who, pid, html) => { const A = wbAcc(); if (/<a\b/.test(html) || !A[who] || A[who] === pid) return html; return html.replace(who, '<a class="lk wb-ulk" data-go="' + A[who] + '">' + who + '</a>'); };
  function linkAts(h, pid) { const A = wbAcc(); const names = Object.keys(A).filter(n => A[n] !== pid); if (!names.length) return h; const rx = new RegExp('@(' + names.join('|') + ')', 'g'); return h.split(/(<a\b[^>]*>[\s\S]*?<\/a>)/).map((seg, i) => i % 2 ? seg : seg.replace(rx, (m, n) => '<a class="lk wb-at" data-go="' + A[n] + '">@' + n + '</a>')).join(''); }
  const WB_IC = { rt: '<svg viewBox="0 0 24 24"><path d="M4 9h12l-3-3M20 15H8l3 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>', cm: '<svg viewBox="0 0 24 24"><path d="M5 5h14v10H10l-4 4v-4H5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>', up: '<svg viewBox="0 0 24 24"><path d="M8 10v9H5v-9zM8 10l4-6c1.3 0 2 .8 2 2v3h5c1 0 1.6.9 1.4 1.8l-1.6 6.6c-.2.9-.9 1.6-1.9 1.6H8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>' };
  /* 微博网页版的三栏：左边导航，中间主页，右边热搜（热搜都是和剧情无关的日常） */
  const WB_HOT = [['初雪', '热'], ['全国大范围降温', ''], ['双十一的快递到哪了', ''], ['周五晚上吃什么', '新'], ['考研倒计时', ''], ['澜城地铁 5 号线试运营', '新'], ['猫咪的迷惑行为', ''], ['年度歌单', '']];
  function wbLayout(feed) {
    const nav = ['首页', '热门推荐', '热门', '视频', '关注', '特别关注'].map((x, i) => '<span' + (i === 0 ? ' class="on"' : '') + '>' + x + '</span>').join('');
    const hot = WB_HOT.map(([x, b], i) => '<li><i class="r' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</i><span>' + x + '</span>' + (b ? '<em class="' + (b === '热' ? 'hot' : 'new') + '">' + b + '</em>' : '') + '</li>').join('');
    return '<div class="wb-layout"><nav class="wb-lnav">' + nav + '</nav><div class="wb-center">' + feed + '</div><aside class="wb-side"><div class="wb-box"><div class="wb-bh">微博热搜<span>点击刷新</span></div><ol class="wb-hot">' + hot + '</ol></div><div class="wb-box wb-foot">微博客服　·　意见反馈　·　舞弊举报<br>© 2026 微博</div></aside></div>';
  }
  function weiboHTML(h, pid) {
    const blocks = h.split(/\n{2,}/);
    let owner = '';
    return blocks.map((b, i) => {
      const ls = b.split('\n').map(x => x.trim()).filter(Boolean); if (!ls.length) return '';
      if (i === 0) {
        const first = strip(ls[0]);
        if (/^#[^#]+#/.test(first)) {   /* 话题页：话题名、阅读和讨论数 */
          const mm = /^(#[^#]+#)\s*(.*)$/.exec(first);
          return '<div class="wb-topic"><div class="wb-tic">#</div><div class="wb-tm"><div class="wb-tt">' + esc(mm[1]) + '</div>' + (mm[2] ? '<div class="wb-ts">' + esc(mm[2].split(/　+/).map(x => x.trim()).filter(Boolean).join('　·　')) + '</div>' : '') + ls.slice(1).map(l => '<div class="wb-ts">' + l + '</div>').join('') + '</div></div>';
        }
        owner = first.replace(/^[@#]/, '').trim();
        const rest0 = ls.slice(1); const vl = rest0.find(l => /^微博认证/.test(strip(l))); const sl = rest0.find(l => /^关注\s*[\d.]/.test(strip(l))); const sex = WB_SEX[owner];
        return '<div class="wb-prof"><div class="wb-cover" style="background:' + wbCover(owner) + '"></div><div class="wb-ptop">' + wbAv(owner, 'wb-pav') + '</div>' +
          '<div class="wb-pn">' + ls[0] + (vl ? '<span class="wb-v" title="微博认证">V</span>' : '') + (sex ? '<span class="wb-sex ' + (sex === '女' ? 'f' : 'm') + '">' + (sex === '女' ? '♀' : '♂') + '</span>' : '') + '</div>' +
          (sl ? '<div class="wb-pstat">' + strip(sl).replace(/(关注|粉丝|微博)\s*([\d.]+万?)/g, '<span><b>$2</b>$1</span>') + '</div>' : '') +
          rest0.filter(l => l !== vl && l !== sl).map(l => '<div class="wb-pl">' + linkAts(l, pid) + '</div>').join('') + (vl ? '<div class="wb-pl wb-vl"><span class="wb-v">V</span>' + strip(vl).replace(/^微博认证[：:]\s*/, '微博认证：') + '</div>' : '') + (rest0.some(l => /IP\s*属地/.test(strip(l))) ? '' : '<div class="wb-pl wb-ip">IP属地：澜城</div>') +
          '<div class="wb-tabs"><span>精选</span><span class="on">微博</span><span>视频</span><span>相册</span></div></div>';
      }
      const head = ls[0]; const body = [], stats = [], cms = [];
      /* 每条微博的头：头像、名字、时间。个人主页上的发帖人是主页本人；话题页的每条写成"@名字　时间" */
      const ht = strip(head).trim(); const am = /^@(\S+?)[　\s]+(.+)$/.exec(ht);
      const author = am ? am[1] : owner, when = am ? esc(am[2]) : head;
      const hd = author ? '<div class="wb-hd">' + wbAv(author) + '<div class="wb-hm"><div class="wb-an">' + wbUser(author, pid, esc(author)) + '</div><div class="wb-time">' + when + '<span class="wb-src">来自 ' + esc(wbSrc(author)) + '</span></div></div><span class="wb-more">⋯</span></div>' : '<div class="wb-time">' + head + '</div>';
      const CMRX = /^@?[^：:。，！？（]{1,18}?(?:（[^）]{1,24}）)?(?:\s*回复(?:\s*@?[^：:\s]{1,16})?)?\s*[：:]/;
      let cmN = 0;
      for (const l of ls.slice(1)) {
        const t = strip(l);
        if (isStat(t)) { stats.push(l); const cn = /评论\s*([\d.]+)(万?)/.exec(t); if (cn) cmN = cn[2] ? Math.round(parseFloat(cn[1]) * 10000) : parseInt(cn[1], 10); }
        else if ((stats.length || body.length) && (/^@/.test(t) || (stats.length && CMRX.test(t)))) cms.push(l);
        else body.push(l);
      }
      return '<div class="wb-card">' + hd + '<div class="wb-text">' + body.map(l => { const t = strip(l); if (/^【网页链接】/.test(t)) { const g = (/data-go="([^"]+)"/.exec(l) || [])[1]; const lc = g && (C.linkCards || {})[g]; if (lc) return '<div class="wb-linkcard rich" data-go="' + g + '">' + (lc.img ? '<span class="wb-lth" style="background-image:url(img/' + esc(lc.img) + ')"></span>' : '') + '<span class="wb-lb"><b class="wb-lt">' + esc(t.replace(/^【网页链接】/, '')) + '</b>' + (lc.desc ? '<small class="wb-ld">' + esc(lc.desc) + '</small>' : '') + '<small class="wb-lu">🔗 网页链接 · ' + esc(lc.url || '') + '</small></span></div>';   /* V3.99n：配置 linkCards 里有的，画成带缩略图和简介的网页卡片 */ return '<div class="wb-linkcard"' + (g ? ' data-go="' + g + '"' : '') + '><span class="wb-li">🔗</span><span><small>网页链接</small><b>' + esc(t.replace(/^【网页链接】/, '')) + '</b></span></div>'; } return '<p>' + linkAts(l, pid) + '</p>'; }).join('') + '</div>' + wbBar(stats) + (cms.length ? '<div class="wb-cms"><div class="wb-cmh">评论' + (cmN ? ' ' + cmN : '') + '<span>按热度</span></div>' + cms.map(l => { const t = strip(l); const reply = /回复/.test(t.split(/[：:]/)[0]); const m = /^(@?[^：:（]*?(?:（[^）]*）)?(?:\s*回复[^：:]*)?\s*[：:])/.exec(l) || /^(.*?[：:])/.exec(l); const nameEnd = m ? m[1].length : 0; const name = l.slice(0, nameEnd), rest = l.slice(nameEnd); const np = strip(name).replace(/[：:]\s*$/, '').trim(); const tm = /（([^）]*)）/.exec(np); const label = np.replace(/（[^）]*）/, '').trim(); const who = label.replace(/\s*回复.*$/, '').replace(/^@/, '').trim(); if (!who) return '<div class="wb-cm' + (reply ? ' reply' : '') + '">' + l + '</div>'; const wn = wbName(name, rest); return '<div class="wb-cm' + (reply ? ' reply' : '') + '">' + wbAv(who, 'wb-cav') + '<div class="wb-cc"><span class="wb-cn">' + wbUser(who, pid, wn[0]) + '</span>：' + linkAts(wn[1], pid) + (tm ? '<span class="wb-ctm">' + esc(tm[1]) + '</span>' : '') + '</div><span class="wb-clk">♡</span></div>'; }).join('') + (cmN > cms.filter(x => !/^　/.test(strip(x))).length ? '<div class="wb-cmore">共 ' + cmN + ' 条评论</div>' : '') + '</div>' : '') + '</div>';
    }).join('');
  }
  function mailHTML(h) {
    const blocks = h.split(/\n{2,}/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(b => b.length);
    let acct = '';
    if (blocks.length && /^(收件箱|Outlook)/.test(strip(blocks[0][0]))) acct = blocks.shift().join('<br>');
    const cards = blocks.map(b => {
      const head = b[0]; const subj = b[1] || ''; const rest = b.slice(2).join('\n');
      const isHead = /^\d{4}-\d{2}-\d{2}/.test(strip(head));
      if (!isHead) return '<div class="ml-card plain">' + fmt(b.join('\n'), 'mail') + '</div>';
      return '<div class="ml-card"><div class="ml-h">' + head + '</div><div class="ml-s">' + subj + '</div>' + (rest ? '<div class="ml-b">' + fmt(rest, 'mail') + '</div>' : '') + '</div>';
    }).join('');
    return '<div class="ml"><div class="ml-side"><div class="ml-new">✉ 新邮件</div><div class="ml-f on">收件箱</div><div class="ml-f">已发送</div><div class="ml-f">草稿</div><div class="ml-f">已删除邮件</div></div><div class="ml-main">' + (acct ? '<div class="ml-acct">' + acct + '</div>' : '') + cards + '</div></div>';
  }
  /* 转发的网页卡片："来源｜标题"，整张卡片可点（微信聊天、论坛帖子里都用） */
  function linkCard(s) {
    const goId = (/data-go="([^"]+)"/.exec(s) || [])[1]; const tt = s.replace(/<[^>]+>/g, ''); const ps = tt.split('｜'); const src = ps.length > 1 ? ps[0] : '网页'; const wb = /微博/.test(src);
    let ttl = ps.length > 1 ? ps.slice(1).join('｜') : tt, sub = '';
    if (wb) { const mm = /^(#[^#]+#)\s*(.*)$/.exec(ttl.trim()); if (mm) { ttl = mm[1]; sub = mm[2].trim(); } }   /* 微博话题：话题名一行，阅读、讨论数一行小字 */
    return '<div class="wx-card' + (wb ? ' wb' : '') + '"' + (goId ? ' data-go="' + goId + '" title="点开看全文"' : '') + '><div class="wx-card-t">' + ttl + '</div>' + (sub ? '<div class="wx-card-d">' + sub + '</div>' : '') + '<div class="wx-card-s"><span class="wx-card-ic">' + (wb ? '<span class="wx-card-wb">微</span>' : '📰') + '</span>' + src + '</div></div>';
  }
  /* 北坝夜钓会：澜城晚报旗下"澜城社区"的版块——面包屑、版块信息、帖子标题，回帖按楼层排（楼主、沙发、板凳……） */
  function bbsHTML(id, h) {
    const posts = forumHTML(h, true).filter(p => p.who);
    const ttl = (D.text[id] || {}).title || '';
    const fl = i => ['楼主', '沙发', '板凳', '地板'][i] || (i + 1) + '#';
    const line = l => /^［链接］/.test(strip(l)) ? linkCard(l.replace(/^［链接］/, '')) : '<p>' + l + '</p>';
    return '<div class="bbs"><div class="bbs-crumb">澜城社区 › 生活 › 垂钓 › <b>北坝夜钓会</b></div>' +
      '<div class="bbs-board"><span class="bi">🎣</span><div><b>北坝夜钓会</b><small>北坝夜钓的钓友版块　·　版主：老钓客　·　主题 1,206　·　帖子 3.6 万</small></div></div>' +
      '<div class="bbs-title"><h1>' + esc(ttl) + '</h1><div class="st">查看 <em>18,722</em>　回复 <em>' + (posts.length - 1) + '</em>　｜　置顶　｜　版主推荐</div></div>' +
      posts.map((p, i) => '<div class="bbs-post"><div class="bbs-u"><div class="av" style="background:' + avColor(p.who) + '">' + esc(strip(p.who).slice(0, 1)) + '</div><b>' + p.who + '</b><small>' + (i === 0 ? '楼主' : '钓友') + '</small></div><div class="bbs-c"><div class="bbs-meta"><span>发表于 ' + p.when + '</span><span class="fl">' + fl(i) + '</span></div>' + p.body.map(line).join('') + '</div></div>').join('') + '</div>';
  }
  function forumHTML(h, raw) {
    const blocks = h.split(/\n{2,}/);
    if (raw) { const all = []; for (const b of blocks) { const ls = b.split('\n').map(x => x.trim()).filter(Boolean); let cur = null; for (const l of ls) { const t = strip(l); const a = /^(.{1,10})　(\d{4}-\d{2}-\d{2}.*)$/.exec(t); if (a && t.length < 40) { cur = { who: a[1], when: a[2], body: [] }; all.push(cur); continue; } if (cur) cur.body.push(l); else all.push({ who: '', when: '', body: [l] }); } } return all; }
    return blocks.map((b, i) => {
      const ls = b.split('\n').map(x => x.trim()).filter(Boolean); if (!ls.length) return '';
      const posts = []; let cur = null;
      for (const l of ls) {
        const t = strip(l);
        const m = /^(置顶\s*)?(\d{4}-\d{2}-\d{2})\s+(.{1,10}?)：(.*)$/.exec(t) ? /^(置顶\s*)?(\d{4}-\d{2}-\d{2})\s+(.{1,10}?)：(.*)$/.exec(l) : null;
        if (m) { cur = { who: m[3], when: (m[1] || '') + m[2], body: [m[4]] }; posts.push(cur); continue; }
        const a = /^(.{1,10})　(\d{4}-\d{2}-\d{2}.*)$/.exec(t);
        if (a && t.length < 40) { cur = { who: a[1], when: a[2], body: [] }; posts.push(cur); continue; }
        if (cur) cur.body.push(l); else posts.push({ who: '', when: '', body: [l] });
      }
      return posts.map(p => p.who ? '<div class="fm-post"><div class="fm-au"><span class="fm-av" style="background:' + avColor(p.who) + '">' + esc(strip(p.who).slice(0, 1)) + '</span><b>' + p.who + '</b><i>' + p.when + '</i></div><div class="fm-body">' + p.body.map(x => '<p>' + x + '</p>').join('') + '</div></div>' : '<div class="fm-head">' + p.body.join('<br>') + '</div>').join('');
    }).join('');
  }
  function archiveHTML(h) {
    const ls = h.split('\n');
    const out = []; let post = null;
    for (const raw of ls) {
      const l = raw.trim(); const t = strip(l); if (!l) continue;
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) { post = { d: l, body: [] }; out.push(post); continue; }
      if (/^【/.test(t)) { post = { d: '', head: l.replace(/^【|】$/g, ''), body: [] }; out.push(post); continue; }
      if (post) post.body.push(l); else out.push({ top: l });
    }
    return out.map(p => p.top ? '<div class="ar-top">' + p.top + '</div>' : p.head ? '<div class="ar-gb"><h3>' + p.head + '</h3>' + p.body.map(x => '<p>' + x + '</p>').join('') + '</div>' : '<div class="ar-post"><div class="ar-d">' + p.d + '</div>' + p.body.map(x => '<p>' + x + '</p>').join('') + '</div>').join('');
  }
  const TITLEPFX = /^(宁川新闻网( \d{4}-\d{2}-\d{2})?|澜城晚报( \d{4}-\d{2}-\d{2})?|微博|微博话题|卷宗文书|卷宗|知文心理|诊所文章|博客|Outlook|Outlook 附件|警务通|员工系统|来访者中心|裁判文书网|澜城燃气|钓友会|澜城公安|澜大邮箱|暗格 · )：?\s*/;
  function cleanTitle(id) { return short(id).replace(TITLEPFX, '').replace(/^暗格 · /, '').replace(/^[·｜|\s]+/, ''); }

  /* ===== 知文心理（第一版的样子：顶部信息条、叶子标志、导航、首页大图和服务卡片、文章侧栏、页脚） ===== */
  const CK_IC = {
    person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4.2 3.8-6.4 7.5-6.4s6.7 2.2 7.5 6.4"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M5 19l1-4.2L15.6 5.2a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L9.2 18 5 19z"/><path d="M13.8 7l3.2 3.2"/></svg>',
    group: '<svg viewBox="0 0 24 24"><circle cx="8.5" cy="9" r="2.8"/><circle cx="15.8" cy="9.6" r="2.4"/><path d="M3.5 19c.6-3.4 2.6-5.2 5-5.2s4.4 1.8 5 5.2M13.8 14.3c2.6-.4 5 .9 5.9 4.7"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M5 19V11M10 19V6M15 19v-5M20 19V9"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5A.5.5 0 0 1 6.5 20V4a.5.5 0 0 1 .5-.5z"/><path d="M13.5 3.5V8H18M9.5 12.5h5M9.5 16h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5"/><circle cx="12" cy="15.5" r="1.3"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3.5l7 2.8v5.2c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6.3l7-2.8z"/><path d="M9 12.2l2.2 2.2 4-4.2"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.6 4h2.6l1.4 3.8-1.8 1.4a10.5 10.5 0 0 0 6 6l1.4-1.8L20 14.8v2.6A1.8 1.8 0 0 1 18.1 19 15 15 0 0 1 5 5.9 1.8 1.8 0 0 1 6.6 4z"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5.5c2.8-.9 5.5-.6 8 1 2.5-1.6 5.2-1.9 8-1V19c-2.8-.9-5.5-.6-8 1-2.5-1.6-5.2-1.9-8-1V5.5z"/><path d="M12 6.5V20"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M14 4.5h4.5v15H14M10.5 8l-4 4 4 4M6.5 12H15"/></svg>'
  };
  const ckic = (k, cls) => '<i class="ck-ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + (CK_IC[k] || '') + '</i>';
  const CK_LEAF = '<svg class="ck-leaf" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e6f1ea"/><path d="M11 27c0-9 6-15.5 18-17-0.6 11.5-6.6 17.6-15.4 17.6" fill="#4f9a74"/><path d="M11.5 28.5c3.8-5.4 7.6-9 12.6-12.4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M13 22.5c2.2.2 4.2.9 5.8 2.1M16.6 18.6c1.9.3 3.5.9 4.9 1.9" stroke="#e6f1ea" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>';
  const CK_ART = '<svg viewBox="0 0 300 260" aria-hidden="true"><defs><linearGradient id="ckSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf3e0"/><stop offset="1" stop-color="#e6f2ea"/></linearGradient><clipPath id="ckClip"><circle cx="150" cy="130" r="118"/></clipPath></defs><circle cx="150" cy="130" r="126" fill="none" stroke="#d6e8dd" stroke-width="1.5" stroke-dasharray="3 6"/><g clip-path="url(#ckClip)"><rect width="300" height="260" fill="url(#ckSky)"/><circle cx="200" cy="86" r="26" fill="#f4d39a" opacity=".9"/><path d="M0 176c50-30 100-34 150-14s100 16 150-10v108H0z" fill="#a6d0b6"/><path d="M0 204c60-22 120-22 180-4s90 6 120-6v66H0z" fill="#6fa88a"/><path d="M0 230c70-14 150-12 300-2v32H0z" fill="#4f8f6c"/><g transform="translate(118 86)"><path d="M22 104V40" stroke="#4d7a61" stroke-width="4" stroke-linecap="round"/><path d="M22 68C-4 62-6 32 10 18c10 14 14 30 12 50z" fill="#5ea781"/><path d="M22 54c4-26 22-40 44-38-2 22-18 38-44 38z" fill="#7cbf98"/><path d="M22 86c-16-4-26-14-28-30 14 2 24 12 28 30z" fill="#8fcaa6"/></g></g></svg>';
  const CK = { phone: '0570-8866 1205', hours: '周一至周六 9:00—21:00', addr: '北站路 18 号 3 楼', services: ['个体咨询', '哀伤与创伤专项咨询', '写作小组', '丧亲支持小组'] };
  function ckWrap(id, inner, wk, side) {
    const nav = [['首页', 'C0'], ['咨询师团队', 'CT'], ['创始人访谈', 'CI'], ['来访者中心', 'CBL']];
    const navH = nav.map(([n, k]) => '<span class="cnav' + (k === id ? ' on' : '') + '" data-go="' + k + '">' + n + '</span>').join('');
    return '<div class="sa theme-clinic sk sk-clinic inbr" data-theme="clinic" data-wk="' + (wk || 'plain') + '">' +
      '<div class="ck-top"><div class="ck-w"><span>' + ckic('phone') + '预约电话 ' + CK.phone + '</span><span>' + ckic('clock') + CK.hours + '</span><span class="ck-hide-n">' + ckic('pin') + CK.addr + '</span><span class="ck-top-r">' + ckic('shield') + '全程保密 · 实名预约</span></div></div>' +
      '<div class="shead ck-head"><div class="sw ck-w"><div class="ck-brand shome" data-go="C0" title="回到首页">' + CK_LEAF + '<div class="ck-bt"><b>知文心理</b><small>心理咨询工作室 · COUNSELING</small></div></div><nav class="ck-nav">' + navH + '</nav><span class="ck-call">' + ckic('phone') + '<span><small>预约咨询</small>' + CK.phone + '</span></span></div></div>' +
      '<div class="spage' + (side ? ' has-side' : '') + '">' + (side ? '<div class="sk-main"><div class="page">' + inner + '</div></div><aside class="sk-side">' + side + '</aside>' : '<div class="page">' + inner + '</div>') + '</div>' +
      '<footer class="ck-foot"><div class="ck-w ck-fcols"><div class="ck-fbrand">' + CK_LEAF + '<b>知文心理</b><p>以专业、温和、保密的方式，陪伴因意外失去亲人的人，走过生命中最难的那段路。</p></div><div><h5>服务项目</h5>' + CK.services.map(x => '<p>' + x + '</p>').join('') + '</div><div><h5>联系我们</h5><p>' + ckic('phone') + CK.phone + '</p><p>' + ckic('clock') + CK.hours + '</p><p>' + ckic('pin') + CK.addr + '</p></div><div class="ck-fconf"><h5>保密声明</h5><p>我们遵循心理咨询伦理守则，严格保护来访者隐私。如遇紧急情况，请拨打 110、120 或心理援助热线 12356。</p></div></div><div class="ck-fbar"><div class="ck-w">© 知文心理咨询工作室　版权所有　｜　隐私政策　｜　来访者须知</div></div></footer></div>';
  }
  const ckSide = () => '<div class="ck-sc ck-sc-book"><h4>' + ckic('cal') + '预约咨询</h4><p class="ck-sc-ph">' + CK.phone + '</p><p>' + CK.hours + '</p><p>' + CK.addr + '</p><p class="ck-sc-tip">首次来访请提前预约，到达后在前台登记。</p><span class="ck-sc-btn" data-go="CBL">已预约？登录来访者中心</span></div><div class="ck-sc"><h4>' + ckic('heart') + '服务项目</h4><ul>' + CK.services.map(x => '<li>' + x + '</li>').join('') + '</ul></div><div class="ck-sc ck-sc-soft"><h4>' + ckic('shield') + '保密承诺</h4><p>来访者的姓名、咨询内容与测评结果仅在咨询团队内部使用，未经本人书面同意不对外披露。</p></div>';
  const goOf = h => (/data-go="([^"]+)"/.exec(h) || [])[1] || '';
  function ckHome(id, r) {
    const secs = [{ t: '', ls: [] }];
    for (const raw of r.html.split('\n')) { const l = raw.trim(); if (!l) continue; const m = /^【([^】]{1,16})】(.*)$/.exec(l); if (m) { secs.push({ t: m[1], ls: m[2].trim() ? [m[2].trim()] : [] }); continue; } secs[secs.length - 1].ls.push(l); }
    const intro = secs[0].ls.filter(l => (strip(l).match(/｜/g) || []).length < 2);
    let h = '<div class="ch-hero"><span class="ck-eyebrow">哀伤与创伤专业咨询</span><h1>' + (intro[0] || '陪你找到活下去的理由') + '</h1>' + intro.slice(1).map(l => '<p>' + l + '</p>').join('') + '<span class="ch-btn" data-go="CBL">预约与来访者登录</span><div class="ck-hero-art">' + CK_ART + '</div></div>';
    const ICS = ['person', 'heart', 'pen', 'group'];
    for (const sc of secs.slice(1)) {
      const body = sc.ls;
      if (/我们做什么|服务/.test(sc.t)) {
        const items = body.join('｜').split('｜').map(x => x.trim()).filter(Boolean);
        h += '<div class="ck-sect"><h3>我们的服务</h3><p>个体咨询、专项支持与团体活动</p></div><div class="ch-cards">' + items.map((it, i) => { const m = /^([^：]+)：(.*)$/.exec(it); return '<div class="ch-card">' + ckic(ICS[i % 4], 'ck-cic') + '<b>' + (m ? m[1] : it) + '</b><p>' + (m ? m[2] : '') + '</p></div>'; }).join('') + '</div>';
      } else if (/文章/.test(sc.t)) {
        h += '<div class="ch-arts"><b>' + sc.t + '</b>' + body.map((l, i) => { const g = goOf(l); return '<div class="post"' + (g ? ' data-go="' + g + '"' : '') + '><span class="ck-thumb ck-th' + (i % 3) + '">' + ckic('book') + '</span>' + l.replace(/^[·•]\s*/, '') + '</div>'; }).join('') + '</div>';
      } else if (/团队|登录|来访者中心/.test(sc.t)) {
        const icn = /来访者/.test(sc.t) ? 'cal' : 'group';   /* V2.10：没有链接的一行是小字说明，有链接的一行是按钮；来访者中心用日历图标 */
        h += '<div class="ch-arts ch-team"><b>' + sc.t + '</b>' + body.map(l => { const g = goOf(l); return g ? '<div class="post" data-go="' + g + '">' + ckic(icn, 'ck-pic') + l + '</div>' : '<p class="ch-sub">' + l + '</p>'; }).join('') + '</div>';
      } else {
        h += '<div class="ch-note">' + ckic('doc', 'ck-nic') + '<b>' + (sc.t || '须知') + '</b>' + body.map(l => { const g = goOf(l) || (/阅读 ›\s*$/.test(strip(l)) ? ({ '创始人访谈': 'CI', '咨询师团队': 'CT', '来访者中心': 'CBL' })[(/^([^：]{2,8})：/.exec(strip(l)) || [])[1]] || '' : ''); return '<p>' + (g ? l.replace(/阅读 ›\s*$/, '<a class="lk ck-more" data-go="' + g + '">阅读 ›</a>') : l) + '</p>'; }).join('') + '</div>';   /* V3.92：行末的"阅读 ›"和这一行的链接去同一个地方 */
      }
    }
    return h;
  }
  function ckTeam(r) {
    const blocks = r.html.split(/\n{2,}/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(b => b.length);
    const cards = blocks.map(b => { const sm = /^【成员专区】(.*)$/.exec(b[0]); if (sm) { const g = goOf(sm[1]); return '<div class="ct-staff"' + (g ? ' data-go="' + g + '"' : '') + '>' + ckic('lock') + '<span><b>成员专区</b><small>' + sm[1] + '</small></span><span class="go">登录 ›</span></div>'; }   /* V2.10：员工登录放在成员列表最后 */
      const m = /^([^｜]{1,12})｜(.*)$/.exec(b[0]); if (!m) return '<p>' + b.join('<br>') + '</p>'; const vol = /志愿|朋辈|协助/.test(strip(m[2])); return '<div class="ct-card' + (vol ? ' ck-vol' : '') + '"><div><b>' + m[1] + '</b>　<span class="ct-r">' + m[2] + '</span>' + b.slice(1).map(l => '<p>' + l + '</p>').join('') + '</div></div>'; });
    return '<h2>咨询师团队</h2><div class="ct-grid">' + cards.join('') + '</div>';
  }
  function ckArticle(id, r) {
    const t = cleanTitle(id); const ps = r.html.split('\n').map(x => x.trim()).filter(Boolean);
    const m = /^(.+?)[｜|](.+)$/.exec(t); const au = /^ART/.test(id) ? (strip(ps[0] || '').split(/[｜|]/)[1] || '').trim() : '记者 林珂';
    const hdr = /^ART/.test(id) && /[｜|].*[｜|]\s*\d{4}-\d{2}-\d{2}\s*$/.test(strip(ps[0] || '')) ? strip(ps[0]) : '';   /* V3.99z：第一行是"分类｜作者｜日期"就不进正文，日期放到作者旁边 */
    const adate = hdr ? hdr.split(/[｜|]/).pop().trim() : '', body = hdr ? ps.slice(1) : ps;
    const n = ps.reduce((a, l) => a + strip(l).length, 0);
    return '<div class="ck-crumb"><span data-go="C0">首页</span><i>›</i>' + (/^ART/.test(id) ? '来访者与志愿者的文章' : '媒体报道') + '<i>›</i>正文</div><h2>' + esc(m ? m[2].trim() : t) + '</h2><div class="ck-meta">' + (au ? '<span class="ck-av">' + esc(au.slice(0, 1)) + '</span><span class="ck-au"><b>' + esc(au) + '</b><small>' + (/^ART/.test(id) ? '来访者与志愿者的文章' + (adate ? ' · ' + adate : '') : '创始人访谈') + '</small></span>' : '') + '<span class="ck-rt">' + ckic('clock') + '阅读约 ' + Math.max(1, Math.round(n / 400)) + ' 分钟</span></div>' + body.map(l => '<p' + (/^——/.test(strip(l)) ? ' class="ck-sign"' : '') + '>' + l + '</p>').join('') + '<div class="ck-endnote">' + ckic('heart') + '<div><b>如果你也正在经历失去</b><p>你不必独自面对。可以先打一个电话，和我们的前台约一次初次评估。</p></div></div>';
  }

  /* ===== 左边列表、右边内容（博客、博客后台、来访者中心、知文的小屋） ===== */
  const selOf = (id, def) => ((S.sel || {})[id] != null ? S.sel[id] : def);
  function splitHTML(cls, side, main) { return '<div class="spl ' + cls + '"><aside class="spl-side">' + side + '</aside><section class="spl-main">' + main + '</section></div>'; }
  const spItem = (on, label, sub, attr) => { const tag = /\bhref=/.test(attr || '') ? 'a' : 'div';   /* 带网址的条目是真链接（V3.74） */ return '<' + tag + ' class="spl-item' + (on ? ' on' : '') + '" ' + attr + '><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</' + tag + '>'; };
  /* 博客前台：左边博主、文章列表；右边首页或文章 */
  /* 小破站前台（V3.15 方案 A「深海蓝」：近白底、藏青字、深蓝强调、无衬线粗标题、细线分隔；单栏文章列表）：首页 B0；文章页 B2（几篇文章，上一篇／下一篇翻） */
  function blogPosts() {
    const t = D.text.B2; const r = richText('B2', t ? t.text : '');
    const posts = []; let cur = null;
    for (const raw of r.html.split('\n')) {
      const tt = strip(raw).trim();
      const m = /^《([^》]+)》$/.exec(tt);
      if (m) { cur = { title: m[1], meta: '', body: [], cm: [], cmN: 0, inCm: false }; posts.push(cur); continue; }
      if (!cur) continue;
      if (!cur.meta && /^\d{4}-\d{2}-\d{2}/.test(tt)) { cur.meta = tt; continue; }
      const c = /^评论（(\d+)）$/.exec(tt); if (c) { cur.inCm = true; cur.cmN = +c[1]; continue; }
      (cur.inCm ? cur.cm : cur.body).push(raw);
    }
    return { posts, extra: r.extra };
  }
  function blogBody(lines) {
    let h = '', ol = [];
    const flush = () => { if (ol.length) { h += '<ol class="blg-steps">' + ol.map(x => '<li>' + x + '</li>').join('') + '</ol>'; ol = []; } };
    for (const raw of lines) {
      const l = raw.trim(); const tt = strip(l).trim();
      if (!tt) { flush(); continue; }
      const st = /^(\d+)[.．、]\s*([\s\S]*)$/.exec(l); if (st) { ol.push(st[2]); continue; }
      flush();
      const sec = /^【([^】]{1,8})】(.*)$/.exec(l);
      if (sec) { h += '<h3 class="blg-h3">' + sec[1] + '</h3>' + (strip(sec[2]).trim() ? '<p class="blg-ing">' + sec[2].trim() + '</p>' : ''); continue; }
      h += '<p>' + l + '</p>';
    }
    flush(); return h;
  }
  function blogCm(lines) {
    return lines.map(raw => { const tt = strip(raw).replace(/^\s+/, ''); const rep = /^　/.test(strip(raw)) || /回复$/.test(tt.split('：')[0]); const m = /^([^：]{1,10})：(.*)$/.exec(tt); if (!m) return ''; const nm = m[1].replace(/\s*回复$/, ''); return '<div class="blg-cm' + (rep ? ' rep' : '') + '"><span class="blg-cn">' + esc(nm) + (rep ? '<em>回复</em>' : '') + '</span><span class="blg-ct">' + esc(m[2]) + '</span></div>'; }).join('');
  }
  function blogHead(id) {
    return '<header class="sh blg-hd"><div class="blg-hd-in"><a class="blg-logo" data-go="B0"><b>夏语冰的小破站</b><span class="mono">www.yubing.blog.lc</span></a><nav class="blg-nav">' +
      (id === 'B0' ? '<a class="on" data-act="blgnav:top">首页</a><a data-act="blgnav:archive">归档</a><a data-act="blgnav:about">关于</a>' : '<a data-go="B0">首页</a><a data-go="B0">归档</a><a data-go="B0">关于</a>') + '</nav></div></header>';
  }
  function blogFront(id) {
    const { posts, extra } = blogPosts();
    const idxOf = title => Math.max(0, posts.findIndex(p => p.title === title));
    const tagOf = p => ((/分类：(\S+)/.exec(p.meta) || [])[1] || '生活');
    let main = '', foot = '<footer class="blg-ft mono"><span>© 2024—2026 小破站</span></footer>';
    if (id === 'B0') {
      const t = D.text.B0; const r = richText('B0', t ? t.text : '');
      const ls = r.html.split('\n'); const items = []; const secs = {}; let tag = '', sec = null, footHtml = '';
      for (let i = 0; i < ls.length; i++) {
        const raw = ls[i].trim(); const tt = strip(raw).trim(); if (!tt) continue;
        if (/小破站｜/.test(tt)) { footHtml = raw; continue; }
        const sh = /^【([^】]{1,8})】(.*)$/.exec(raw);
        if (sh) { sec = { t: sh[1], ls: strip(sh[2]).trim() ? [sh[2].trim()] : [] }; secs[sh[1]] = sec; continue; }
        if (sec) { sec.ls.push(raw); continue; }
        const pm = /^(\d{4}-\d{2}-\d{2})　(.+)$/.exec(tt);
        if (pm) { items.push({ date: pm[1], title: pm[2], meta: strip(ls[i + 1] || '').trim(), ex: (ls[i + 2] || '').trim() }); i += 2; continue; }
        if (!tag && !/｜/.test(tt) && !/^——/.test(tt)) tag = raw;
      }
      const link = (title, cls, label) => '<a class="' + cls + '" data-act="selgo:B2:' + idxOf(title) + '">' + (label || esc(title)) + '</a>';
      const sect = (key, title, body) => body ? '<section class="blg-sec" id="blg-' + key + '"><h3 class="blg-sh">' + title + '</h3>' + body + '</section>' : '';
      const arc = (secs['归档'] || { ls: [] }).ls.map(l => { const m = /^(\d{4}) 年 (\d{1,2}) 月\s*(.+)$/.exec(strip(l).trim()); return m ? '<div class="blg-arc"><span class="mono">' + m[1] + '.' + String(m[2]).padStart(2, '0') + '</span>' + link(m[3], '') + '</div>' : ''; }).join('');
      const now = (secs['最近在做'] || { ls: [] }).ls.map(strip).join('').trim(); const nm = /^([^。]*。)(.*)$/.exec(now);
      const nowHtml = nm ? '<p>' + esc(nm[1]) + '</p><div class="blg-todo">' + nm[2].split(/　+/).filter(x => x.trim()).map(x => '<span class="' + (/✗/.test(x) ? 'no' : 'ok') + '">' + esc(x.trim()) + '</span>').join('') + '</div>' : (now ? '<p>' + esc(now) + '</p>' : '');
      const rc = (secs['最新评论'] || { ls: [] }).ls.map(l => { const m = /^([^：]{1,6})：(.*?)——《([^》]+)》$/.exec(strip(l).trim()); return m ? '<div class="blg-rc"><span class="blg-cn">' + esc(m[1]) + '</span><span class="blg-rct">' + esc(m[2]) + '</span>' + link(m[3], 'blg-rcp', '《' + esc(m[3]) + '》') + '</div>' : ''; }).join('');
      main = '<div class="blg-intro" id="blg-top"><p>' + tag + '</p></div><section class="blg-list">' +
        items.map(e => { const mt = e.meta.split('｜'); return '<article class="blg-item"><div class="blg-date mono">' + e.date + '</div><h2 class="blg-ttl">' + link(e.title, '') + '</h2><p class="blg-ex">' + e.ex + '</p><div class="blg-im"><span class="blg-tag">' + esc(mt[0] || '') + '</span><span>' + esc(mt.slice(1).join(' · ')) + '</span>' + link(e.title, 'blg-more', '阅读全文 →') + '</div></article>'; }).join('') +
        '<div class="blg-end mono">— 没有更多文章了 —</div></section>' +
        sect('archive', '归　档', arc) + sect('about', '关　于', (secs['关于'] || { ls: [] }).ls.map(l => '<p>' + l + '</p>').join('')) + sect('now', '最近在做', nowHtml) + sect('comments', '最新评论', rc) +
        sect('links', '友情链接', (secs['友情链接'] || { ls: [] }).ls.map(l => '<p class="blg-mut">' + l.replace('@一只夏虫', '<a class="blg-wb" data-go="XW">@一只夏虫</a>') + '</p>').join(''));
      foot = '<footer class="blg-ft mono">' + (footHtml || '© 2024—2026 小破站').split('｜').map(x => '<span>' + x.trim() + '</span>').join('<i>·</i>') + '</footer>' + linksFoot(r.extra);
    } else {
      const n = posts.length; const i = Math.max(0, Math.min(Number(selOf('B2', 0)) || 0, n - 1)); const p = posts[i] || { title: '', meta: '', body: [], cm: [] };
      const meta = p.meta.split('　').filter(Boolean); const older = posts[i + 1], newer = posts[i - 1];
      main = '<article class="blg-post"><div class="blg-date mono">' + esc(meta[0] || '') + '</div><h1 class="blg-title">' + esc(p.title) + '</h1><div class="blg-meta"><span class="blg-tag">' + esc(tagOf(p)) + '</span>' + meta.slice(1).filter(x => !/^分类：/.test(x)).map(x => '<span>' + esc(x) + '</span>').join('') + '</div>' +
        '<div class="blg-body">' + blogBody(p.body) + '</div>' +
        '<nav class="blg-pn">' + (older ? '<a data-act="sel:B2:' + (i + 1) + '"><small>← 上一篇</small>' + esc(older.title) + '</a>' : '<span></span>') + (newer ? '<a class="r" data-act="sel:B2:' + (i - 1) + '"><small>下一篇 →</small>' + esc(newer.title) + '</a>' : '<span></span>') + '</nav>' +
        (p.cm.length ? '<section class="blg-cms"><h3 class="blg-sh">评　论<span class="mono">' + (p.cmN || p.cm.length) + '</span></h3>' + blogCm(p.cm) + '</section>' : '') + '</article>' + linksFoot(extra);
    }
    return '<div class="site site-blog blg">' + blogHead(id) + '<main class="blg-wrap">' + main + '</main>' + foot + '</div>';
  }
  /* 博客后台：草稿列表 / 三篇日记 */
  function blogAdmin(id) {
    const h0 = siteHead(id, 'blogadmin'); const head = h0.slice(0, h0.lastIndexOf('</div></div>')) + '<a class="adm-switch" data-go="BA">切换账号 / 退出登录</a></div></div>';   /* V3.74：切换账号放页头右上角 */
    if (id === 'BAP') {
      const t = D.text.BAP; const r = richText('BAP', t ? t.text : '');
      const drafts = []; let cur = null;
      for (const raw of r.html.split('\n')) { const l = raw.trim(); const tt = strip(l); const m = /^《([^》]+)》\s*(\S*)/.exec(tt); if (m) { cur = { title: m[1], date: m[2], body: [] }; drafts.push(cur); continue; } if (cur) cur.body.push(l); }
      const sel = Math.min(selOf('BAP', 0), drafts.length - 1);
      const side = '<div class="spl-h">草稿（' + drafts.length + '）</div>' + drafts.map((d, i) => spItem(i === sel, '《' + esc(d.title) + '》', d.date + '　未发布', 'data-act="sel:BAP:' + i + '"')).join('') + (() => { const pub = blogPosts().posts.slice().sort((a, b) => String(b.meta).slice(0, 10).localeCompare(String(a.meta).slice(0, 10))); return '<div class="spl-h">已发布（' + pub.length + '）</div><div class="spl-note">' + pub.map(x => '《' + esc(x.title) + '》').join('<br>') + '</div>'; })()   /* V3.73：和首页同一份文章列表，新到旧 */;
      const d = drafts[sel] || { title: '', body: [] };
      return '<div class="site site-blogadmin">' + head + splitHTML('adm2', side, '<h2 class="adm-t">《' + esc(d.title) + '》<small>' + esc(d.date || '') + '　草稿</small></h2>' + fmt(d.body.join('\n'), 'blog') + linksFoot(r.extra)) + '</div>';
    }
    const DI = [['BRX', '《交换杀人》'], ['BRM', '《流星》'], ['BRQ', '《？？？》']];
    const brlSel = (S.sel || {}).BRL; const brlHome = id === 'BRL' && (brlSel == null || !!S.solved['BRL>' + brlSel]);   /* V2.21s（用户）：进暗格默认打开卷宗一；只有在侧栏选着一篇还没解开的日记（正在输密码）时才停在那篇 */
    if (brlHome) S.seen.BRS1 = 1;
    const view = brlHome ? 'BRS1' : id;
    const cur = brlHome ? '' : id === 'BRL' ? selOf('BRL', (DI.find(([k]) => !S.solved['BRL>' + k]) || DI[0])[0]) : id === 'BRQ2' ? 'BRQ' : id;
    const SC = [['BRS1', '卷宗一', '方某乐交通肇事案（2021）'], ['BRS2', '卷宗二', '江滨路会所员工坠楼案（2023）'], ['BRS3', '卷宗三', '严志强过敏死亡案（2025）']];
    const side = '<div class="spl-h">暗格 · 扫描存档（' + SC.length + '）</div>' + SC.map(([k, nm, sub]) => spItem(view === k, '📁 ' + nm, sub, id === k ? '' : 'data-go="' + k + '" href="#/p/' + k + '"')).join('') + '<div class="spl-h">暗格 · 文章（3）</div>' + DI.map(([k, nm]) => { const ok = !!S.solved['BRL>' + k]; const half = k === 'BRQ' && ok && !S.solved['BRQ>BRQ2']; const lab = ok ? nm : esc((C.locks['BRL>' + k] || {}).label || '日记 · ？？？'); return spItem(k === cur, (ok && !half ? '🔓 ' : '🔒 ') + lab, half ? '还有一道锁' : ok ? '已解锁' : '每篇单独加密', ok ? (k === id ? '' : 'data-go="' + k + '" href="#/p/' + k + '"') : 'data-act="sel:BRL:' + k + '"'); }).join('');   /* V2.21z10（用户）：删掉"只有我自己能看。" */
    let main;
    if (id === 'BRL' && !brlHome) { const e = IN[cur]; main = cur === 'BRQ' ? brqMain() : '<h2 class="adm-t">' + (S.solved['BRL>' + cur] ? esc(DI.find(x => x[0] === cur)[1]) : '加密文章') + '</h2>' + lockBox(e); }
    else if (view === 'BRQ' || view === 'BRQ2') main = brqMain();   /* V2.21z10 */
    else { const did = view === 'BRQ2' ? 'BRQ' : view; const t = D.text[did]; const r = richText(did, t ? t.text : ''); const r2 = view === 'BRQ2' && D.text.BRQ2 ? richText('BRQ2', D.text.BRQ2.text) : null; /* 最后一篇的后半：先是第一道锁后面那句话，再是第二道锁后面的正文 */
      main = '<h2 class="adm-t">' + esc(SC.some(x => x[0] === view) ? '扫描存档 · ' + SC.find(x => x[0] === view)[1] + '：' + SC.find(x => x[0] === view)[2] : DI.find(x => x[0] === did)[1]) + '</h2><div class="doc doc-blogadmin">' + fmt(r.html, 'blog') + (r2 ? '<div class="adm-sep">🔓 那道题</div>' + fmt(r2.html, 'blog') : '') + '</div>' + linksFoot(r.extra) + (r2 ? '' : locksHTML(view)); }
    return '<div class="site site-blogadmin">' + head + splitHTML('adm2', side, main) + '</div>';
  }
  /* V2.21z10（用户定）：暗格最后一篇《？？？》——两道锁不变、不给任何提示。样子和前两篇日记一样（后台里的加密文章）：标题下两个小锁标出开到第几道；锁着时正文用灰条占位，输入框没有题目；
     答错不出字，只让亮着的那把锁晃一下；同一把锁连错 3 次，输入框下面才出现作者的一行小字（只在这个标签页里数，刷新就重新数） */
  const LOCKMISS = {};
  const BRQ_NOTE = '小熊饼干温馨提示：别跟这把锁较劲了，不影响结局，救陶雨要紧，还是等案子办完再回来想想吧。';
  function brqMain() {
    const pre = !S.solved['BRL>BRM'], s1 = !!S.solved['BRL>BRQ'], s2 = !!S.solved['BRQ>BRQ2'];
    const k = pre ? '' : !s1 ? 'BRL>BRQ' : !s2 ? 'BRQ>BRQ2' : '';
    const chip = (open, on) => '<span class="brq-lk' + (open ? ' open' : on ? ' on' : '') + '" aria-label="' + (open ? '已打开' : '锁着') + '">' + (open ? '🔓' : '🔒') + '</span>';
    const chips = '<div class="brq-lks">' + chip(s1, k === 'BRL>BRQ') + chip(s2, k === 'BRQ>BRQ2') + '</div>';
    const ghost = n => '<div class="brq-ghost" aria-hidden="true">' + '<i></i>'.repeat(n) + '</div>';
    const form = k ? '<form class="brq-form" data-lock="' + k + '"><input name="q0" autocomplete="off" aria-label="密码"><button class="btn">打开</button></form>' + ((LOCKMISS[k] || 0) >= 3 ? '<p class="brq-note">' + BRQ_NOTE.split(/(?<=[，：])/).map(x => '<span>' + esc(x) + '</span>').join('') + '</p>' : '') : '';
    const part = id => D.text[id] ? fmt(richText(id, D.text[id].text).html, 'blog') : '';
    const body = pre ? '<p class="muted">要先解开上一篇。</p>' : !s1 ? '<p class="muted">这篇文章已加密。</p>' + form + ghost(6) : !s2 ? '<div class="doc doc-blogadmin">' + part('BRQ') + '</div>' + form + ghost(5) : '<div class="doc doc-blogadmin">' + part('BRQ') + part('BRQ2') + '</div>';
    return '<h2 class="adm-t">《？？？》</h2><div class="brq">' + chips + body + '</div>';
  }
  function brqShake() { const c = document.querySelector('.brq-lk.on'); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); } const i = document.querySelector('.brq-form input'); if (i) i.focus(); }
  /* 来访者中心：左边站内消息、每一封信；右边内容 */
  function cbParse(html) {
    const head = [], items = []; let cur = null;
    for (const raw of html.split('\n')) {
      const l = raw.trim(); const tt = strip(l); let m;
      if (!l) { if (cur) cur.body.push(''); continue; }
      if ((m = /^【站内消息(?:\s*·\s*([^】]*))?】(.*)$/.exec(tt))) { cur = { key: 'msg', label: '站内消息', sub: m[1] || '', body: [] }; if (m[2].trim()) cur.body.push(l.replace(/^【[^】]*】/, '')); items.push(cur); continue; }
      if (/^【作业记录/.test(tt)) { cur = null; continue; }
      if ((m = /^(?:不寄出的信\s*)?#(\d+)[：:\s]*([^\s　]+)[\s　]*(\d{4}-\d{2}-\d{2})?/.exec(tt))) { cur = { key: '#' + m[1], label: '#' + m[1] + ' ' + m[2], sub: m[3] || '', body: [l] }; items.push(cur); continue; }
      if (/^不寄出的信（手写/.test(tt)) { cur = { key: 'hand', label: '手写稿', sub: (tt.match(/\d{4}-\d{2}-\d{2}/) || [''])[0] + ' 前台代收', body: [l] }; items.push(cur); continue; }
      if (!cur) { head.push(l); continue; }
      cur.body.push(l);
    }
    return { head, items };
  }
  /* V3.83：来访者中心（患者后台）——页头标题＋右上角"切换账号 / 退出登录"、信息条；左边分"站内消息""作业 · 不寄出的信"两组；站内消息是消息卡；不寄出的信是信纸 */
  function ptMsgs(body) {
    const ms = []; let m = null;
    for (const raw of body) { const l = raw.trim(); if (!l) continue; const st = strip(l); const h = /^(\d{4}-\d{2}-\d{2} \d{1,2}:\d{2})　(.+)$/.exec(st); if (h) { m = { time: h[1], from: h[2], body: [] }; ms.push(m); continue; } if (m) m.body.push(l); else ms.push({ time: '', from: '', body: [l] }); }
    return '<div class="pt-msgs">' + ms.map(x => { const sys = /系统通知/.test(x.from), me = x.from === '我'; const nm = /^([^（]+)（([^）]+)）$/.exec(x.from); const name = nm ? nm[1] : x.from, role = nm ? nm[2] : ''; const av = sys ? '系' : me ? '我' : ((name.match(/[\u4e00-\u9fa5]/) || ['?'])[0]);
      const bodyH = x.body.map(y => /^【重要】/.test(strip(y)) ? '<p><span class="pt-tag">重要</span>' + y.replace(/^【重要】/, '') + '</p>' : '<p>' + y + '</p>').join('');
      return '<div class="pt-msg' + (sys ? ' sys' : me ? ' me' : '') + '"><span class="sys-av">' + esc(av) + '</span><div class="pt-msg-c"><div class="pt-msg-h"><b>' + esc(name) + '</b>' + (role ? '<span>' + esc(role) + '</span>' : '') + '<time>' + esc(x.time) + '</time></div><div class="pt-msg-b">' + bodyH + '</div></div></div>'; }).join('') + '</div>';
  }
  function ptLetter(body) {
    const L = body.slice(); while (L.length && !L[0].trim()) L.shift(); while (L.length && !L[L.length - 1].trim()) L.pop();
    const h0 = (L.shift() || '').trim(); const parts = strip(h0).split(/　+/).map(x => x.trim()).filter(Boolean);
    const title = (parts[0] || '').replace(/^不寄出的信\s*(?=#)/, '').replace(/^(#\d+)[：:]\s*/, '$1 ');
    const date = parts.find(x => /^\d{4}-\d{2}(-\d{2})?$/.test(x)) || ''; const tags = parts.slice(1).filter(x => x !== date);
    let sigFrom = L.length; const lastBlank = L.map(x => !x.trim()).lastIndexOf(true);
    if (lastBlank >= 0 && L.length - lastBlank - 1 <= 2 && L.slice(lastBlank + 1).every(x => strip(x).trim().length <= 12)) sigFrom = lastBlank + 1;   /* 落款：最后一个空行后面的一两行短句 */
    const bodyH = L.map((l, i) => { const st = strip(l).trim(); if (!st) return ''; if (/^批语：/.test(st)) return '<div class="pt-pi">' + l + '</div>'; return '<p' + (i >= sigFrom ? ' class="sig"' : '') + '>' + l + '</p>'; }).join('');
    return '<div class="pt-letter"><div class="pt-letter-h"><b>' + esc(title) + '</b>' + (date ? '<time>' + esc(date) + '</time>' : '') + tags.map(x => '<span class="pt-chip">' + esc(x) + '</span>').join('') + '</div><div class="pt-letter-b">' + bodyH + '</div></div>';
  }
  function cbPage(id) {
    const t = D.text[id]; const r = richText(id, t ? t.text : '');
    const { head, items } = cbParse(r.html);
    const cur = selOf(id, items.length ? items[0].key : '');
    const msgs = items.filter(x => x.key === 'msg'), lets = items.filter(x => x.key !== 'msg');
    const sideItem = x => spItem(x.key === cur, esc(strip(x.label)), x.sub, 'data-act="sel:' + id + ':' + x.key + '"');
    const nMsg = x => (x.body || []).filter(l => /^\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}　/.test(strip(l.trim()))).length;   /* 站内消息下面写几条，不再另起一个同名的小标题 */
    const side = msgs.map(x => spItem(x.key === cur, esc(strip(x.label)), nMsg(x) + ' 条', 'data-act="sel:' + id + ':' + x.key + '"')).join('') + (lets.length ? '<div class="spl-h">作业 · 不寄出的信</div>' + lets.map(sideItem).join('') : '');
    const it = items.find(x => x.key === cur) || items[0];
    const main = (it ? (it.key === 'msg' ? ptMsgs(it.body) : ptLetter(it.body)) : '') + linksFoot(r.extra);
    const segs = head.join('｜').split(/\s*｜\s*/).map(x => x.trim()).filter(x => x && strip(x) !== '来访者中心');
    const info = '<div class="pt-info">' + segs.map(sg => { const m = /^([^：<]{1,10})：([\s\S]*)$/.exec(sg) || /^(病历号) (.+)$/.exec(sg); return m ? '<span class="pt-i"><span class="k">' + m[1] + (/：/.test(sg.slice(0, m[1].length + 1)) ? '：' : ' ') + '</span><span class="v">' + m[2] + '</span></span>' : '<span class="pt-i"><span class="v">' + sg + '</span></span>'; }).join('') + '</div>';
    const sw = /data-go="([^"]+)"/.exec(switchHTML(id) || '');
    const top = '<div class="pt-head"><h2>来访者中心</h2>' + (sw ? '<span class="v2-switch pt-out"><a data-go="' + sw[1] + '">切换账号 / 退出登录</a></span>' : '') + '</div>';
    return ckWrap(id, top + info + splitHTML('cb2', side, main), 'clinic_client');
  }
  /* 知文的小屋：左边按日期的文章列表和留言板，右边内容 */
  function zxPage(id) {
    const t = D.text[id]; const r = richText(id, t ? t.text : '');
    const top = [], items = []; let cur = null;
    for (const raw of r.html.split('\n')) { const l = raw.trim(); const tt = strip(l); if (!l) continue; if (/^\d{4}-\d{2}-\d{2}$/.test(tt)) { cur = { key: tt, label: tt, body: [] }; items.push(cur); continue; } if (/^【留言板】/.test(tt)) { cur = { key: 'msg', label: '留言板', body: [] }; items.push(cur); continue; } if (cur) cur.body.push(l); else top.push(l); }
    const sel = selOf(id, items.length ? items[0].key : '');
    const it = items.find(x => x.key === sel) || items[0] || { label: '', body: [] };
    const side = '<div class="zx-brand">' + top.map(l => '<div>' + l + '</div>').join('') + '</div><div class="spl-h">文章</div>' + items.map(x => spItem(x.key === it.key, esc(x.label), '', 'data-act="sel:' + id + ':' + x.key + '"')).join('');
    return '<div class="site site-archive">' + siteHead(id, 'archive') + splitHTML('zx2', side, '<h3 class="zx-t">' + esc(it.label) + '</h3>' + it.body.map(l => '<p>' + l + '</p>').join('') + linksFoot(r.extra)) + '</div>';
  }
  const SPLITPAGES = { B0: blogFront, B2: blogFront, BAP: blogAdmin, BRL: blogAdmin, BRX: blogAdmin, BRM: blogAdmin, BRQ: blogAdmin, BRQ2: blogAdmin, BRS1: blogAdmin, BRS2: blogAdmin, BRS3: blogAdmin, CB: cbPage, CBY: cbPage, CBYH: cbPage, ZXW: zxPage };
  /* 员工系统里用全角空格分栏的几行（签到表、稿纸收存）排成表格，其余照常排版 */
  function fmtWithTables(lines, th) {
    const parts = []; let buf = [], tbl = null;
    const isRow = l => { const t = strip(l).trim(); return (t.match(/　/g) || []).length >= 2 || t === '……'; };
    const flushBuf = () => { if (buf.length) { parts.push(fmt(buf.join('\n'), th)); buf = []; } };
    const flushTbl = () => {
      if (!tbl) return;
      const rows = tbl.map(l => l.trim().split('　').filter(x => x !== ''));
      const head = !/\d/.test(strip(rows[0][0] || ''));
      const w = Math.max(...rows.map(r => r.length));
      parts.push('<table class="qc-tbl cs-tbl">' + rows.map((r, i) => '<tr>' + Array.from({ length: w }, (_, j) => { const tag = head && i === 0 ? 'th' : 'td'; return '<' + tag + '>' + (r[j] || '') + '</' + tag + '>'; }).join('') + '</tr>').join('') + '</table>');
      tbl = null;
    };
    for (const raw of lines) { if (raw.trim() && isRow(raw)) { flushBuf(); (tbl = tbl || []).push(raw); } else { flushTbl(); buf.push(raw); } }
    flushTbl(); flushBuf();
    return parts.join('');
  }
  /* 系统类页面：按【栏目】分成左边菜单、右边内容（员工系统、警务通工作台） */
  function secSplit(id, html, th) {
    const head = [], secs = []; let cur = null;
    for (const raw of html.split('\n')) { const l = raw.trim(); const tt = strip(l); const m = /^【([^】]{1,16})】(.*)$/.exec(tt); if (m) { cur = { t: m[1], meta: m[2].trim(), body: m[2].trim() ? [l.replace(/^【[^】]*】/, '')] : [] }; secs.push(cur); continue; } if (cur) cur.body.push(raw); else if (l) head.push(l); }
    const sel = Math.max(0, Math.min(selOf(id, 0), secs.length - 1));
    const x = secs[sel] || { t: '', body: [] };
    const side = secs.map((y, i) => spItem(i === sel, esc(y.t), '', 'data-act="sel:' + id + ':' + i + '"')).join('');
    let main = '<h3 class="sec-t">' + esc(x.t) + '</h3>' + (th === 'clinicsys' ? fmtWithTables(x.body, th) : fmt(x.body.join('\n'), th));
    if (/车辆查询/.test(x.t)) main += locksHTML(id);
    return { head, side, main, hasLockSec: secs.some(y => /车辆查询/.test(y.t)), sec: x, secs };
  }
  /* V3.82：内部系统（警务通工作台、知文心理员工系统）——自己的系统外壳（不套官网页头页脚）、账号卡、左侧菜单，内容按类型排版：审批单、配对卡、时间线、对话、便签、表格；文字不改 */
  const SYS_SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l8 3v6.1c0 5-3.4 9.2-8 10.9-4.6-1.7-8-5.9-8-10.9V5.2z" fill="#fff"/><path d="M12 7.3l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="#0f3b66"/></svg>';
  const SYSKIN = { jwt: { cls: 'sys-jw', logo: SYS_SHIELD, name: '警务通 2.0', sub: '澜城市公安局 · 内部办公', nav: '工作台' }, clinicsys: { cls: 'sys-zw', logo: '<span class="sys-leaf">' + CK_LEAF + '</span>', name: '知文心理 · 员工系统', sub: '内部使用 · 请勿外传', nav: '菜单' } };
  const SYS_TIME = /^(\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}|\d{2}-\d{2} \d{1,2}:\d{2}|\d{1,2}:\d{2})　/;
  function sysWho(id, head) {
    let title = '', who = '', chips = [], rows = [], steps = [], alert = '';
    for (const l of head.map(x => x.trim()).filter(Boolean)) { const st = strip(l);
      if (!title && !/：/.test(st) && !/警号|^账号/.test(st)) { title = st.replace(/^警务通\s*·\s*/, '').replace(/^员工系统\s*/, ''); continue; }
      if (/^入警：/.test(st)) { steps = st.split(/\s*｜\s*/); continue; }
      if (/^安全提醒：/.test(st)) { alert = l; continue; }
      if (!who && /警号/.test(st)) { const p = st.split(/　+/); who = p[0]; chips = p.slice(1); continue; }
      if (!who && /^账号\s/.test(st)) { const p = st.split(/　+/); who = p[1] || p[0]; chips = [p[0]]; continue; }
      if (/｜/.test(st)) { for (const seg of st.split('｜')) { const m = /^([^：]{1,8})：(.*)$/.exec(seg.trim()); if (m) { if (!who && /账号/.test(m[1])) { who = m[2].replace(/^[A-Z]\d+\s*/, ''); chips.push(m[2].split(/\s+/)[0]); } else rows.push([m[1], m[2]]); } else rows.push(['', seg.trim()]); } continue; }
      const m = /^([^：]{1,8})：(.*)$/.exec(st); if (m) rows.push([m[1], m[2]]); else rows.push(['', st]);
    }
    if (!title) { const nm = String((N[id] || {}).name || ''); title = ((/（([^）]+)）/.exec(nm) || [])[1] || nm.split('·').pop()).trim(); }
    const av = (who.match(/[\u4e00-\u9fa5]/) || ['?'])[0];
    const html = '<section class="sys-prof"><div class="sys-prof-top"><span class="sys-av">' + esc(av) + '</span><div><div class="sys-who">' + esc(who) + (title ? '<small>' + esc(title) + '</small>' : '') + '</div>' + (chips.length ? '<div class="sys-chips">' + chips.map(c => '<span>' + esc(c) + '</span>').join('') + '</div>' : '') + '</div></div>' +
      (steps.length ? '<ol class="sys-steps">' + steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' : '') +
      (rows.length ? '<div class="sys-rows">' + rows.map(([k, v]) => '<span class="k">' + esc(k) + '</span><span>' + esc(v) + '</span>').join('') + '</div>' : '') +
      (alert ? '<div class="sys-alert">' + alert + '</div>' : '') + '</section>';
    return { who, av, html };
  }
  function sysSec(sec, th) {
    const x = sec || { t: '', meta: '', body: [] }; let body = x.body.slice();
    if (x.meta && body.length && strip(body[0]).trim() === x.meta) body = body.slice(1);
    const L = body.map(l => l.trim()).filter(Boolean); const S = L.map(l => strip(l));
    const kv = (l, hl) => { const m = /^([^：<]{1,8})：([\s\S]*)$/.exec(l); return m ? '<div class="sys-kv' + (hl ? ' sys-kv-hl' : '') + '"><span>' + m[1] + '</span><div>' + m[2] + '</div></div>' : '<p class="sys-p">' + l + '</p>'; };
    let h;
    if (/审批/.test(x.t)) {
      const cards = []; let c = null;
      L.forEach((l, i) => { const m = /^(.+?)　申请人：(.+?)　(\d{1,2}-\d{1,2} \d{1,2}:\d{2})$/.exec(S[i]); if (m) { c = { t: m[1], who: m[2], time: m[3], rows: [] }; cards.push(c); } else if (c) c.rows.push(l); else cards.push({ raw: l }); });
      h = cards.map(cd => cd.raw ? '<p class="sys-p">' + cd.raw + '</p>' : '<div class="sys-card"><div class="sys-card-h"><b>' + esc(cd.t) + '</b><span>申请人：' + esc(cd.who) + '</span><i>' + esc(cd.time) + '</i></div>' + cd.rows.map(r => { const m = /^处理：(暂缓|退回|同意|批准|不批|驳回)([\s\S]*)$/.exec(r); if (m) { const k = /同意|批准/.test(m[1]) ? 'ok' : m[1] === '暂缓' ? 'wait' : 'no'; return '<div class="sys-kv"><span>处理</span><div><em class="sys-badge b-' + k + '">' + m[1] + '</em>' + m[2].replace(/^[。，、]\s*/, '') + '</div></div>'; } return kv(r); }).join('') + '</div>').join('');
    } else if (/配对/.test(x.t)) {
      const gs = []; let g = null;
      L.forEach((l, i) => { const m = /^(\d{4})｜(.+)$/.exec(S[i]); if (m) { g = { id: m[1], meta: m[2], rows: [] }; gs.push(g); } else if (g) g.rows.push(l); else gs.push({ raw: l }); });
      h = gs.map(gg => gg.raw ? '<p class="sys-p">' + gg.raw + '</p>' : '<div class="sys-card"><div class="sys-card-h"><b class="sys-id">' + gg.id + '</b><span>' + esc(gg.meta) + '</span></div>' + gg.rows.map(r => kv(r, /^(结果|备注|状态)：/.test(strip(r)))).join('') + '</div>').join('');
    } else if (/便签|备忘/.test(x.t)) {
      h = '<div class="sys-note">' + L.map(l => '<p>' + l + '</p>').join('') + '</div>';
    } else if (S.length && S.every(st => SYS_TIME.test(st))) {
      h = '<div class="sys-tl">' + L.map((l, i) => { const t = SYS_TIME.exec(S[i])[1]; let rest = l.replace(/^[^　]*　/, ''); rest = rest.replace(/^([^：<]{1,6})：/, '<b class="sys-say">$1</b>'); return '<div class="sys-tl-r"><time>' + esc(t) + '</time><div>' + rest + '</div></div>'; }).join('') + '</div>';
    } else if (S.length && S.every(st => /^[^：“]{1,8}：“/.test(st))) {
      h = '<div class="sys-dlg">' + L.map(l => { const m = /^([^：<]{1,8})：([\s\S]*)$/.exec(l); return m ? '<div class="sys-dlg-r"><b>' + m[1] + '</b><q>' + m[2] + '</q></div>' : '<p class="sys-p">' + l + '</p>'; }).join('') + '</div>';
    } else if (/摘要/.test(x.t)) {
      h = L.map(l => { const i = l.indexOf('　'); return i > 0 ? '<div class="sys-rec"><span class="sys-chip">' + l.slice(0, i) + '</span><div>' + l.slice(i + 1) + '</div></div>' : '<p class="sys-p">' + l + '</p>'; }).join('');
    } else if (/设置/.test(x.t)) {
      h = L.map(l => l.split(/　+/).map(y => kv(y)).join('')).join('');
    } else h = th === 'clinicsys' ? fmtWithTables(body, th) : fmt(body.join('\n'), th);
    return '<div class="sys-sec-h"><h3>' + esc(x.t) + '</h3>' + (x.meta ? '<span class="sys-meta">' + esc(x.meta) + '</span>' : '') + '</div>' + h;
  }
  function sysPage(id, th) {
    const t = D.text[id]; const r = richText(id, t ? t.text : '');
    const o = secSplit(id, r.html, th); const sk = SYSKIN[th]; const me = sysWho(id, o.head);
    const sw = /data-go="([^"]+)"/.exec(switchHTML(id) || '');
    const bar = '<header class="sys-bar"><div class="sys-brand">' + sk.logo + '<b>' + sk.name + '</b><span>' + sk.sub + '</span></div><div class="sys-acct"><span class="sys-av sm">' + esc(me.av) + '</span><span class="sys-acct-n">' + esc(me.who) + '</span>' + (sw ? '<a class="sys-out" data-go="' + sw[1] + '">切换账号 / 退出登录</a>' : '') + '</div></header>';
    let main = sysSec(o.sec, th);
    if (o.sec && /车辆查询/.test(o.sec.t)) main += locksHTML(id);
    if (th === 'jwt' && !o.hasLockSec) main += locksHTML(id);
    main += linksFoot(r.extra);
    const inner = me.html + '<section class="sys-panel">' + main + '</section>';
    return '<div class="sysapp ' + sk.cls + '">' + bar + '<div class="sys-body"><aside class="sys-nav"><div class="sys-nav-h">' + sk.nav + '</div>' + o.side + '</aside><div class="sys-main">' + (id === 'CSS' ? '<div class="nobold">' + inner + '</div>' : inner) + '</div></div></div>';
  }
  function staffPage(id) { return sysPage(id, 'clinicsys'); }
  function jwtPage(id) { return sysPage(id, 'jwt'); }
  SPLITPAGES.CSR = staffPage; SPLITPAGES.CSS = staffPage; SPLITPAGES.JW2 = jwtPage; SPLITPAGES.JW3 = jwtPage;


  function clinicPage(id) {
    const n = N[id]; const t = D.text[id]; const r = richText(id, t ? t.text : (n.notes || ''));
    const tail = linksFoot(r.extra) + locksHTML(id) + switchHTML(id);
    if (id === 'C0') { const hh = ckHome(id, r); const inHome = new Set([...hh.matchAll(/data-go="([^"]+)"/g)].map(m => m[1])); return ckWrap(id, hh + linksFoot((r.extra || []).filter(k => !inHome.has(k))) + locksHTML(id) + switchHTML(id), 'clinic_home'); }
    if (id === 'CT') return ckWrap(id, ckTeam(r) + tail, 'clinic_team');
    if (id === 'CI' || /^ART/.test(id)) return ckWrap(id, ckArticle(id, r) + tail, 'plain', ckSide());
    if (id === 'CBL') return ckWrap(id, '<div class="ck-lpanel">' + CK_LEAF + '<h3>来访者中心</h3><p>预约、测评与写作练习，都在这里。</p><ul><li>' + ckic('cal') + '查看与管理预约</li><li>' + ckic('chart') + '量表测评记录</li><li>' + ckic('pen') + '写作练习与批语</li></ul><small>' + ckic('shield') + '你的信息仅你本人与主责咨询师可见</small></div>' + formHTML(id) + '<p class="ck-fine">登录遇到问题，请在营业时间致电前台。</p>', 'cblogin');
    if (id === 'CSL') return ckWrap(id, '<div class="qc-login"><div class="ck-slogo">' + CK_LEAF + '<span>内部系统</span></div>' + formHTML(id) + '</div>', 'stafflogin');
    const portal = /^(CB|CBY|CBYH)$/.test(id);
    return ckWrap(id, '<h2>' + (portal ? '来访者中心' : '员工系统') + '</h2><div class="' + (portal ? 'cb-card ck-portal' : 'ck-staffdoc') + '">' + fmt(r.html, 'clinicsys') + '</div>' + tail, portal ? 'clinic_client' : 'staff');
  }


  /* ===== Outlook（真正 Outlook 网页版的三栏：文件夹、邮件列表、阅读窗格） ===== */
  /* 邮件里的附件："附件：文件名（说明）"一行显示成附件卡片；图片附件带预览，点开看大图 */
  const ATTACH_IMG = { 'MY:剪除方案.jpg': 'img/photos/my_plan.jpg' };
  function mailBodyHTML(pid, body) {
    const atts = []; const keep = [];
    for (const l of String(body).split('\n')) { const m = /^附件：(\S+?\.(?:jpg|png|pdf))(?:（(.*)）)?\s*$/.exec(strip(l).trim()); if (m) atts.push(m); else keep.push(l); }
    return fmt(keep.join('\n'), 'mail') + atts.map(m => { const src = ATTACH_IMG[pid + ':' + m[1]]; return '<div class="ol-att">' + (src ? '<img src="' + src + '" alt="' + esc(m[2] || m[1]) + '" data-zoom="' + src + '">' : '') + '<div class="ol-attn">📎 ' + esc(m[1]) + (src ? '<small>点图片查看大图</small>' : '') + '</div></div>'; }).join('');
  }
  function outlookHTML(id, r) {
    const extra = (r.extra || []).filter(k => k !== 'WBS');
    const locks = (OUT[id] || []).filter(e => e[2] === '输' && C.locks[ek(e)]);
    const delLocks = locks.filter(e => /已删除/.test(C.locks[ek(e)].label));
    const mailLocks = locks.filter(e => !delLocks.includes(e) && ek(e) !== 'M1>M1d');
    const tail = linksFoot(extra) + mailLocks.map(e => lockBox(e)).join('');
    const want = extra.flatMap(k => (C.anchors[k] || []).concat(String(C.linkLabel[k] || '').split(/[·｜\s]+/))).concat(mailLocks.flatMap(e => String(C.locks[ek(e)].label).replace(/（.*?）/g, '').split(/[：:·｜\s]+/))).filter(w => w && w.length >= 3);
    const blocks = r.html.split(/\n{2,}/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(b => b.length);
    let acct = [];
    if (blocks.length && /^(收件箱|Outlook)/.test(strip(blocks[0][0]))) acct = blocks.shift();
    const acctTxt = strip(acct.join(' '));
    const email = (/[\w.\-]+@[\w.\-]+\.[a-z]+/i.exec(acctTxt) || /[\w.\-]+@[\w.\-]+\.[a-z]+/i.exec(strip(r.html)) || [''])[0];
    const cnt = k => { const m = new RegExp(k + '[（(](\\d+)[）)]').exec(acctTxt); return m ? m[1] : ''; };
    const folderOn = /草稿[（(][1-9]/.test(acctTxt) && /收件箱[（(]0[）)]/.test(acctTxt) ? '草稿' : '收件箱';
    let items = blocks.map(b => {
      const h0 = strip(b[0]); const m = /^(\d{4}-\d{2}-\d{2})\s*(\d{1,2}:\d{2})?\s*(.*)$/.exec(h0);
      if (!m) return { plain: true, subj: strip(b[0]).slice(0, 30), from: '', date: '', time: '', body: b.join('\n'), head: '' };
      const fromRaw = b[0].replace(/^\s*\d{4}-\d{2}-\d{2}\s*(\d{1,2}:\d{2})?\s*/, '');
      const fromName = strip(fromRaw).replace(/<[^>]*>|&lt;.*?&gt;/g, '').replace(/\s*[<＜].*$/, '').trim() || '（无名称）';
      const s1 = strip(b[1] || ''); const isSubj = s1 && (s1.length <= 28 || (/📎/.test(s1) && s1.length <= 60)) && !/[。！？，；]$/.test(s1);
      /* V3.20：正文里一行〔已删除 · ……〕＝这封在"已删除邮件"里 */
      const bodyLines = isSubj ? b.slice(2) : b.slice(1); const delLine = bodyLines.find(x => /^〔已删除/.test(strip(x)));
      return { plain: false, draft: /草稿|收件人：未填/.test(strip(fromRaw)), deleted: !!delLine, delInfo: delLine ? strip(delLine).replace(/^〔已删除\s*·?\s*/, '').replace(/〕$/, '') : '', date: m[1], time: m[2] || '', from: fromName, fromRaw, subj: isSubj ? b[1] : '（无主题）', body: bodyLines.filter(x => x !== delLine).join('\n') };
    });
    if (folderOn === '草稿') items.forEach(m => { m.draft = true; });
    items.forEach(m => { m.folder = folderOn === '已删除邮件' ? '已删除邮件' : m.deleted ? '已删除邮件' : m.plain ? '收件箱' : m.draft ? '草稿' : /^我($|[（(\s])/.test(m.from) ? '已发送' : '收件箱'; });
    /* V3.46：那封定时邮件发出去以后，从草稿挪到已发送（我 · 11-13 发出的时间 · 收件人许禾；陶雨） */
    if (id === 'M1' && S.m1dSent) items.forEach(m => { if (!m.plain && /〔受保护的邮件〕/.test(strip(m.body))) { m.draft = false; m.folder = '已发送'; m.from = '我'; m.date = '2026-11-13'; m.time = S.m1dSent; m.letter = true; } });
    /* V2.21：那封信密送了园丁——发出去以后，园丁信箱收件箱最上面多一封（正文就是那封信，去掉信头几行；收件人显示许禾；陶雨；一开始未读） */
    if (id === 'GM' && S.m1dSent && D.text.M1d) items.unshift({ plain: false, draft: false, deleted: false, date: '2026-11-13', time: S.m1dSent, from: 'r.xia.7316@outmail.lc', fromRaw: 'r.xia.7316@outmail.lc', subj: '如果我没回来', body: '', gotLetter: true, folder: '收件箱' });
    const ALLM = items.slice();
    const fCount = f => ALLM.filter(m => m.folder === f && !m.plain).length;
    const curF = (S.mailFolder || {})[id] || (folderOn === '已删除邮件' ? '已删除邮件' : fCount('收件箱') ? '收件箱' : fCount('草稿') ? '草稿' : '收件箱');
    const all = items; items = all.filter(m => m.folder === curF);
    const selKey = id + '|' + curF;
    if (id === 'M1' && S.m1dFocus && curF === '已发送') { const i = items.findIndex(x => x.letter); if (i >= 0) (S.mailSel = S.mailSel || {})[selKey] = i; S.m1dFocus = 0; }   /* 刚发出去：停在已发送里这封 */
    const sel = items.length ? Math.min(((S.mailSel || {})[selKey]) || 0, items.length - 1) : 0;
    const hasW = m => want.some(w => strip(m.body + ' ' + m.subj).includes(w));
    const lockAt = (() => { let i = items.findIndex(m => hasW(m) && /📎|附件|\.pdf|\.zip/.test(strip(m.body + ' ' + m.subj))); if (i < 0) i = items.findIndex(hasW); return i >= 0 ? i : 0; })();
    const ini = s => esc((strip(s).replace(/^[^A-Za-z\u4e00-\u9fa5]+/, '') || '?').slice(0, 1).toUpperCase());
    /* V2.18：园丁信箱的草稿——两个人在同一封里轮流往下写。正文里一行〔W｜三月二十日　零点〕起一段，按人排版（W 楷体深蓝灰、Q 默认字），段尾补落款字母；发件人"Q、W"＝两个头像叠在一起 */
    const SEGRE = /^〔([A-Z])｜([^〕]*)〕$/;
    const segsOf = body => { const out = []; let cur = null; for (const l of String(body).split('\n')) { const g = SEGRE.exec(strip(l).trim()); if (g) { cur = { who: g[1], date: g[2], lines: [] }; out.push(cur); } else if (cur) cur.lines.push(l); } return out; };
    const isThread = mm => !!mm && !mm.plain && /(^|\n)\s*〔[A-Z]｜/.test(String(mm.body));
    const avHTML = (nm, big) => { const d2 = /^([A-Z])、([A-Z])/.exec(strip(nm || '')); if (d2) return '<span class="ol-av duo' + (big ? ' big' : '') + '">' + [d2[1], d2[2]].map(L => '<span style="background:' + avColor(L + '（草稿，未发送）') + '">' + L + '</span>').join('') + '</span>'; return '<span class="ol-av' + (big ? ' big' : '') + '" style="background:' + avColor(nm) + '">' + ini(nm) + '</span>'; };
    const mailKey = mm => id + '|' + (mm.date || '') + ' ' + (mm.time || '');   /* 一封信的记号：邮箱＋日期时间 */
    const UNREAD = new Set((C.mailUnread || {})[id] || []);   /* V3.73：主人最后一次看邮箱以后才到的信，一开始是未读；点开就变成已读（记在存档里） */
    const isUnread = mm => !mm.plain && mm.folder === '收件箱' && (UNREAD.has((mm.date || '') + ' ' + (mm.time || '')) || mm.gotLetter) && !(S.mailRead || {})[mailKey(mm)];
    const letterText = () => D.text.M1d ? D.text.M1d.text.split('\n').filter(x => !/^(收件人|密送|主题|定时发送)：/.test(strip(x))).join('\n').replace(/^\n+/, '') : '';   /* 那封信去掉信头几行 */
    const prevOf = mm => mm.gotLetter ? letterText().replace(/\n/g, ' ') : (id === 'M1' && /〔受保护的邮件〕/.test(strip(mm.body))) ? (S.solved['M1>M1d'] && D.text.M1d ? letterText().replace(/\n/g, ' ') : '🔒 受保护的邮件') : mm.body;
    const list = (curF === '已删除邮件' && ALLM.some(x => x.deleted) ? '<div class="ol-delhint">已删除邮件里的邮件会在 30 天后自动清空。</div>' : '') + items.map((m, i) => '<div class="ol-item' + (i === sel ? ' on' : '') + (isUnread(m) ? ' unread' : '') + '" data-act="mailsel:' + selKey + ':' + i + ':' + encodeURIComponent(mailKey(m)) + '">' + avHTML(m.from || m.subj, false) + '<div class="ol-it"><div class="ol-r1"><b>' + (m.from || '（草稿）') + '</b><i>' + esc(m.date ? m.date.slice(5) + (m.time ? ' ' + m.time : '') : '') + '</i></div><div class="ol-sub">' + (m.draft ? '<span class="ol-draft">[草稿]</span>' : '') + m.subj + '</div><div class="ol-pre">' + esc(strip(prevOf(m)).replace(/〔[A-Z]｜[^〕]*〕/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 46)) + '</div></div></div>').join('');
    const m = items[sel] || { plain: true, subj: '', from: '', date: '', time: '', body: '' };
    function mailBody(mm) {
      if (mm.gotLetter) { const rr = richText('M1d', letterText()); return mailBodyHTML('GM', rr.html); }   /* V2.21：园丁收到的那封信 */
      if (id === 'M1' && /〔受保护的邮件〕/.test(strip(mm.body))) {
        if (S.solved['M1>M1d']) { const t = D.text.M1d; const rr = richText('M1d', t ? t.text : ''); return mailBodyHTML('M1', rr.html) + (mm.letter ? '' : '<div class="ol-sendbar">' + (MAILFIX() ? '<span class="btn ol-send" data-act="m1dsend">发送</span><small>定时发送没有成功，这封信还在草稿箱里。</small>' : '<span class="btn ol-send off">发送</span><small>服务暂时不可用，暂时无法发送。</small>') + '</div>'); }
        const e = (OUT.M1 || []).find(x => x[1] === 'M1d'); return '<div class="ol-fail"><p>这是一封受保护的邮件，发件人为它设置了密码。</p></div>' + (e ? lockBox(e) : '');
      }
      if (isThread(mm)) return segsOf(mm.body).map(g => '<div class="dseg dseg-' + g.who.toLowerCase() + '"><p class="dseg-d">' + esc(g.date) + '</p>' + fmt(g.lines.join('\n'), 'mail') + '<p class="dseg-sig">' + g.who + '</p></div>').join('');
      return mailBodyHTML(id, mm.body);
    }
    const read = !items.length ? '<div class="ol-read ol-none"><p class="muted">这个文件夹里没有邮件。</p></div>' : '<div class="ol-read">' + (PT() ? '<div class="ol-back" data-act="olback:' + selKey + '">‹ 返回</div>' : '') + '<h2 class="ol-subj">' + m.subj + '</h2>' + (m.plain ? '' : '<div class="ol-from">' + avHTML(m.from, true) + '<div><div><b>' + m.from + '</b> ' + (a => '<span class="ol-addr"' + (/＊/.test(a) ? ' title="发件人开启了地址隐私保护"' : '') + '>' + a + '</span>')((/&lt;.*?&gt;/.exec(m.fromRaw) || [''])[0]) + '</div><div class="ol-meta">' + (isThread(m) ? '最后编辑：' : '') + esc(m.date + (m.time ? ' ' + m.time : '')) + '　收件人：' + esc(m.letter || m.gotLetter ? '许禾；陶雨' : m.folder === '已发送' ? '园丁 <the.g＊＊＊＊＊＊＊@outmail.lc>' : m.draft ? (/〔受保护的邮件〕/.test(strip(m.body)) ? '许禾；陶雨' : '（未填写）') : (email || '我')) + '</div></div></div>') + (isThread(m) && new Set(segsOf(m.body).map(g => g.who)).size > 1 ? '<div class="ol-coedit">ⓘ 这封草稿在另一台设备上也编辑过。</div>' : '') + (m.deleted ? '<div class="ol-delnote">🗑 已删除 · ' + esc(m.delInfo) + '</div>' : '') + '<div class="ol-body doc doc-mail">' + mailBody(m) + '</div>' + (sel === lockAt ? tail : '') + '</div>';
    const folders = [['收件箱', String(fCount('收件箱') || '')], ['草稿', String(fCount('草稿') || '')], ['已发送', String(fCount('已发送') || '')], ['已删除邮件', folderOn === '已删除邮件' || fCount('已删除邮件') ? String(fCount('已删除邮件')) : cnt('已删除邮件')], ['存档', ''], ['垃圾邮件', '']];
    return '<div class="ol' + (PT() ? (!items.length ? ' pt-list pt-empty' : OLREAD[selKey] ? ' pt-read' : ' pt-list') : '') + '"><div class="ol-top"><span class="ol-waffle">⋮⋮⋮</span><b>Outlook</b><div class="ol-search">🔍　搜索</div><span class="ol-tools">📅　🔔　⚙　❔</span><span class="ol-mew"><span class="ol-me" data-act="olme" title="账户管理器" style="background:' + avColor(email) + '">' + ini(email) + '</span>' + ((S.ui || {}).olme ? '<div class="ol-mecard"><div class="ol-mc-top"><span>outmail.lc</span>' + (IN[id] && IN[id][2] === '输' && C.forms[IN[id][0]] ? '<a data-go="' + IN[id][0] + '">退出登录</a>' : '') + '</div><div class="ol-mc-body"><span class="ol-me big" style="background:' + avColor(email) + '">' + ini(email) + '</span><div><b>' + esc(email) + '</b><div class="ol-mc-sub">outmail.lc 个人账户</div></div></div></div>' : '') + '</span></div>' +   /* V3.99z：头像能点，弹出账户卡片，"退出登录"回到登录页 */
      '<div class="ol-cmd"><span class="ol-newbtn' + (MAILFIX() ? '' : ' off') + '"' + (MAILFIX() ? '' : ' title="暂时无法发送"') + '>✉ 新邮件</span><span>删除</span><span>存档</span><span>移动到</span><span>标记为已读</span></div>' +
      '<div class="ol-svc ' + (MAILFIX() ? 'ok' : 'warn') + '">' + (MAILFIX() ? '✓ 发送功能已恢复。' : '⚠ 受全球服务故障影响，暂时无法发送邮件；收件和草稿不受影响，我们正在修复。') + '</div>' +
      '<div class="ol-mainrow"><div class="ol-rail"><span class="on">✉</span><span>📅</span><span>👥</span><span>☑</span></div>' +
      '<div class="ol-folders"><div class="ol-acct">' + esc(email) + '</div>' + folders.map(([f, c]) => '<div class="ol-f' + (f === curF ? ' on' : '') + '" data-act="mailfolder:' + id + ':' + f + '"><span>' + f + '</span>' + (c && c !== '0' ? '<i>' + c + '</i>' : '') + '</div>').join('') + '<div class="ol-f-extra">' + delLocks.map(e => lockBox(e)).join('') + '</div></div>' +
      '<div class="ol-list"><div class="ol-tabs"><span class="on">重点</span><span>其他</span><span class="ol-filter">筛选 ▾</span></div>' + (items.length ? list : '<div class="ol-empty muted">这里什么也没有</div>') + '</div>' +
      '<div class="ol-reader">' + read + '</div></div></div>' + (sel !== lockAt && tail ? '<div class="ol-hint">（附件或加密内容在左侧列表的另一封邮件里）</div>' : '');
  }


  /* ===== 澜城市公安局官网（照《柳林雨夜旧案》里政府网站的样子） ===== */
  const GOV_IDS = new Set(['GA0']);
  /* ===== 宁川新闻网（海外存档）：2005—2012 年县级新闻网站——存档条、红色报头、蓝色导航、面包屑、正文＋右侧热点；相关新闻只列标题，点进去看 ===== */
  /* 三页都是 pastweb.lc 在 2013-05-12 那次抓取存下的（旧闻页的"相关新闻"是网站按关键词实时列的，所以 2005 年的页面上有 2012 年那篇） */
  const NC_ARC = '20130512', NC_DAY = '2013年5月12日　星期日';
  const NC = {
    ZDN: { url: 'news.ningchuan.lc/2005-03/22/content_1873.htm', sec: '社会民生' },
    YWB: { url: 'news.ningchuan.lc/2005-03/28/content_1921.htm', sec: '社会民生' },
    HQ12: { url: 'news.ningchuan.lc/2012-08/16/content_48213.htm', sec: '宁川要闻' }
  };
  const NC_HOT = ['我县 2013 年春季征兵工作启动', '白鹭渡至县城公路改造工程完工通车', '县人民医院新住院大楼投入使用', '防溺水安全教育走进全县中小学', '我县春笋上市　价格同比上涨一成'];
  function ncPage(id) {
    const t = D.text[id]; const r = richText(id, t ? t.text : '');
    const o = NC[id] || { url: id.toLowerCase(), sec: '社会民生' };
    const ls = r.html.split('\n');
    const meta = /^宁川新闻网　(.+?)　来源：(.+?)　(.+)$/.exec(strip(ls[1] || '')) || [];
    let k = 2; while (k < ls.length && !ls[k].trim()) k++;
    const title = ls[k] || ''; k++;
    const body = [], rel = []; let inRel = false;
    for (; k < ls.length; k++) { const l = ls[k].trim(); if (!l) continue; if (strip(l) === '相关新闻') { inRel = true; continue; } if (inRel && /^·/.test(strip(l))) { rel.push(l.replace(/^·\s*/, '')); continue; } body.push(l); }
    const relHTML = rel.length ? '<div class="nc-rel"><h4>相关新闻</h4><ul>' + rel.map(x => { const m = /^(\d{4}-\d{2}-\d{2})　([\s\S]*)$/.exec(x); return m ? '<li><span class="t">' + m[2] + '</span><span class="d">' + m[1] + '</span></li>' : '<li><span class="t">' + x + '</span></li>'; }).join('') + '</ul></div>' : '';
    const back = id !== 'ZDN' && canOpen('ZDN') ? '<p class="nc-back"><a class="lk" data-go="ZDN">‹ 返回《窑湾村一男子煤气中毒身亡》</a></p>' : '';
    const nav = ['首页', '宁川要闻', '乡镇动态', '社会民生', '法治在线', '专题报道', '图片新闻', '视频'];
    const hot = NC_HOT.map((h, i) => '<li title="这一页没有存档"><em>' + (i + 1) + '</em>' + esc(h) + '</li>').join('');
    return '<div class="ncs">' +
      '<div class="nc-arc">📼 <b>网页时光机</b>　pastweb.lc 存档于 ' + NC_ARC.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') + '　·　原站 news.ningchuan.lc 已停止服务，图片和大部分链接没有存下来</div>' +
      '<div class="nc-top"><div class="nc-logo"><b>宁川新闻网</b><span>NEWS.NINGCHUAN.LC</span></div><div class="nc-sub">中共宁川县委宣传部主办<br>宁川县新闻中心承办</div><div class="nc-day">' + esc(NC_DAY) + '</div></div>' +
      '<div class="nc-nav">' + nav.map(n => '<span' + (n === o.sec ? ' class="on"' : '') + '>' + n + '</span>').join('') + '</div>' +
      '<div class="nc-crumb">您现在的位置：首页 &gt; ' + esc(o.sec) + ' &gt; 正文</div>' +
      '<div class="nc-main"><div class="nc-art"><h1>' + title + '</h1>' +
      '<div class="nc-meta">' + esc(meta[1] || '') + '　来源：' + esc(meta[2] || '宁川新闻网') + '　' + esc(meta[3] || '') + '　【字号：<span>大</span> <span>中</span> <span>小</span>】【打印本页】【关闭窗口】</div>' +
      '<div class="nc-body">' + body.map(x => '<p>' + x + '</p>').join('') + '</div>' + relHTML + back + linksFoot(r.extra) + '</div>' +
      '<div class="nc-side"><div class="nc-box"><h4>热点新闻</h4><ol>' + hot + '</ol></div><div class="nc-box nc-ad"><b>宁川冬笋</b><span>山里来的鲜</span></div></div></div>' +
      '<div class="nc-foot">宁川新闻网 版权所有　未经书面授权不得转载　｜　主办：中共宁川县委宣传部　承办：宁川县新闻中心　｜　ICP备 05012345 号</div></div>';
  }
  function govWrap(inner, crumb) {
    const home = canOpen('GA0') ? ' data-go="GA0"' : '';
    const nav = ['首页', '警务公开', '警情通报', '办事服务', '互动交流', '网上报警'];
    return '<div class="gvs"><div class="gov-top"><div class="gov-emb"><span>★</span></div><div><div class="gov-name">澜城市公安局</div><div class="gov-en">LANCHENG MUNICIPAL PUBLIC SECURITY BUREAU</div></div><div class="gov-q">🔍 站内搜索</div></div>' +
      '<div class="gov-nav">' + nav.map((n, i) => '<span' + (i === 0 ? home + ' class="on"' : '') + '>' + n + '</span>').join('') + '</div>' +
      '<div class="gov-main">' + (crumb ? '<div class="gov-crumb">当前位置：' + crumb + '</div>' : '') + inner + '</div>' +
      '<div class="gov-foot">主办：澜城市公安局　承办：澜城市公安局科技信息化处　地址：澜城市人民路 9 号　紧急报警请拨 110<br>网站标识码 3307000051　浙公网安备 33070002000101 号　浙ICP备 05012345 号</div></div>';
  }
  function govPage(id) {
    const t = D.text[id]; const r = richText(id, t ? t.text : (N[id].notes || ''));
    const tail = linksFoot(r.extra) + locksHTML(id) + switchHTML(id);
    if (id !== 'GA0') {
      const title = (t && t.title) || cleanTitle(id);
      return govWrap('<h2 class="gov-h">' + esc(title) + '</h2><div class="gov-meta">发布时间：2026-11-12　来源：城北分局　字号：<span>大</span> <span>中</span> <span>小</span></div><div class="gov-art">' + fmt(r.html, 'gov') + '</div>' + tail, '首页 > 警情通报 > 正文');
    }
    const lines = r.html.split('\n').map(x => x.trim()).filter(Boolean);
    const navLine = lines.find(l => (strip(l).match(/｜/g) || []).length >= 2) || '';
    const jwt = (/<a [^>]*data-go="JWL"[^>]*>.*?<\/a>/.exec(navLine) || [''])[0];
    const secs = []; let cur = null;
    for (const l of lines) {
      if (l === navLine) continue;
      const m = /^【([^】]{1,10})】(.*)$/.exec(strip(l)) ? /^【([^】]{1,10})】(.*)$/.exec(l) : null;
      if (m) { cur = { t: m[1], first: m[2].trim(), ls: [] }; secs.push(cur); continue; }
      if (cur) cur.ls.push(l);
    }
    const sec = k => secs.find(x => x.t.includes(k)) || { t: k, first: '', ls: [] };
    const yw = sec('要闻'), tz = sec('通知'), jq = sec('警情');
    const lead = yw.ls.length ? '<div class="gov-lead"><div class="gov-pic"><span>警</span></div><div><b>' + yw.ls[0] + '</b><p>' + yw.ls.slice(1).join('') + '</p></div></div>' : '';
    const jqList = jq.ls.filter(l => !/主办/.test(strip(l))).map(l => { const m = /^[·•]\s*(\d{2}-\d{2})\s*(.*)$/.exec(strip(l)); return m ? '<p><span>' + l.replace(/^[·•]\s*\d{2}-\d{2}\s*/, '') + '</span><i>2026-' + m[1] + '</i></p>' : '<p>' + l + '</p>'; }).join('');
    const notice = '<div class="gov-art"><h4>' + (tz.first || '通知') + '</h4>' + fmt(tz.ls.join('\n'), 'gov') + '</div>';
    const side = '<div class="gov-box gov-side"><h3>办事服务</h3>' + (jwt ? '<p class="gov-jwt">🔐 ' + jwt + '<small>民警用警号登录</small></p>' : '') + '<p>📱 网上报警<small>微信小程序"澜城公安"</small></p><p>🚗 交通违法查询</p><p>🛂 出入境业务预约</p><p>🏠 户政业务办理指南</p></div>';
    return govWrap('<div class="gov-banner"><b>平安澜城</b><span>人民公安为人民</span></div>' +
      '<div class="gov-cols"><div class="gov-box"><h3>警务要闻</h3>' + lead + '</div><div class="gov-box"><h3>警情通报</h3>' + jqList + '</div></div>' +
      '<div class="gov-cols"><div class="gov-box wide"><h3>通知公告</h3>' + notice + '</div>' + side + '</div>' + tail, '');
  }

  function contentHTML(id) {
    const t = D.text[id];
    const raw = t ? t.text : (N[id].notes || '');
    let th = themeOf(id);
    if (th === 'clinic' && /^(CB|CBY|CBYH|CSR|CSS)$/.test(id)) th = 'clinicsys';
    const r = richText(id, raw);
    let main;
    if (th === 'weibo') main = wbLayout('<div class="wb-feed">' + weiboHTML(r.html, id) + '</div>');
    else if (th === 'mail') return outlookHTML(id, r);
    else if (th === 'forum') main = id === 'F1' ? bbsHTML(id, r.html) : '<div class="fm-thread">' + forumHTML(r.html) + '</div>';
    else if (th === 'archive') main = '<div class="ar">' + archiveHTML(r.html) + '</div>';
    else main = '<div class="doc doc-' + th + '">' + fmt(r.html, th) + '</div>';
    const ct = cleanTitle(id);
    const first = raw.split('\n').slice(0, 4).join('\n');
    const showTitle = !['weibo', 'mail', 'jwt', 'archive', 'forum'].includes(th) && ct && !first.includes(ct.slice(0, 8)) && !/^(GA0|C0|B0|CB|CBY|CSR|CSS|JZX|BAP|J2023|J05b|J0311)$/.test(id);
    return (showTitle ? '<h1 class="ptitle">' + esc(ct) + '</h1>' : '') + main + linksFoot(r.extra) + locksHTML(id) + switchHTML(id);
  }
  // 登录后的页面上放"切换账号"
  function switchHTML(id) {
    const e = IN[id]; if (!e || e[2] !== '输' || !C.forms[e[0]]) return '';
    return '<div class="v2-switch"><a data-go="' + e[0] + '">切换账号 / 退出登录</a></div>';
  }
  /* 页面上自带的小锁（日记、车辆查询、加密作业、压缩包、已删除邮件） */
  function locksHTML(id) {
    const es = (OUT[id] || []).filter(e => e[2] === '输' && C.locks[ek(e)]);
    return es.map(e => lockBox(e)).join('');
  }
  function lockBox(e) {
    const k = ek(e), L = C.locks[k];
    if (S.solved[k]) return '<div class="lockbox ok"><div class="lk-h">🔓 ' + esc(L.label === '日记 · ？？？' || L.label === '？？？' ? short(e[1]) : L.label) + '</div><a class="btn" data-go="' + e[1] + '">打开</a></div>';
    if (L.after && !S.solved[L.after]) return '<div class="lockbox off"><div class="lk-h">🔒 ' + esc(L.label) + '</div><p class="muted">要先解开上一篇。</p></div>';
    return '<form class="lockbox" data-lock="' + k + '"><div class="lk-h">🔒 ' + esc(L.label) + '</div>' + L.qs.map((q, i) => '<label>' + esc(q[0]) + '<input name="q' + i + '" autocomplete="off"></label>').join('') + '<button class="btn">打开</button><div class="err" hidden>' + esc(L.err || '答案不对。') + '</div></form>';
  }
  function formHTML(id) {
    const F = C.forms[id];
    if (!F) return '<p class="muted">（这一页没有配置）</p>';
    const keys = Object.keys(F.keys).concat(Object.keys(F.remember || {}));
    const opened = keys.filter(t => S.solved[id + '>' + t]);
    let h = '<div class="login ' + id.toLowerCase() + '"><h2>' + esc(F.title) + '</h2>';
    if (F.note) h += '<p class="muted">' + esc(F.note) + '</p>';
    if (F.remember) h += Object.entries(F.remember).map(([t, lab]) => '<div class="remember" data-remember="' + id + '>' + t + '">👤 ' + esc(lab) + '</div>').join('');
    const fg = F.secq && (S.ui || {}).fgt === id;   /* V3.99i：忘记密码 → 密保问题（警务通） */
    if (fg) { const fu = String((S.ui || {}).fgtU || ''), Q = F.secq[nz(fu)];
      h += '<form class="form fgt-form" data-secq="' + id + '"><div class="fgt-h">找回密码</div>' + (Q ? '<input name="u" type="hidden" value="' + esc(fu) + '"><div class="fgt-id">警号　' + esc(fu) + '</div><p class="fgt-q"><span class="fgt-ql">密保问题（本人设置）</span>' + esc(Q.q) + '</p><input name="a" type="text" placeholder="密保答案" autocomplete="off"><button class="btn">验证</button>' : '<input name="u" type="text" placeholder="警号" autocomplete="off" value="' + esc(fu) + '"><button class="btn">下一步</button>') + '<div class="fgt-row"><div class="err" hidden></div><a class="fgt" data-act="fgtback:' + id + '">返回登录</a></div></form>'; }   /* V3.99j：提示（左）和「返回登录」（右）同一行 */
    else h += '<form class="form" data-form="' + id + '">' + F.fields.map(([k, lab, type]) => '<input name="' + k + '" type="' + (type || 'text') + '" placeholder="' + esc(lab) + '" autocomplete="off"' + (F.prefill && F.prefill[k] ? ' value="' + esc(F.prefill[k]) + '"' : '') + '>').join('') + '<button class="btn">' + '登录' + '</button>' + (F.secq ? '<div class="fgt-row"><div class="err" hidden>' + esc(F.err) + '</div><a class="fgt" data-act="fgt:' + id + '">忘记密码？</a></div>' : '<div class="err" hidden>' + esc(F.err) + '</div>') + '</form>';   /* V3.99j：有密保的登录页，报错（左）和「忘记密码？」（右）同一行 */
    if (opened.length) h += '<div class="v2-links v2-relog"><span>本机登录过：</span>' + opened.map(t => '<a class="lk" data-go="' + t + '">' + esc(short(t)) + '</a>').join('') + '</div>';
    return h + '</div>';
  }
  function resultHTML(id) {
    const kids = (OUT[id] || []).filter(e => e[2] === '点').map(e => e[1]);
    return '<div class="results">' + kids.map(k => card(k)).join('') + '</div>';
  }
  function card(k) {
    const t = D.text[k]; const sn = t ? t.text.replace(/\*\*|\^\^/g, '').replace(/\s+/g, ' ').slice(0, 72) : (N[k].notes || '').replace(/\*\*|\^\^/g, '').slice(0, 72);
    const th = themeOf(k);
    return '<div class="rcard" data-go="' + k + '"><div class="rt">' + esc(title(k)) + '</div><div class="ru">' + esc((URLS[th] || URLS.plain)(k)) + '</div><div class="rs">' + esc(sn) + '…</div></div>';
  }
  /* V3.99e：结局三的收尾——最后一句下面左右两样小东西：一叠报纸（点开是对折报纸的头版）｜一个打开的信封（点开是画的贺卡）；弹窗挂在 body 上，关掉回到结局页 */
  function e3Illust(w, h, seed) {   /* 贺卡插画（画风一：暮色山坡），全部用 SVG 画：深蓝到紫粉的天、银河、从同一点射出的流星、地平线的粉云、三层山、长草的山坡、两个看流星的人 */
    const id = 'e3i' + (++E3UID); let xs = seed; const r = () => (xs = (xs * 9301 + 49297) % 233280) / 233280; const f = v => (+v).toFixed(1); const hz = h * .74;
    const grad = (gid, st) => '<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' + st.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
    const blur = (fid, sd) => '<filter id="' + fid + '" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="' + sd + '"/></filter>';
    const ridge = (base, amp, fr, ph, pts) => { let d = 'M0 ' + h; for (let i = 0; i <= pts; i++) { const xx = i / pts * w, t = xx / w; const yy = base - amp * (.5 * Math.abs(Math.sin(t * fr + ph)) + .28 * Math.sin(t * fr * 2.3 + ph * 1.7) + .14 * Math.sin(t * fr * 5.3 + ph * .6) + .06 * Math.sin(t * fr * 11 + ph * 2.1)); d += ' L' + f(xx) + ' ' + f(yy); } return d + ' L' + w + ' ' + h + 'Z'; };
    /* 流星 */
    const rad = [w * 1.05, -h * .12], heroA = Math.atan2(h * .6 - rad[1], w * .02 - rad[0]); const ms = [{ a: heroA, d1: w * .36, d2: w * 1.22, wd: 2.4, op: 1, c: '#e6f6ff', hero: true }]; const cols = ['#ffffff', '#d4f0ff', '#ffe4f2', '#e8e2ff'];
    for (let i = 0; i < 11; i++) { const an = heroA + (r() - .5) * 1.05, d1 = w * (.15 + r() * .7); ms.push({ a: an, d1, d2: d1 + w * (.08 + r() * .28), wd: .7 + r() * 1.3, op: .5 + r() * .5, c: cols[Math.floor(r() * cols.length)] }); }
    for (let i = 0; i < 8; i++) { const an = heroA + (r() - .5) * 1.36, d1 = w * (.1 + r() * .9); ms.push({ a: an, d1, d2: d1 + w * (.05 + r() * .12), wd: .5, op: .3, c: '#ffffff' }); }
    let mdef = '', mg = ''; ms.forEach((m, i) => { const x1 = rad[0] + Math.cos(m.a) * m.d1, y1 = rad[1] + Math.sin(m.a) * m.d1, x2 = rad[0] + Math.cos(m.a) * m.d2, y2 = rad[1] + Math.sin(m.a) * m.d2; if (y2 > hz - 6) return;
      mdef += '<linearGradient id="' + id + 'm' + i + '" gradientUnits="userSpaceOnUse" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '"><stop offset="0" stop-color="' + m.c + '" stop-opacity="0"/><stop offset=".7" stop-color="' + m.c + '" stop-opacity=".7"/><stop offset="1" stop-color="#fff"/></linearGradient>';
      const L = (sw, op, fl) => '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" stroke="url(#' + id + 'm' + i + ')" stroke-width="' + sw + '" stroke-linecap="round" opacity="' + op + '"' + (fl ? ' filter="url(#' + id + fl + ')"' : '') + '/>';
      mg += m.hero ? L(12, .22, 'b8') + L(5, .45, 'b3') + L(2.2, 1) + '<circle cx="' + f(x2) + '" cy="' + f(y2) + '" r="5" fill="#fff" opacity=".9" filter="url(#' + id + 'b3)"/><circle cx="' + f(x2) + '" cy="' + f(y2) + '" r="1.8" fill="#fff"/>' : L(m.wd * 3, m.op * .25, 'b3') + L(m.wd, m.op); });
    let s = '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>';
    s += grad(id + 'sky', [[0, '#040824'], [.28, '#0d2160'], [.52, '#24469c'], [.67, '#5559b2'], [.78, '#9c74b6'], [.87, '#df97b0'], [.94, '#ffbca2'], [1, '#ffd8b4']]);
    s += grad(id + 'cl', [[0, '#7a66b6'], [.55, '#c58bb7'], [1, '#ffcdb6']]) + grad(id + 'cl2', [[0, '#9a7cc4'], [1, '#ffd6c0']]) + grad(id + 'far', [[0, '#8a80c9'], [1, '#5c56a8']]) + grad(id + 'mid', [[0, '#463f91'], [1, '#2e2a72']]) + grad(id + 'near', [[0, '#1f1c55'], [1, '#151340']]);
    s += '<radialGradient id="' + id + 'vg" cx=".5" cy=".7" r=".85"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>';
    s += blur(id + 'b3', 1.6) + blur(id + 'b8', 5) + blur(id + 'b14', 12) + blur(id + 'b30', 26) + blur(id + 'cb', 2.2) + '<filter id="' + id + 'gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    s += '<filter id="' + id + 'gr"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="' + seed + '" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .06"/></feComponentTransfer></filter>' + mdef + '</defs>';
    s += '<rect width="' + w + '" height="' + h + '" fill="url(#' + id + 'sky)"/>';
    /* 银河：两层光带＋一条暗尘带 */
    const mx = w * .45, my = h * .3, mA = -32, ml = w * .95, mw = h * .07; s += '<g transform="rotate(' + mA + ' ' + mx + ' ' + my + ')"><ellipse cx="' + mx + '" cy="' + my + '" rx="' + ml + '" ry="' + mw * 1.8 + '" fill="#dfe6ff" opacity=".12" filter="url(#' + id + 'b30)"/><ellipse cx="' + mx + '" cy="' + my + '" rx="' + ml * .8 + '" ry="' + mw + '" fill="#dfe6ff" opacity=".2" filter="url(#' + id + 'b14)"/><ellipse cx="' + (mx + ml * .1) + '" cy="' + (my + mw * .15) + '" rx="' + ml * .55 + '" ry="' + mw * .22 + '" fill="#0b1546" opacity=".35" filter="url(#' + id + 'b8)"/></g>';
    /* 星星 */
    let st = ''; const nS = Math.round(w * h / 480); for (let i = 0; i < nS; i++) { const cx = r() * w, cy = Math.pow(r(), 1.25) * hz, rr = .22 + Math.pow(r(), 3.2) * 1.4; st += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + rr.toFixed(2) + '" fill="#fff" opacity="' + (.25 + r() * .75).toFixed(2) + '"/>'; }
    const ca = mA * Math.PI / 180; for (let i = 0; i < nS * .6; i++) { const t = r() * 2 - 1, cx = mx + t * w * Math.cos(ca) + (r() - .5) * w * .12, cy = my + t * w * Math.sin(ca) + (r() - .5) * w * .12; if (cy > 0 && cy < hz) st += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + (.2 + r() * .55).toFixed(2) + '" fill="#fff" opacity="' + (.3 + r() * .6).toFixed(2) + '"/>'; }
    for (let i = 0; i < 6; i++) { const cx = r() * w, cy = r() * hz * .62, L = 5 + r() * 7; st += '<g opacity="' + (.6 + r() * .4).toFixed(2) + '" filter="url(#' + id + 'gl)"><line x1="' + f(cx - L) + '" y1="' + f(cy) + '" x2="' + f(cx + L) + '" y2="' + f(cy) + '" stroke="#fff" stroke-width=".55"/><line x1="' + f(cx) + '" y1="' + f(cy - L) + '" x2="' + f(cx) + '" y2="' + f(cy + L) + '" stroke="#fff" stroke-width=".55"/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="1.3" fill="#fff"/></g>'; }
    s += st + mg;
    /* 高处几缕薄云、地平线一层被照成粉色的云 */
    for (let i = 0; i < 3; i++) { const cx = w * (.2 + r() * .6), cy = hz - h * (.16 + r() * .08); s += '<ellipse cx="' + f(cx) + '" cy="' + f(cy) + '" rx="' + f(w * (.25 + r() * .15)) + '" ry="' + f(h * .006) + '" fill="#f2b9cf" opacity=".32" filter="url(#' + id + 'b3)" transform="rotate(' + (-4 + r() * 3).toFixed(1) + ' ' + f(cx) + ' ' + f(cy) + ')"/>'; }
    let cb = ''; for (let i = 0; i < 26; i++) { const cx = (i / 25) * w * 1.1 - w * .05 + (r() - .5) * 20, cy = hz - h * (.035 + r() * .04), rr = w * (.035 + r() * .05); cb += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(rr) + '"/>'; }
    s += '<g fill="url(#' + id + 'cl)" opacity=".85" filter="url(#' + id + 'cb)">' + cb + '<rect x="0" y="' + f(hz - h * .04) + '" width="' + w + '" height="' + f(h * .06) + '"/></g>';
    let cf = ''; for (let i = 0; i < 14; i++) { const cx = r() * w, cy = hz - h * (.012 + r() * .02), rr = w * (.022 + r() * .03); cf += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(rr) + '"/>'; }
    s += '<g fill="url(#' + id + 'cl2)" opacity=".7" filter="url(#' + id + 'cb)">' + cf + '</g>';
    /* 三层山，越远越淡，中间有一层雾 */
    s += '<path d="' + ridge(hz + h * .01, h * .13, 3.1, 1.2, 120) + '" fill="url(#' + id + 'far)" opacity=".82"/><rect x="0" y="' + f(hz - h * .01) + '" width="' + w + '" height="' + f(h * .05) + '" fill="#f4c3cf" opacity=".18" filter="url(#' + id + 'b8)"/>';
    const midD = ridge(hz + h * .055, h * .085, 4.4, 2.4, 120); s += '<path d="' + midD + '" fill="url(#' + id + 'mid)"/><path d="' + midD + '" fill="none" stroke="#c9b8ff" stroke-opacity=".22" stroke-width="1"/>';
    s += '<path d="' + ridge(hz + h * .1, h * .045, 5.6, .8, 120) + '" fill="url(#' + id + 'near)"/>';
    /* 近处的山坡：很薄的一条，边上长着草 */
    const gy = xx => h * .9 - h * .028 * Math.sin(xx / w * 3.2 + .4) - h * .012 * Math.sin(xx / w * 9 + 1.3);
    let top = ''; for (let i = 0; i <= 80; i++) { const xx = i / 80 * w; top += (i ? ' L' : 'M') + f(xx) + ' ' + f(gy(xx)); }
    let grass = ''; for (let xx = 0; xx < w; xx += 2.2) { const yy = gy(xx), hh = 2 + r() * 6, lean = (r() - .5) * 3; grass += 'M' + f(xx) + ' ' + f(yy + 1) + ' L' + f(xx + lean) + ' ' + f(yy - hh) + ' '; }
    s += '<path d="' + top + ' L' + w + ' ' + h + ' L0 ' + h + 'Z" fill="#0b0a24"/><path d="' + grass + '" stroke="#0b0a24" stroke-width="1.1" stroke-linecap="round"/><path d="' + top + '" fill="none" stroke="#b9a8ff" stroke-opacity=".25" stroke-width=".9"/>';
    /* 两个人：一个扎马尾、围巾被风吹起来，抬手指着那颗流星；一个站在她旁边 */
    const person = (cx, g0, H, o) => { const u = H / 64, c = o.c; let g = '<g fill="' + c + '">';
      g += '<rect x="' + f(cx - 4.4 * u) + '" y="' + f(g0 - 21 * u) + '" width="' + f(3.6 * u) + '" height="' + f(21 * u) + '" rx="' + f(1.2 * u) + '"/><rect x="' + f(cx + .8 * u) + '" y="' + f(g0 - 21 * u) + '" width="' + f(3.6 * u) + '" height="' + f(21 * u) + '" rx="' + f(1.2 * u) + '"/>';
      g += '<path d="M' + f(cx - 7.2 * u) + ' ' + f(g0 - 45 * u) + ' Q' + f(cx) + ' ' + f(g0 - 48 * u) + ' ' + f(cx + 7.2 * u) + ' ' + f(g0 - 45 * u) + ' L' + f(cx + 10.5 * u) + ' ' + f(g0 - 18 * u) + ' Q' + f(cx) + ' ' + f(g0 - 15.5 * u) + ' ' + f(cx - 10.5 * u) + ' ' + f(g0 - 18 * u) + 'Z"/><circle cx="' + f(cx) + '" cy="' + f(g0 - 53 * u) + '" r="' + f(5.7 * u) + '"/>';
      if (o.tail) g += '<ellipse cx="' + f(cx + 3.5 * u) + '" cy="' + f(g0 - 48.5 * u) + '" rx="' + f(2.3 * u) + '" ry="' + f(5.2 * u) + '" transform="rotate(-28 ' + f(cx + 3.5 * u) + ' ' + f(g0 - 48.5 * u) + ')"/>';
      if (o.scarf) g += '<path d="M' + f(cx + 3 * u) + ' ' + f(g0 - 46 * u) + ' q' + f(6 * u) + ' ' + f(-.5 * u) + ' ' + f(12 * u) + ' ' + f(-3.5 * u) + ' q' + f(-2.5 * u) + ' ' + f(3.6 * u) + ' ' + f(-11 * u) + ' ' + f(5.6 * u) + 'Z"/>';
      g += o.point ? '<path d="M' + f(cx + 5.5 * u) + ' ' + f(g0 - 43 * u) + ' L' + f(cx + 15.5 * u) + ' ' + f(g0 - 64 * u) + '" stroke="' + c + '" stroke-width="' + f(3.3 * u) + '" stroke-linecap="round"/>' : '<path d="M' + f(cx + 6.5 * u) + ' ' + f(g0 - 43 * u) + ' L' + f(cx + 9 * u) + ' ' + f(g0 - 27 * u) + '" stroke="' + c + '" stroke-width="' + f(3.1 * u) + '" stroke-linecap="round"/>';
      g += '<path d="M' + f(cx - 6.5 * u) + ' ' + f(g0 - 43 * u) + ' L' + f(cx - 9 * u) + ' ' + f(g0 - 27 * u) + '" stroke="' + c + '" stroke-width="' + f(3.1 * u) + '" stroke-linecap="round"/>';
      return g + '</g>'; };
    const px = w * .62, px2 = px + w * .052; const two = c => person(px, gy(px) + 1, h * .125, { c, tail: true, scarf: true, point: true }) + person(px2, gy(px2) + 1, h * .132, { c });
    s += '<g opacity=".55" filter="url(#' + id + 'b3)" transform="translate(-.6 -.8)">' + two('#cbbcff') + '</g>' + two('#0b0a24');
    s += '<rect width="' + w + '" height="' + h + '" fill="url(#' + id + 'vg)"/><rect width="' + w + '" height="' + h + '" filter="url(#' + id + 'gr)"/>';
    return s + '</svg>';
  }
  let E3UID = 0;
  function e3Extra(e) {
    const n = e.news || {}, c = e.card; const tt = String(n.title || '');
    const paper = n.title ? '<div class="e3-obj" data-act="e3news" role="button" tabindex="0" title="打开看看"><div class="e3-npx" aria-hidden="true"><div class="u"><i style="top:20px"></i><i style="top:30px;right:50px"></i><i style="top:40px"></i><i style="top:50px;right:30px"></i></div><div class="t"><div class="pg"><div class="mh"><b>澜城晚报</b><em>2026.12.15</em></div><div class="row"><div class="hd">' + esc(tt.slice(0, 6)) + '<br>' + esc(tt.slice(6)) + '</div><div class="ph" style="background-image:url(' + esc(n.photo || '') + ')"></div></div><i class="ln"></i><i class="ln s"></i></div><div class="fold"></div></div></div><div class="e3-cap">澜城晚报 · 12 月 15 日</div></div>' : '';
    const envl = c ? '<div class="e3-obj" data-act="e3card" role="button" tabindex="0" title="打开看看"><div class="e3-envo" aria-hidden="true"><div class="back"></div><div class="flap"></div><div class="card"><b>冬夜流星</b></div><div class="front"></div><div class="seal">✦</div></div><div class="e3-cap">有一张卡片，留给你</div></div>' : '';
    return '<div class="e3-epi">' + paper + (paper && envl ? '<i class="e3-vline" aria-hidden="true"></i>' : '') + envl + '</div>';
  }
  function e3Modal(cls, inner, onClose) {
    const m = document.createElement('div'); m.className = 'e3-modal ' + cls;
    m.innerHTML = '<div class="e3-box">' + inner + '<button type="button" class="e3-x" title="关闭" aria-label="关闭">×</button></div>';
    let done = false; const onKey = ev => { if (ev.key === 'Escape') close(); };
    const close = () => { if (done) return; done = true; document.removeEventListener('keydown', onKey); m.classList.add('out'); setTimeout(() => m.remove(), 260); if (onClose) onClose(); };
    m.addEventListener('click', ev => { if (ev.target === m || ev.target.closest('.e3-x')) close(); });
    document.addEventListener('keydown', onKey); document.body.appendChild(m); return m;
  }
  function e3News() {
    const n = (D.endings.E3 || {}).news; if (!n || document.querySelector('.e3-modal')) return;
    const under = '<div class="e3-under" aria-hidden="true"><div class="mh2">澜城晚报</div><i style="left:40px;top:90px;width:300px"></i><i style="left:40px;top:110px;width:260px"></i><i style="left:40px;top:150px;width:320px;height:120px;background:#d3cab5"></i><i style="left:390px;top:150px;width:320px"></i><i style="left:390px;top:170px;width:300px"></i><i style="left:390px;top:190px;width:310px"></i><i style="left:390px;top:210px;width:280px"></i></div>';
    e3Modal('e3-news', '<div class="e3-stack">' + under + '<div class="e3-p3d"><div class="e3-front"><div class="e3-mh">澜城晚报</div><div class="e3-meta"><span>' + esc(n.date || '') + '</span><span>' + esc(n.edition || '') + '</span></div>' +
      '<div class="e3-hdr"><h3>' + esc(n.title) + '</h3>' + (n.sub ? '<div class="e3-sub">' + esc(n.sub) + '</div>' : '') + '</div>' +
      '<div class="e3-cols"><div class="e3-ph" style="background-image:url(' + esc(n.photo || '') + ')"></div><div class="e3-tx">' + (n.body || []).map(t => '<p>' + esc(t) + '</p>').join('') + '</div></div><div class="e3-pc">' + esc(n.caption || '') + '</div></div><div class="e3-fold"></div></div></div>',
      () => { const o = document.querySelector('.e3-obj[data-act="e3card"]'); if (o) { o.classList.remove('pulse'); void o.offsetWidth; o.classList.add('pulse'); } });   /* 关掉新闻，信封轻轻亮一下 */
  }
  function e3Card() {
    const c = (D.endings.E3 || {}).card; if (!c || document.querySelector('.e3-modal')) return;
    const env = document.querySelector('.e3-envo'); if (env) env.classList.add('open');
    setTimeout(() => {
      const lines = c.lines || []; const t = lines.map((l, i) => '<p style="animation-delay:' + (2.4 + i * .55).toFixed(2) + 's">' + esc(l) + '</p>').join('') + '<p class="e3-sign" style="animation-delay:' + (2.4 + lines.length * .55).toFixed(2) + 's"><i>✦</i>' + esc(c.sign || '') + '</p>';
      const deco = '<svg class="e3-deco" viewBox="0 0 90 40" aria-hidden="true"><defs><linearGradient id="e3dg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9a456" stop-opacity="0"/><stop offset="1" stop-color="#c9a456"/></linearGradient></defs><line x1="6" y1="34" x2="72" y2="8" stroke="url(#e3dg)" stroke-width="1.4" stroke-linecap="round"/><path d="M76 2 L78 7 L83 8 L78 9.5 L76 14 L74 9.5 L69 8 L74 7Z" fill="#c9a456"/></svg>';
      const m = e3Modal('e3-cardm', '<div class="e3-book" title="点一下，直接打开"><div class="e3-pg-r">' + deco + '<div class="e3-msg">' + t + '</div></div>' +
        '<div class="e3-cover"><div class="e3-cover-f">' + e3Illust(440, 540, 17) + '<div class="e3-ttl">冬夜流星</div><div class="e3-ttl2">致　你</div></div><div class="e3-cover-b">' + e3Illust(440, 540, 29) + '<i class="e3-cm m0"></i><i class="e3-cm m1"></i><i class="e3-cm m2"></i></div></div><i class="e3-crease"></i></div>',
        () => { if (env) env.classList.remove('open'); });
      const book = m.querySelector('.e3-book'); book.addEventListener('click', () => book.classList.add('all'));
    }, env ? 420 : 0);
  }
  function endingHTML(id, review) {
    const e = D.endings[id];
    /* V2.20：结局每句单独成段，换场的地方（空一行）多空一块；〔通报〕开头的一行画成"警情通报"框 */
    const endParas = t => String(t).replace(/\r/g, '').split(/\n\s*\n/).map(sc => sc.split('\n').map(x => x.trim()).filter(Boolean).map(ln => { const m = /^〔通报〕(.*)$/.exec(ln); return m ? '<div class="end-notice"><div class="nt">警情通报</div><p>' + esc(m[1]) + '</p></div>' : '<p>' + esc(ln) + '</p>'; }).join('')).join('<div class="end-gap"></div>');
    const e3 = id === 'E3' && !!e.news; let body = '<div class="end-body">' + endParas(e.text) + '</div>';
    if (e3) { const li = body.lastIndexOf('<p>'); if (li >= 0) body = body.slice(0, li) + '<p class="e3-last"><i class="e3-met" aria-hidden="true"></i>' + body.slice(li + 3); }   /* V3.99：最后一句"……仿佛划过天边的流星"，滚到眼前时一颗流星划过 */
    return '<div class="ending' + (e3 ? ' e3' : '') + '"><div class="end-tag">' + esc(N[id].name.split('：')[0]) + ((C.endKind || {})[id] ? '　' + esc(C.endKind[id]) : '') + (review ? '　·　审阅模式（不影响存档）' : '') + '</div><h1>' + esc(e.title) + '</h1>' + body + (e3 ? e3Extra(e) : '') +
      (review ? '<div class="end-btns">' + ['E1', 'E2', 'E3'].filter(k => k !== id).map(k => '<a class="btn ghost" href="#/end/' + k + '">看' + esc(N[k].name.split('：')[0]) + '</a>').join('') + '</div>' + (id === 'E3' ? creditsHTML('end') : '') + '</div>' : '<div class="end-btns"><span class="btn" data-act="endback">回到电脑继续查</span><span class="btn ghost" data-act="reset">重新开始</span></div>' + (id === 'E3' ? creditsHTML('end') : '') + '</div>');   /* V2.21z6：结局三最下面的作者信息 */
  }

  /* ---------- 特殊界面 ---------- */
  /* 知乎问答：问题头（话题、标题、提问人、描述、关注／浏览）＋一条条回答（作者、时间、正文、赞同、评论） */
  function zhihuBody(id) {
    const t = D.text[id]; const r = richText(id, t ? t.text : '');
    const head = [], ans = []; let cur = null;
    for (const raw of r.html.split('\n')) {
      const l = raw.trim(); const tt = strip(l).trim(); if (!tt) continue;
      const m = /^【回答】([^｜]+)｜([^｜]+)｜(.+)$/.exec(tt);
      if (m) { cur = { who: m[1].trim(), up: m[2].trim().replace(/^赞同\s*/, ''), when: m[3].trim(), body: [], cm: [] }; ans.push(cur); continue; }
      if (cur) { if (/^↳/.test(tt)) cur.cm.push(l.replace(/^↳\s*/, '')); else cur.body.push(l); continue; }
      head.push(l);
    }
    const title = head[0] || '', topics = strip(head[1] || '').replace(/^话题：/, ''), asker = head[2] || '';
    const rest = head.slice(3); const stat = rest.find(x => /关注者/.test(strip(x))) || ''; const desc = rest.filter(x => x !== stat);
    const av = nm => '<span class="zh-av" style="background:' + avColor(nm) + '">' + esc(nm.slice(0, 1)) + '</span>';
    return '<div class="zh"><div class="zh-q"><div class="zh-tags">' + topics.split(/[\s　]+/).filter(Boolean).map(x => '<span>' + esc(x) + '</span>').join('') + '</div>' +
      '<h1 class="zh-t">' + title + '</h1><div class="zh-asker">' + asker + '</div>' + desc.map(x => '<p>' + x + '</p>').join('') +
      '<div class="zh-stat"><span>' + stat + '</span><span class="zh-btn">关注问题</span><span class="zh-btn ghost">写回答</span></div></div>' +
      ans.map(a => '<div class="zh-a"><div class="zh-ah">' + av(a.who) + '<b>' + esc(a.who) + '</b><span class="zh-when">' + esc(a.when) + '</span></div>' + a.body.map(x => '<p>' + x + '</p>').join('') +
        '<div class="zh-act"><span class="zh-up">▲ 赞同 ' + esc(a.up) + '</span><span>💬 ' + a.cm.length + ' 条评论</span></div>' +
        (a.cm.length ? '<div class="zh-cms">' + a.cm.map(c => { const mm = /^([^：]{1,16})：/.exec(strip(c)); return '<div class="zh-cm">' + (mm ? '<b>' + esc(mm[1]) + '</b>' + c.slice(c.indexOf('：') + 1) : c) + '</div>'; }).join('') + '</div>' : '') + '</div>').join('') +
      '</div>' + linksFoot(r.extra);
  }
  /* 同学录网站：班级页头（班名、成员、管理员）、标签（留言板／相册／通讯录，只有留言板）、置顶、留言一条一条 */
  function txlBody(id) {
    const t = D.text[id]; const r = richText(id, t ? t.text : '');
    const ls = r.html.split('\n').map(x => x.trim()).filter(Boolean);
    const msgs = ls.slice(2).map(l => { const pin = /^置顶/.test(strip(l)); const s0 = l.replace(/^置顶[　\s]*/, ''); const m = /^(\d{4}-\d{2}-\d{2})[　\s]+([^：]{1,12})：([\s\S]*)$/.exec(s0); return m ? { pin, d: m[1], who: m[2], body: m[3] } : { pin, d: '', who: '', body: s0 }; });
    return '<div class="txl"><div class="txl-head"><div class="txl-badge">🏫</div><div><h1>' + (ls[0] || '') + '</h1><p>' + (ls[1] || '') + '</p></div></div>' +
      '<div class="txl-tabs"><span class="on">留言板</span><span>相册</span><span>通讯录</span></div><div class="txl-list">' +
      msgs.map(x => '<div class="txl-msg' + (x.pin ? ' pin' : '') + '"><div class="txl-mh">' + (x.pin ? '<span class="txl-pin">置顶</span>' : '') + '<b>' + x.who + '</b><i>' + esc(x.d) + '</i></div><div class="txl-mb">' + x.body + '</div></div>').join('') +
      '</div></div>' + linksFoot(r.extra);
  }
  const SPECIAL = {
    ZH: () => zhihuBody('ZH'),
    TXL: () => txlBody('TXL'),
    W0: () => {
      const items = [['G1', '三个人（3）', '陶雨：有人来了'], ['W5', '夏语冰', '[图片]'], ['W2', '404 寝室（4）', '安琪：小雨回消息了吗'], ['W9', '澜城公安', '服务通知：网上报警已开通']].filter(([k]) => canOpenAfterVisit(k) && (k !== 'W9' || TRIG.W9()));
      return '<div class="wx-list">' + items.map(([k, nm, last]) => '<div class="wx-item" data-go="' + k + '"><div class="wx-av">' + esc(nm.slice(0, 1)) + '</div><div><b>' + esc(nm) + '</b><div class="muted">' + esc(last) + '</div></div>' + (S.seen[k] ? '' : '<i class="dot"></i>') + '</div>').join('') + '</div>';
    },
    W9: () => '<div class="mini"><div class="mini-h">澜城公安</div><div class="mini-grid"><div class="mini-i mini-launch" data-go="RT">🚨<span>网上报警</span></div><div class="mini-i off">🪪<span>证件办理</span></div><div class="mini-i off">🚗<span>交通违法</span></div><div class="mini-i off">📢<span>警情通报</span></div></div><p class="muted">网上报警仅用于提交案件线索，紧急情况请拨打 110。</p></div>',
    RT: () => '<div class="mini"><div class="mini-h">选择报警类型</div>' + ['案件线索', '诈骗', '盗窃', '其他'].map((x, i) => '<div class="mini-row' + (i ? ' off' : '') + '"' + (i ? '' : ' data-go="R0"') + '>' + x + '<span>›</span></div>').join('') + '</div>',
    R0: () => reportHTML(),
    H0: () => harnessHTML(),
    WBS: () => wbSearchHTML(),
    EDGE: () => edgeHTML(),
    BRL: () => '<div class="adm"><h2>暗格 · 文章（3）</h2><p class="muted">只有我自己能看。</p>' + ['BRX', 'BRM', 'BRQ'].map(k => lockBox(IN[k])).join('') + '</div>',
    DL1: () => '<div class="vpn-site"><div class="vpn-logo">🗼 灯塔加速器</div><p>免费线路 · 不用注册 · 打开就能用</p>' + (S.vpnInstalled ? '<span class="btn off" aria-disabled="true">已安装</span>' : '<span class="btn" data-act="install">免费下载</span>') + '</div>',
    V0: () => '<div class="vpn-app"><div class="vstat ' + (S.vpn ? 'on' : '') + '">' + (S.vpn ? '已连接 · 免费线路（东京 03）' : '未连接') + '</div><span class="btn" data-act="vpn">' + (S.vpn ? '断开' : '连接') + '</span><p class="muted">' + (S.vpn ? '已连接。现在可以访问境外的网站和服务了。' : '点"连接"即可，免费线路不需要登录。') + '</p></div>',
    C0: id => contentHTML(id),
    M1: id => contentHTML(id),
    B0: id => contentHTML(id)
  };

  /* DeepSeek Harness：照着 DeepSeek Harness 的界面做——左侧会话列表，右侧对话、工具卡片、输入框
   * 两个会话：DeepSeek（DeepSeek V4）和 Opus（Claude Opus 5.5 Max，不挂加速器会被封号提示挡住） */
  const SESS = {
    ds: { title: 'DeepSeek 会话', label: 'DeepSeek V4', claude: false, age: '2天' },
    opus: { title: 'Opus 会话', label: 'Claude Opus 5.5 Max', claude: true, age: '1天' }
  };
  function dsState() {
    if (!S.ds) S.ds = { cur: 'opus', order: ['opus', 'ds'], used: {}, hist: { ds: [], opus: [{ q: '帮我梳理一下数据结构期末复习的重点', t: '11/9 22:40', ban: true }] } };
    /* 会话按最近使用排序：开局 Opus 在上面；用过 DeepSeek 会话它就排到上面；连上加速器，Opus 跳到最上面 */
    if (!S.ds.order) S.ds.order = S.vpn ? ['opus', 'ds'] : (S.ds.hist.ds.length ? ['ds', 'opus'] : ['opus', 'ds']);
    if (!S.ds.used) S.ds.used = {};
    return S.ds;
  }

  /* 搜到的网页拿来做摘要：去掉导航、加粗词所在的句子，取开头两三句 */
  function pageGist(id, n) {
    const t = D.text[id]; const raw = t ? t.text : (N[id].notes || '');
    const lines = raw.split('\n').map(x => x.trim()).filter(x => x && !/\*\*/.test(x) && (x.match(/｜/g) || []).length < 2 && !/^[【［〔#@]/.test(x) && x.length > 6);
    const sents = lines.join('').split(/(?<=[。！？])/).map(x => x.trim()).filter(x => x.length > 4 && x.length < 90);
    return sents.slice(0, n || 2).join('');
  }
  const FISH = '我只是一条吃白饭的大肥鱼，搜索引擎都搜不到，你指望我也没用';
  let EGG = null; const eggOf = k => { if (!EGG) { EGG = {}; ((C.eggs || {}).list || []).forEach(e => (e.words || []).forEach(w => { EGG[nz(w)] = e; })); } return EGG[k] || null; };   /* V3.99g：大模型搜索的彩蛋（不是线索） */
  const FISH_LOCK = '啊哦，捞是捞上来了，可里面写了什么我看不到。大肥鱼也无能为力了……隔壁的 Claude 说不定能打开，去问问它吧。';   /* V3.89：只有 Opus 搜得到的词，DeepSeek 捞到了却打不开 */
  function dsThinking(q, kids, sid) {
    const sec = 8 + (q.length * 7 + kids.length * 5) % 27;
    const t = kids.length
      ? '嗯，用户问的是「' + esc(q) + '」。这可能是一个人名、地名或者事件。我需要先搜索一下相关信息。搜索结果里有 ' + kids.length + ' 个网页，' + esc(cleanTitle(kids[0])) + ' 看起来最相关。我应该把这些内容整理一下，用清晰的结构告诉用户，最好分点说明，再加一个总结。另外要注意语气友好，最后可以提醒用户关注官方消息。'
      : '嗯，用户问的是「' + esc(q) + '」。我先搜索一下……没有找到相关结果。也许是关键词不对？换几个说法再试一次……还是没有。用户可能希望我直接知道答案，但我确实找不到可靠信息。我不能编造内容。';
    return '<details class="dthink"><summary>已深度思考（用时 ' + sec + ' 秒）</summary><div class="dtk">' + t + '</div></details>';
  }
  function dsAnswer(sid, h) {
    const s = SESS[sid]; const q = h.q; const k = nz(q);
    if (s.claude && (h.ban || !S.vpn)) {
      return '<div class="perr ban"><div class="ban-card"><div class="ban-logo"><span>✳</span>Claude</div><p>你好，</p><p>我们对与你的账户相关的可疑信号进行了内部调查，发现存在违反<u>使用政策</u>的行为。因此，我们已撤销你使用 Claude 的权限。</p><p>如需对此决定提出申诉，请用此账户<u>登录 claude.ai</u>，页面会带你进入申诉流程。你可以在<u>这里</u>了解申诉的详细说明。</p><p>此致</p><p>Anthropic 安全保障团队</p></div></div>';
    }
    const tool = (body, st) => '<div class="act">◎ 联网搜索 · <code>' + esc(q) + '</code></div><div class="tcard"><div class="tch"><span>联网搜索</span><span class="tok">' + st + '</span></div>' + body + '</div>';
    /* 三人群那道冷笑话：问法五花八门，问题里同时有"雨"和"潮"就算搜到（只有这一题放宽） */
    const rid = /雨/.test(q) && /潮/.test(q) ? C.terms.ds['哪一种雨最潮'] : null;
    const hit = C.terms.ds[k] || rid || (s.claude ? C.terms.opus[k] : null);
    if (!hit && !C.terms.opus[k]) { const egg = eggOf(k); if (egg) {   /* V3.99g：彩蛋——解谜用的搜索词优先；有网页的出卡片（新窗口打开真地址），纯好玩的不出联网搜索、直接回一句；DeepSeek 和 Claude 各一套说法 */
      const line = '<div class="ansx"><p>' + esc(s.claude ? egg.claude : egg.ds) + '</p></div>';
      const cards = (egg.cards || []).map(c => ({ c, u: ((C.eggs || {}).urls || {})[c.u] })).filter(x => x.u);
      if (!cards.length) return line;
      return tool(cards.map(({ c, u }) => '<a class="xr xegg' + (c.img ? ' has-img' : '') + '" href="' + esc(u) + '" target="_blank" rel="noopener">' + (c.img ? '<img class="xim" src="' + esc(c.img) + '" alt="">' : '') + '<div class="xt">' + esc(c.t) + '</div><div class="xu">' + esc(c.site || u.replace(/^https?:\/\//, '')) + '</div><div class="xs">' + esc(c.s) + '</div></a>').join(''), cards.length + ' 条结果') + line;
    } }
    const kids = hit ? (OUT[hit] || []).filter(e => e[2] === '点').map(e => e[1]) : [];
    if (hit && !S.seen[hit]) { S.seen[hit] = 1; save(); }
    const list = kids.map(id => { const tt = D.text[id]; const sn = (tt ? tt.text : '').replace(/\*\*|\^\^/g, '').replace(/\s+/g, ' ').slice(0, 64); return '<div class="xr" data-go="' + id + '"><div class="xt">' + esc(cleanTitle(id)) + '</div><div class="xu">' + esc((URLS[themeOf(id)] || URLS.plain)(id)) + '</div><div class="xs">' + esc(sn) + '…</div></div>'; }).join('');
    const site = id => esc((URLS[themeOf(id)] || URLS.plain)(id).split('/')[0]);
    const n = kids.length + ' 条结果';
    /* 只给搜索结果，不复述网页（用户：冗余回复都删掉）；搜不到时 DeepSeek 只回那句大肥鱼 */
    if (!s.claude) {
      if (!kids.length) {
        const oh = C.terms.opus[k];
        if (oh) { const ok2 = (OUT[oh] || []).filter(e => e[2] === '点').map(e => e[1]); const nm = ok2.length ? String((D.text[ok2[0]] || {}).title || '').split(/[\s：:]/)[0] : ''; return tool('<div class="xr xlock"><div class="xt">' + esc(nm || '网页存档') + '　旧站已停止服务</div><div class="xs">这一页只剩存档，DeepSeek 读不出里面的内容。</div></div>', '1 条结果') + '<div class="ansx"><p>' + FISH_LOCK + '</p></div>'; }
        const del = C.terms.deleted[k];
        return tool(del ? '<div class="xr"><div class="xs">' + esc(del) + '</div></div>' : '', del ? '1 条结果' : '0 条结果') + '<div class="ansx"><p>' + FISH + '</p></div>';
      }
      return tool(list, n);
    }
    if (!kids.length) return tool('', '0 条结果');
    return tool(list, n);
  }
  function harnessHTML() {
    const st = dsState(); const sid = st.cur === 'opus' ? 'opus' : 'ds'; const s = SESS[sid]; const hist = st.hist[sid] || [];
    const banned = s.claude && !S.vpn;
    const side = st.order.map(id => [id, SESS[id]]).filter(([, x]) => x).map(([id, x]) => '<div class="sx' + (id === sid ? ' on' : '') + '" data-act="ds:' + id + '"><span class="sic">○</span><span class="stt">' + esc(x.title) + '</span><span class="sag">' + (st.used[id] ? '刚刚' : x.age) + '</span></div>').join('');
    const turns = hist.map(h => '<div class="tx"><div class="ub">' + esc(h.q) + '</div><div class="ut">' + esc(h.t) + '　⧉</div><div class="ax">' + dsAnswer(sid, h) + '</div></div>').join('')
      || '<div class="hx">' + esc(s.label) + ' · 已开启联网搜索<span class="hx-hi">' + (s.claude ? '输入关键词或问题进行搜索。' : '嗨，我是 DeepSeek，一条会联网的大肥鱼。你想查什么，就把关键词丢给我，只要搜得到的我都能给你捞上来。') + '</span><span class="hx-tip">网页上加粗的词，点一下就能复制。</span></div>';
    const steps = hist.length * 2;
    return '<div class="dshx"><aside>' +
      '<div class="logo">🐋 <b>deepseek</b><span class="hb">HARNESS</span></div>' +
      '<div class="nsx" title="试用版不能新建会话">⊕ 新建会话</div>' +
      '<div class="mi">🧩 插件</div><div class="mi">⏱ 自动化任务</div><div class="mi">⋯ 更多</div>' +
      '<div class="wsh"><span>工作区</span><span class="wsi">⌕ ⚙ ＋</span></div>' +
      '<div class="wsx">📂 默认工作区</div>' + side +
      '<div class="wsx dim">📁 未分组</div>' +
      '<div class="afoot"><span>⋯ 更多</span><span class="upd">⤓ 更新</span></div>' +
      '</aside><section>' +
      '<div class="hdx"><b>' + esc(s.title) + '</b><span class="hm">0 个子任务 ⌄</span><span class="hm">⋯</span></div>' +
      '<div class="tabx"><span class="on">对话</span><span>执行轨迹</span><span>⋯</span></div>' +
      '<div class="conv" id="dsconv">' + turns + '</div>' +
      '<form class="cmpx' + (banned ? ' off' : '') + '" data-search="H0"><textarea name="q" rows="2" placeholder="' + (banned ? '未连接加速器，Claude Opus 暂时用不了' : '输入关键词或问题进行搜索') + '"' + (banned ? ' disabled' : '') + '></textarea>' +
      '<div class="cbar"><span class="pl">＋</span><span class="fa">🛡 完全访问 ⌄</span><span class="ml' + (banned ? ' red' : '') + '">' + esc(s.label) + ' ⌄</span><button class="snd" title="发送"' + (banned ? ' disabled' : '') + '>↑</button></div></form>' +
      '<div class="stx">' + hist.length + ' 轮 · ' + steps + ' 步 · ' + (banned ? '0' : '41') + ' tok/s　　' + (banned ? '0' : (hist.length * 23 + 18) + 'K') + ' tok · 缓存命中 ' + (banned ? '0' : '62') + '%　　◔ ' + Math.min(9 + hist.length * 3, 60) + '%</div>' +
      '</section></div>';
  }
  function wbUserCard(k) {
    const tx = (D.text[k] || {}).text || ''; const ls = tx.split('\n').map(x => x.trim()).filter(Boolean);
    const nm = ls[0] ? strip(ls[0]).replace(/\*\*|\^\^/g, '').replace(/^@/, '').trim() : title(k);
    const intro = (ls.find(x => /^简介/.test(x)) || '').replace(/\*\*|\^\^/g, '').replace(/^简介[：:]\s*/, ''); const fans = (/粉丝\s*([\d.]+\s*万?)/.exec(tx) || [])[1];
    return '<a class="wbs-user" data-go="' + k + '" href="#/p/' + k + '" target="_blank" rel="noopener">' + wbAv(nm, 'wbs-av') + '<div class="wbs-u"><b>' + esc(nm) + '</b>' + (intro ? '<small>' + esc(intro.length > 34 ? intro.slice(0, 34) + '…' : intro) + '</small>' : '') + (fans ? '<small>粉丝 ' + esc(fans) + '</small>' : '') + '</div><span class="wbs-go">查看主页 ›</span></a>';
  }
  function wbUsersHTML(hit) { const kids = (OUT[hit] || []).filter(e => e[2] === '点').map(e => e[1]); return '<div class="wbs-res">' + kids.map(wbUserCard).join('') + '</div>'; }
  /* 微博搜索（V3.62）：能点开的微博都能按网名搜到（浏览操作，不算入口）；话题按名字搜，带不带 # 都行；只认完整网名，不做模糊搜索 */
  const nzMap = o => Object.fromEntries(Object.entries(o || {}).map(([n, k]) => [nz(n), k]));
  /* 搜得到什么（V3.64）：设计好的搜索词（长河钓者、朵朵爸爸）→ 结果页；能点开的微博账号 → 主页；话题 → 话题页；都不是就是搜不到。搜索历史只记搜得到的名字 */
  function wbResolve(q) { const k1 = nz(q || ''), k0 = k1.replace(/^[@#＃]+|[#＃]+$/g, ''); if (!k0) return null;
    const tk = Object.keys((C.terms || {}).weibo || {}).find(n => nz(n) === k1 || nz(n) === k0); if (tk) return { kind: 'term', id: C.terms.weibo[tk], name: tk };
    const ak = Object.keys(C.wbAccounts || {}).find(n => nz(n) === k0); if (ak) return { kind: 'acc', id: C.wbAccounts[ak], name: ak };
    const tp = Object.keys(C.wbTopics || {}).find(n => nz(n) === k0); if (tp) return { kind: 'topic', id: C.wbTopics[tp], name: '#' + tp + '#' };
    return null; }
  /* 微博搜索框里的词（V3.65）：电脑自己的浏览器里（整页模式）每个标签页各记各的（sessionStorage，刷新还在，别的标签页不受影响）；游戏桌面上的浏览器用存档里的 */
  const WBQ_KEY = 'yd2_wbq';
  const wbQ = () => { if (PAGE()) { try { return sessionStorage.getItem(WBQ_KEY) || ''; } catch (e) { return S.q.WBS || ''; } } return S.q.WBS || ''; };
  const setWbQ = q => { q = q || ''; clearDrafts('search:WBS|'); if (PAGE()) { try { if (q) sessionStorage.setItem(WBQ_KEY, q); else sessionStorage.removeItem(WBQ_KEY); return; } catch (e) {} } S.q.WBS = q; };
  function wbTopicCard(k, name) { const tx = (D.text[k] || {}).text || ''; const st = (/阅读\s*[\d.]+\s*万?[^\n]*?讨论\s*[\d.]+\s*万?/.exec(tx) || [''])[0]; return '<div class="wbs-res"><a class="wbs-user wbs-topic" data-go="' + k + '" href="#/p/' + k + '" target="_blank" rel="noopener"><span class="wbs-av wbs-tag">#</span><div class="wbs-u"><b>#' + esc(name) + '#</b>' + (st ? '<small>' + esc(st.replace(/\s+/g, ' ')) + '</small>' : '') + '</div><span class="wbs-go">查看话题 ›</span></a></div>'; }
  function wbSearchHTML() {
    const q = wbQ();
    const hot = '<div class="wbs-box"><h4>🔥 微博热搜</h4><ol class="wbs-hot">' + WB_HOT.map(([t, tag], i) => '<li><i class="n' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</i><span>' + esc(t) + '</span>' + (tag ? '<em class="' + (tag === '热' ? 'hot' : 'new') + '">' + tag + '</em>' : '') + '</li>').join('') + '</ol></div>';
    const hl = (S.wbHist || []).filter(t => wbResolve(t));   /* 老存档里搜不到的词不显示 */
    const hist = hl.length ? '<div class="wbs-box"><h4>🕘 搜索历史<span class="wbs-clr" data-act="wbhclr">清空</span></h4><div class="wbs-chips">' + hl.map(t => '<span class="wbs-chip" data-act="wbq:' + encodeURIComponent(t) + '">' + esc(t) + '</span>').join('') + '</div></div>' : '';
    let res = '';
    if (q) { const r = wbResolve(q); const hit = r && r.kind === 'term' ? r.id : null, acc = r && r.kind === 'acc' ? r.id : null, tp = r && r.kind === 'topic' ? r.id : null;
      const tabs = on => '<div class="wbs-tabs"><span' + (on === 'u' ? ' class="on"' : '') + '>用户</span><span' + (on === 't' ? ' class="on"' : '') + '>话题</span></div>';
      if (hit) { S.seen[hit] = 1; save(); res = tabs('u') + wbUsersHTML(hit); }
      else if (acc) res = tabs('u') + '<div class="wbs-res">' + wbUserCard(acc) + '</div>';
      else if (tp) res = tabs('t') + wbTopicCard(tp, r.name.replace(/#/g, ''));
      else res = '<div class="wbs-none"><b>抱歉，未找到「' + esc(q) + '」相关结果。</b><p class="muted">没有找到相关的微博用户或话题，换个词试试，或者看看大家都在搜什么。</p></div>' + hot; }
    /* 专门的微博搜索页（V3.63）：Edge 收藏夹里的"微博"点开就是这里；搜索前是大搜索框、搜索历史、热搜榜 */
    return '<div class="wbs"><div class="wbs-top"><div class="wbs-logo" data-act="wbhome" title="回到微博搜索">微博<small>搜索</small></div><form class="wbs-form" data-search="WBS"><input name="q" value="' + esc(q) + '" placeholder="搜索微博用户、话题" autocomplete="off"><button class="btn">搜索</button></form></div>' + (q ? res : hist + hot) + '</div>';
  }
  /* 收藏夹：微博（开局就有，点开是微博搜索页）、许禾自己的两个学校书签（只能校园网访问，点了提示连 VPN），加上玩家在游戏里收藏的网页 */
  const CAMPUS_MSG = '教务系统、图书馆电子资源仅限校园网访问。';
  const FAVNAME = { M0: 'Outlook – 登录' };
  const favName = id => FAVNAME[id] || short(id).replace(/^(微博|Outlook|博客|知文心理|员工系统|来访者中心|警务通)：/, '$1 – ');
  function edgeHTML() {
    const base = [['🎓', '澜城大学教务管理系统'], ['📚', '澜城大学图书馆 · 电子资源']];
    const mine = (S.favs || []).filter(k => N[k] && canOpen(k));
    return '<div class="edge"><div class="edge-logo">Microsoft Edge</div><p class="muted">在地址栏输入网址，或者从收藏夹打开。看到想留着的网页，点地址栏右边的星星收藏，星星变成金色就是收藏好了；再点一下取消收藏。</p><h3>收藏夹</h3>' +
      '<div class="edge-h edge-fav edge-top" data-act="wbopen"><span class="ei"><span class="wx-card-wb">微</span></span><span class="et">微博 – 随时随地发现新鲜事</span></div>' +
      base.map(([ic, t, go]) => '<div class="edge-h edge-fav" ' + (go ? 'data-go="' + go + '"' : 'data-act="campus"') + '><span class="ei">' + ic + '</span><span class="et">' + esc(t) + '</span></div>').join('') +
      mine.map(k => '<div class="edge-h edge-fav" data-go="' + k + '"><span class="ei">' + tabIcon(k) + '</span><span class="et">' + esc(favName(k)) + '</span></div>').join('') +
      '</div>';
  }
  function reportHTML() {
    const R = C.report;
    const okc = c => c.startsWith('solved:') ? !!S.solved[c.slice(7)] : c.startsWith('seen:') ? !!S.seen[c.slice(5)] : c.startsWith('trig:') ? !!(TRIG[c.slice(5)] && TRIG[c.slice(5)]()) : true;
    const opts = R.suspects.filter(([, cond]) => !cond || cond.split('&').every(okc)).map(([nm]) => nm);
    const sel = (S.rsel || []).filter(x => opts.includes(x));
    return '<div class="mini rep"><div class="mini-h">网上报警 · 案件线索</div><form class="form" data-report="1"><div class="rep-q">涉嫌人员（可多选）</div>' +
      opts.map(o => '<label class="chk"><input type="checkbox" name="who" value="' + esc(o) + '"' + (sel.includes(o) ? ' checked' : '') + '> ' + esc(o) + '</label>').join('') +
      '<button class="btn">提交</button><div class="err" hidden></div></form><p class="muted">请如实填写。故意报假警须承担法律责任。</p></div>';
  }

  /* ---------- 桌面（第一版的样子：图标、任务栏、程序窗口） ---------- */
  const WXSVG = s => '<svg viewBox="0 0 48 48" width="' + s + '" height="' + s + '" style="vertical-align:' + (s < 20 ? '-2px' : '0') + '"><rect width="48" height="48" rx="11" fill="#07C160"/><ellipse cx="20" cy="21" rx="12" ry="10" fill="#fff"/><path d="M13 29l-2 5 6-3z" fill="#fff"/><circle cx="16" cy="19" r="1.6" fill="#07C160"/><circle cx="24" cy="19" r="1.6" fill="#07C160"/><ellipse cx="31" cy="29" rx="10" ry="8.5" fill="#fff" stroke="#07C160" stroke-width="1.5"/><path d="M37 35l2 4-5-2z" fill="#fff"/><circle cx="28" cy="28" r="1.3" fill="#07C160"/><circle cx="34" cy="28" r="1.3" fill="#07C160"/></svg>';
  const APPS = {
    wx: { name: '微信', ic: WXSVG(14), big: WXSVG(44), pos: [150, 18] },
    ds: { name: 'DeepSeek Harness', ic: '🐋', big: '🐋', pos: [200, 34], dark: true },
    br: { name: 'Microsoft Edge', ic: '<i class="edge-ico"></i>', big: '<span class="edge-big"></span>', pos: [250, 24] },
    vpn: { name: '灯塔加速器', ic: '🗼', big: '🗼', pos: [330, 90] }
  };
  function desktop() {
    const keys = ['wx', 'ds', 'br'].concat(S.vpnInstalled ? ['vpn'] : []);
    const top = topApp();
    return '<div class="desk">' + keys.map(k => '<div class="icon" data-open="' + k + '"><div class="ico">' + APPS[k].big + '</div>' + (k === 'wx' && wxAnyUnread() ? '<span class="ico-dot"></span>' : '') + '<div class="iname">' + esc(APPS[k].name) + '</div></div>').join('') + '</div>' +
      '<div class="taskbar"><span class="who">许禾的电脑</span><span class="tb-reset" data-act="reset" title="清空进度，从头开始">⟲ 重新开始</span><span class="tasks">' +
      U.order.map(k => '<span class="task' + (k === top ? ' on' : '') + (geo(k).min ? ' min' : '') + '" data-act="task:' + k + '">' + APPS[k].ic + (PT() ? '' : ' ' + esc(APPS[k].name)) + (k === 'wx' && wxAnyUnread() ? '<i class="tb-dot"></i>' : '') + '</span>').join('') +
      '</span><span class="clock">' + (PT() ? '' : esc(D.meta.date) + '　') + esc(nowTime()) + (S.vpn ? (PT() ? '　🗼' : '　🗼 已连接') : '') + '</span></div>';   /* V2.22：竖版任务栏不写日期 */
  }
  /* Edge 窗口：标签栏、地址栏、网页 */
  function edgeWin() {
    const t = U.tabs[U.tab]; if (!t) return '';
    const id = t.id; const th = themeOf(id);
    const url = id === 'EDGE' ? '' : id === 'WBS' ? (wbQ() ? 's.veibo.lc/user?q=' + encodeURIComponent(wbQ()) : 's.veibo.lc') : (URLS[th] || URLS.plain)(id);
    const tabs = '<div class="btab-list">' + U.tabs.map((x, i) => '<span class="btab' + (i === U.tab ? ' on' : '') + '" data-act="tab:' + i + '" title="' + esc(title(x.id)) + '">' + tabIcon(x.id) + '<span class="btt">' + esc(tabTitle(x.id)) + '</span><i class="bx" data-act="tclose:' + i + '" title="关闭标签页">×</i></span>').join('') + '</div><span class="bplus" data-act="tnew" title="新建标签页">＋</span>';
    return '<div class="browser"><div class="btabs">' + tabs + '</div><div class="addr"><button data-act="bback"' + (t.back.length ? '' : ' disabled') + ' title="后退">‹</button><button data-act="bfwd"' + ((t.fwd || []).length ? '' : ' disabled') + ' title="前进">›</button><button data-act="brefresh" title="刷新">⟳</button><span class="lock">🔒</span><form class="urlform" data-addr="1" data-for="t' + t.k + ':' + esc(t.id) + '"><input name="u" class="url" value="' + esc(url) + '" placeholder="搜索或输入 Web 地址" autocomplete="off" spellcheck="false"></form>' + (id === 'EDGE' ? '' : favStar(id)) + '</div><div class="bview th-' + th + '">' + pageHTML(id) + '</div></div>';
  }
  function winHTML(k) {
    const A = APPS[k];
    const body = k === 'br' ? edgeWin() : pageHTML(U.pages[k]);
    return '<div class="win app-' + k + (A.dark ? ' dark' : '') + '"><div class="titlebar"><span class="ti">' + A.ic + '</span><span>' + esc(A.name) + '</span><button class="tb-min" data-act="wmin:' + k + '" title="最小化">—</button><button class="tb-max" data-act="wmax:' + k + '" title="最大化">▢</button><button class="tb-close" data-act="wclose:' + k + '" title="关闭">✕</button></div><div class="wbody flush">' + body + '</div></div>';
  }
  function siteFoot(id, th) {
    const F = {
      news: '澜城晚报社 主办　｜　新闻热线 0571-8888 0000　｜　互联网新闻信息服务许可证 33120180001',
      gov: '澜城市公安局 主办　｜　紧急报警请拨打 110　｜　网站标识码 3301000001',
      clinic: '知文心理工作室　｜　北站路 18 号 3 楼　｜　心理援助热线 400-161-9995',
      court: '最高人民法院 主办　｜　中国裁判文书网',
      corp: '澜城燃气有限公司　｜　24 小时抢修热线 96777',
      blog: '© 2024—2026 夏语冰的小破站　｜　Powered by 小破站',
      forum: '澜城钓友会 · 论坛　｜　理性发言，文明垂钓',
      zhihu: '知乎 · 有问题，就会有答案',
      txl: '老同学 · 让走散的同学重新聚在一起',
      edu: '澜城大学 信息化办公室'
    };
    if (id === 'F1') return '<div class="sfoot"><div class="shi">澜城晚报社 主办　｜　澜城社区 · 理性发言，文明垂钓　｜　互联网新闻信息服务许可证 33120180001</div></div>';
    return F[th] ? '<div class="sfoot"><div class="shi">' + F[th] + '</div></div>' : '';
  }
  function siteHead(id, th) {
    const box = (cls, inner) => '<div class="sh ' + cls + '"><div class="shi">' + inner + '</div></div>';
    const H = {
      news: box('sh-news', '<b>澜城晚报</b><span>LANCHENG EVENING NEWS　·　澜城日报社旗下</span><em>2026 年 11 月 13 日　星期五</em>') + '<div class="sh-newsnav"><div class="shi"><span>首页</span><span>城事</span><span>社会</span><span>民生</span><span>教育</span><span>文体</span><span>评论</span></div></div>',
      weibo: box('sh-weibo', '<b class="wb-home" data-act="wbhome" title="回到微博搜索">微博</b><span class="wb-sbox" data-act="wbhome">🔍 ' + (id === 'WBS' ? '搜索微博用户、话题' : '大家都在搜：初雪') + '</span><span class="wb-nav">首页　视频　发现</span><span class="wb-me">' + wbAv('禾禾', 'wb-mav') + '<i>禾禾</i></span>'),
      forum: id === 'F1' ? box('sh-news', '<b>澜城晚报</b><span>LANCHENG EVENING NEWS　·　澜城社区</span><em>2026 年 11 月 13 日　星期五</em>') + '<div class="sh-newsnav"><div class="shi"><span>首页</span><span>城事</span><span>社会</span><span>民生</span><span>教育</span><span>文体</span><span>评论</span><span class="on">社区</span></div></div>' : box('sh-forum', '<b>' + (id === 'TXL' ? '白鹭渡小学 2005 届 · 同学录' : '澜城钓友会') + '</b><span>' + (id === 'TXL' ? 'tongxue.lc' : '论坛 · 北坝夜钓') + '</span>'),
      gov: box('sh-gov', '<b>🛡 澜城市公安局</b><span>LANCHENG PUBLIC SECURITY BUREAU</span>'),
      court: box('sh-court', '<b>⚖ 中国裁判文书网</b><span>澜城市</span>'),
      corp: box('sh-corp', '<b>🔥 澜城燃气有限公司</b><span>首页　新闻公告　客户服务　安全用气</span>'),
      archive: box('sh-archive', '<b>📼 网页时光机</b><span>pastweb.lc · 这个页面的存档来自 2005-06-09</span>'),
      clinic: box('sh-clinic', '<b>🌿 知文心理</b><span>哀伤辅导 · 创伤疗愈 · 表达性写作</span>' + (S.seen.C0 && id !== 'C0' ? '<a class="lk sh-home" data-go="C0">返回首页</a>' : '')),
      mail: box('sh-mail', '<b>Outlook</b><span class="ml-sbox">🔍 搜索</span>'),
      blog: box('sh-blog', '<b>夏语冰的小破站</b><span>www.yubing.blog.lc</span>' + (S.seen.B0 && id !== 'B0' ? '<a class="lk sh-home" data-go="B0">首页</a>' : '')),
      blogadmin: box('sh-adm', '<b>小破站 · 后台管理</b><span>www.yubing.blog.lc/admin</span>'),
      txl: box('sh-txl', '<b>老同学</b><span>同学录 · 校友录</span><span class="txl-nav">首页　我的班级　找同学</span>'),
      zhihu: box('sh-zhihu', '<b>知乎</b><span class="zh-sbox">🔍 哪一种雨最“潮”？</span><span class="zh-nav">首页　会员　发现　等你来答</span>'),
      qc: box('sh-qc', '<b>文渊</b><span>档案数字化加工管理系统 V3.2　｜　城北分局卷宗数字化项目</span>'),
      jwt: box('sh-jwt', '<b>警务通 2.0</b><span>澜城市公安局 · 内部办公</span>'),
      edu: box('sh-edu', '<b>澜城大学</b><span>邮件系统</span>')
    };
    return H[th] || '';
  }

  /* ---------- 路由与窗口 ---------- */
  if (!S.ui || !S.ui.pages) S.ui = { order: [], geo: {}, pages: { wx: 'W0', ds: 'H0', vpn: 'V0' }, tabs: [], tab: 0, tk: 0 };
  let U = S.ui;
  /* 改版后老存档里可能还开着已经删掉的页面：读进来时清掉，免得一打开就白屏 */
  function sanitizeUI() {
    const PAGE0 = { wx: 'W0', ds: 'H0', vpn: 'V0' };
    if (!U.pages) U.pages = {};
    if (U.pages) delete U.pages.dt;
    Object.keys(U.pages).forEach(k => { if (!N[U.pages[k]]) { if (PAGE0[k]) U.pages[k] = PAGE0[k]; else delete U.pages[k]; } });
    Object.keys(PAGE0).forEach(k => { if (!U.pages[k]) U.pages[k] = PAGE0[k]; });
    U.tabs = (U.tabs || []).filter(t => t && N[t.id]).map(t => Object.assign(t, { back: (t.back || []).filter(x => N[x]), fwd: (t.fwd || []).filter(x => N[x]) }));
    if (!(U.tab >= 0 && U.tab < U.tabs.length)) U.tab = Math.max(0, U.tabs.length - 1);
    U.order = (U.order || []).filter(k => APPS[k]);
    if (!U.geo) U.geo = {};
    if (S.endView && !N[S.endView]) S.endView = null;
  }
  sanitizeUI();
  const geo = k => (U.geo[k] = U.geo[k] || {});
  const topApp = () => { const vis = U.order.filter(k => !geo(k).min && (k !== 'br' || U.tabs.length)); return vis[vis.length - 1] || ''; };
  let cur = 'D1';
  const syncCur = () => { const k = topApp(); cur = !k ? 'D1' : k === 'br' ? ((U.tabs[U.tab] || {}).id || 'D1') : U.pages[k]; };
  function focusApp(k) { U.order = U.order.filter(x => x !== k).concat(k); geo(k).min = false; }
  function go(id, mode) {
    const listClick = WX_CLICK === id; WX_CLICK = null;   /* V3.97：是玩家在微信列表里点的，还是通知、提示替玩家打开的 */
    clearDrafts('addr:');   /* V3.88：换页了，地址栏里没回车的半截网址不留 */
    if (!N[id]) return;
    if (!PAGE() && app.querySelector('.wwrap')) RENDER_SNAP = { m: snapScroll(), t: Date.now() };
    if (PAGE()) {
      if (!canOpen(id)) { toast('这个页面现在还打不开。'); return; }
      if (appOf(id) !== 'br') { toast('请回到许禾的电脑上继续。'); return; }
      if (mode === 'same' || mode === 'focus') { S.seen[id] = 1; save(); location.hash = '#/p/' + encodeURIComponent(id); }
      else openReal(id);
      return;
    }
    if (id === 'D1') { U.order.forEach(k => { geo(k).min = true; }); save(); syncCur(); render(); return; }
    if (!canOpen(id)) { toast('这个页面现在还打不开。'); return; }
    if (N[id].kind === 'ending') { S.endView = id; S.seen[id] = 1; save(); render(); return; }
    const k = appOf(id);
    if (k === 'br') {
      mode = mode || 'new';
      if (mode === 'focus') { const i = U.tabs.findIndex(t => t.id === id); if (i >= 0) { U.tab = i; mode = 'none'; } else mode = 'new'; }
      if (mode === 'new' || !U.tabs.length) {   /* 和浏览器一样：从哪个标签点开的，新标签就插在它右边；关掉新标签回到它 */
        const op = U.order.includes('br') ? U.tabs[U.tab] : null; const tab = { id, back: [], fwd: [], k: ++U.tk, op: op ? op.k : 0 };
        if (op) { U.tabs.splice(U.tab + 1, 0, tab); U.tab++; } else { U.tabs.push(tab); U.tab = U.tabs.length - 1; }
      } else if (mode === 'same') { const t = U.tabs[U.tab]; if (t.id !== id) { t.back.push(t.id); t.fwd = []; t.id = id; } }
    } else { if (k === 'wx' && listClick && U.pages.wx && U.pages.wx !== id) wxRead(U.pages.wx); U.pages[k] = id; }   /* V3.95／V3.97：玩家从一个对话点到别的对话，离开的那个算读过 */
    focusApp(k);
    if (k === 'wx' && !listClick) S.seen[id] = 1;   /* V3.97：通知、提示替玩家打开的对话只记"打开过"，不算读过，红点留着 */
    else wxRead(id);   /* 玩家在列表里点开（或再点一下）这个对话：读过 */
    save(); syncCur();
    if (location.hash !== '#/' + id) history.replaceState(null, '', '#/' + id);
    render();
    checkTriggers();
  }
  function closeTab(i) {
    const t = U.tabs[i]; const wasActive = i === U.tab;
    U.tabs.splice(i, 1);
    if (!U.tabs.length) { U.order = U.order.filter(x => x !== 'br'); U.tab = 0; }
    else if (wasActive) { const oi = U.tabs.findIndex(x => x.k === t.op); U.tab = oi >= 0 ? oi : Math.min(i, U.tabs.length - 1); }
    else if (i < U.tab) U.tab--;
    save(); syncCur(); render();
  }
  const TABICON = { search: '🐋', news: '📰', ncnews: '📰', weibo: '🔴', forum: '💬', gov: '🛡', court: '⚖', corp: '🔥', archive: '📼', clinic: '🌿', clinicsys: '🌿', mail: '✉', blog: '✎', blogadmin: '⚙', qc: '🗂', jwt: '👮', edu: '🎓', vpn: '🗼', report: '🚨', mini: '🚨', plain: '🌐' };
  function tabTitle(id) {
    if (id === 'EDGE') return '新建标签页';
    if (id === 'WBS') return '微博搜索';
    const t = cleanTitle(id); return t.length > 18 ? t.slice(0, 18) + '…' : t;
  }
  const tabIcon = id => id === 'EDGE' ? '<i class="edge-ico"></i>' : (TABICON[themeOf(id)] || '🌐');
  function renderPage() {
    { const am = /^#\/p\/([^?]+)\?(?:.*&)?a=([^&]*)/.exec(location.hash); if (am) { const pid = decodeURIComponent(am[1]), key = decodeURIComponent(am[2]); (S.sel = S.sel || {})[pid] = /^\d+$/.test(key) ? +key : key; save(); history.replaceState(null, '', '#/p/' + am[1]); } }   /* V3.89：右键新标签页打开小破站的某篇文章：先翻到这篇，再把地址里的 ?a= 去掉 */
    const id = pageId();
    if (!N[id] || appOf(id) !== 'br' || !canOpen(id)) { document.title = '无法访问此页面'; app.innerHTML = '<div class="pageonly"><div class="pg-missing"><h2>无法访问此页面</h2><p>这个网页现在还打不开。回到许禾的电脑上，先找到通往它的链接或搜索结果。</p></div></div>'; return; }
    if (!S.seen[id]) { S.seen[id] = 1; save(); }
    document.title = short(id).replace(/^(微博|卷宗|卷宗文书|诊所文章|Outlook|警务通|员工系统|来访者中心|博客)：/, '');
    const purl = id === 'EDGE' ? '' : id === 'WBS' ? (wbQ() ? 's.veibo.lc/user?q=' + encodeURIComponent(wbQ()) : 's.veibo.lc') : (URLS[themeOf(id)] || URLS.plain)(id);
    const bar = '<div class="pg-bar"><span class="pg-e"><i class="edge-ico"></i></span><form class="urlform pg-url" data-addr="1" data-for="p:' + esc(id) + '"><span class="lock">🔒</span><input name="u" class="url" value="' + esc(purl) + '" placeholder="在这里输入网址（游戏里的网址要在这里输，不要用浏览器上面的地址栏）" autocomplete="off" spellcheck="false"><button class="btn">前往</button></form>' + (id === 'EDGE' ? '' : favStar(id)) + '<a class="pg-favs" data-go="EDGE" title="收藏夹">' + listIcon + '收藏夹</a></div>';
    snapDrafts(app); app.innerHTML = '<div class="pageonly th-' + themeOf(id) + '">' + bar + pageHTML(id) + '</div>'; restoreDrafts(app);
  }
  /* 重画前记下每个窗口里各滚动区域的位置；重画后如果还是同一页就放回去，换了页才回到顶部 */
  const SCROLLERS = '.bview, .ol-list, .ol-reader, .wx-body, #dsconv, .btab-list';
  function pageKeyOf(k) { return k === 'br' ? ((U.tabs[U.tab] || {}).id || '') : (U.pages[k] || ''); }
  function snapScroll() {
    const m = { __any: {} };
    app.querySelectorAll('.wwrap').forEach(w => { const k = w.dataset.app; const pid = pageKeyOf(k); m.__any[k + '|' + pid] = snapAny(w); w.querySelectorAll(SCROLLERS).forEach((el, i) => { m[k + '|' + (el.classList.contains('btab-list') ? '' : pid) + '|' + i] = { t: el.scrollTop, l: el.scrollLeft, h: el.scrollHeight }; }); });
    return m;
  }
  function restoreScroll(m) {
    app.querySelectorAll('.wwrap').forEach(w => {
      const k = w.dataset.app; const pid = pageKeyOf(k);
      restoreAny(w, (m.__any || {})[k + '|' + pid]);   /* 其余滚动区域先放回去；下面几种固定区域（聊天自动到底等）再按原来的规则处理 */
      w.querySelectorAll(SCROLLERS).forEach((el, i) => {
        const old = m[k + '|' + (el.classList.contains('btab-list') ? '' : pid) + '|' + i];
        const chat = el.classList.contains('wx-body') && !el.classList.contains('mj') || el.id === 'dsconv';
        if (old) { if (chat && el.scrollHeight > old.h + 4) el.scrollTop = el.scrollHeight; else { el.scrollTop = old.t; el.scrollLeft = old.l; } }
        else if (chat) el.scrollTop = el.scrollHeight;
      });
    });
    const L = app.querySelector('.btab-list'); const on = L && L.querySelector('.btab.on');
    if (L && on) { const l = on.offsetLeft - L.offsetLeft, r = l + on.offsetWidth; if (l < L.scrollLeft) L.scrollLeft = Math.max(0, l - 8); else if (r > L.scrollLeft + L.clientWidth) L.scrollLeft = r - L.clientWidth + 8; }
  }
  /* 其余能滚动的区域（邮件列表、聊天列表、博客后台……）：按"类名＋同类名里的第几个"认，同一页就放回原来的位置 */
  const SKIP_CLS = /^(on|top|max|min|sel|active|open)$/;
  const skey = el => (el.id ? '#' + el.id : el.tagName) + '.' + String(el.className && el.className.baseVal != null ? el.className.baseVal : el.className || '').trim().split(/\s+/).filter(c => c && !SKIP_CLS.test(c)).join('.');
  function snapAny(root) { const m = {}, cnt = {}; if (!root) return m; root.querySelectorAll('*').forEach(el => { const k = skey(el); const i = cnt[k] = (cnt[k] || 0) + 1; if (el.scrollTop || el.scrollLeft) m[k + '@' + i] = [el.scrollTop, el.scrollLeft]; }); return m; }
  function restoreAny(root, m) { if (!root || !m) return; const cnt = {}; root.querySelectorAll('*').forEach(el => { const k = skey(el); const i = cnt[k] = (cnt[k] || 0) + 1; const v = m[k + '@' + i]; if (v) { el.scrollTop = v[0]; el.scrollLeft = v[1]; } }); }
  /* V3.88：①输入框里还没提交的内容，页面重画以后照样在——换窗口、切标签页、打开别的网页、别的标签页存档引起的重画都不丢；
     只记在内存里（按 F5 刷新就清空，V3.89），提交成功就清掉；地址栏按"哪个标签页的哪一页"分开记
     ②点加粗的词复制：先用各家浏览器都支持的老办法（选中一段隐藏文字再"复制"，http 地址也行），不行再用剪贴板接口（只有 https 和本机地址有）；
     真的复制成功才说"已复制"，两种都不行就把这个词选中，请玩家按 Ctrl+C */
  const DRAFT_KEY = 'yd2.drafts';
  const DRAFTS = {}; try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { }   /* V3.89：只记在内存里，按 F5 刷新就清空（和普通网页一样） */
  const saveDrafts = () => { };
  const draftable = el => !!(el && el.name && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|hidden|submit|button|file|image|reset)$/i.test(el.type || ''))));
  const formKeyOf = f => { const d = (f && f.dataset) || {}; return d.for ? 'addr:' + d.for : d.form ? 'form:' + d.form : d.lock ? 'lock:' + d.lock : d.search ? 'search:' + d.search : d.report ? 'report:' + d.report : ''; };
  const draftKey = el => { const fk = el && el.form ? formKeyOf(el.form) : ''; return fk ? fk + '|' + el.name : ''; };
  let DFOCUS = null, SUBMITTING = null;
  function snapDrafts(root) {
    (root || app).querySelectorAll('input, textarea').forEach(el => { if (!draftable(el) || (SUBMITTING && el.form === SUBMITTING)) return; const k = draftKey(el); if (!k) return; if (el.value !== el.defaultValue) DRAFTS[k] = el.value; else delete DRAFTS[k]; });
    const a = document.activeElement; DFOCUS = draftable(a) && app.contains(a) && draftKey(a) ? { k: draftKey(a), s: a.selectionStart, e: a.selectionEnd } : null;
    saveDrafts();
  }
  function restoreDrafts(root) {
    const own = Object.prototype.hasOwnProperty;
    (root || app).querySelectorAll('input, textarea').forEach(el => { if (!draftable(el)) return; const k = draftKey(el); if (!k) return; if (own.call(DRAFTS, k)) el.value = DRAFTS[k];
      if (DFOCUS && DFOCUS.k === k) { try { el.focus({ preventScroll: true }); if (DFOCUS.s != null && el.setSelectionRange) el.setSelectionRange(DFOCUS.s, DFOCUS.e); } catch (e) { } DFOCUS = null; } });
    DFOCUS = null;
  }
  function clearDrafts(prefix) { let ch = false; for (const k of Object.keys(DRAFTS)) if (k.indexOf(prefix) === 0) { delete DRAFTS[k]; ch = true; } if (ch) saveDrafts(); }
  document.addEventListener('input', ev => { const el = ev.target; if (!draftable(el)) return; const k = draftKey(el); if (!k) return; if (el.value !== el.defaultValue) DRAFTS[k] = el.value; else delete DRAFTS[k]; saveDrafts(); }, true);
  /* 提交：先清掉这个表单的记录；提交完如果还停在这个表单上（密码错了之类），再把框里现有的内容记回来 */
  document.addEventListener('submit', ev => { const f = ev.target; const fk = formKeyOf(f); if (!fk) return; clearDrafts(fk + '|'); SUBMITTING = f;
    setTimeout(() => { if (SUBMITTING === f) SUBMITTING = null; if (!f.isConnected) return; f.querySelectorAll('input, textarea').forEach(el => { if (!draftable(el)) return; const k = draftKey(el); if (k && el.value !== el.defaultValue) DRAFTS[k] = el.value; }); saveDrafts(); }, 0); }, true);
  function copyText(v, el) {
    let done = false;
    try {
      const ta = document.createElement('textarea'); ta.value = v; ta.setAttribute('readonly', ''); ta.setAttribute('aria-hidden', 'true');
      ta.style.cssText = 'position:fixed;left:0;top:0;width:2em;height:2em;margin:0;padding:0;border:0;outline:0;box-shadow:none;background:transparent;opacity:0;font-size:16px;z-index:-1';
      const prev = document.activeElement; document.body.appendChild(ta); ta.focus({ preventScroll: true }); ta.select(); try { ta.setSelectionRange(0, v.length); } catch (e) { }
      done = !!document.execCommand('copy');
      document.body.removeChild(ta); if (prev && prev !== document.body && typeof prev.focus === 'function') { try { prev.focus({ preventScroll: true }); } catch (e) { } }
    } catch (e) { done = false; }
    if (done) { toast('已复制「' + v + '」'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) { navigator.clipboard.writeText(v).then(() => toast('已复制「' + v + '」'), () => copyFail(v, el)); return; }
    copyFail(v, el);
  }
  function copyFail(v, el) { try { const r = document.createRange(); r.selectNodeContents(el); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch (e) { } toast('这个浏览器不让网页直接复制。已经帮你选中「' + v + '」，按 Ctrl+C（苹果电脑按 ⌘C）复制。'); }
  let PAGE_KEY = '';   /* 整页模式：上一次画的是哪一页（同一页重画才放回滚动位置） */
  /* 画完以后补两样（V3.64）：①微博页面里的链接（评论人、@、搜索结果）补上真地址，右键能用浏览器自己的"在新标签页／新窗口中打开"，中键也行；左键照旧由游戏打开新标签页
     ②所有密码框加一个小眼睛：点一下看明文，再点藏起来（方便核对有没有输错） */
  const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path class="pw-slash" d="M3 21 21 3" stroke="currentColor" stroke-width="1.8"/></svg>';
  function enhance(root) {
    root.querySelectorAll('.wb-layout a[data-go]:not([href]), .wbs a[data-go]:not([href])').forEach(a => { const id = a.getAttribute('data-go'); if (!N[id] || appOf(id) !== 'br') return; a.setAttribute('href', '#/p/' + encodeURIComponent(id)); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); });
    root.querySelectorAll('.blg a[data-go]:not([href])').forEach(a => { const id = a.getAttribute('data-go'); if (!N[id] || appOf(id) !== 'br') return; a.setAttribute('href', '#/p/' + encodeURIComponent(id)); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); });   /* V3.89：小破站的"管理""首页"等 */
    root.querySelectorAll('.blg a[data-act^="selgo:B2:"]:not([href]), .blg a[data-act^="sel:B2:"]:not([href])').forEach(a => { const k = a.getAttribute('data-act').split(':')[2]; a.setAttribute('href', '#/p/B2?a=' + encodeURIComponent(k)); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); });   /* V3.89：小破站每篇文章（地址带 ?a=第几篇） */
    root.querySelectorAll('.e3-last:not([data-io])').forEach(p => { p.dataset.io = '1'; if (!('IntersectionObserver' in window)) { p.classList.add('go'); return; } const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { p.classList.add('go'); io.disconnect(); } }, { threshold: 0.6 }); io.observe(p); });   /* V3.99：结局三最后一句滚到眼前，流星划过一次 */
    root.querySelectorAll('input[type="password"]:not([data-eye])').forEach(i => { i.setAttribute('data-eye', '1'); const w = document.createElement('span'); w.className = 'pw-wrap'; i.parentNode.insertBefore(w, i); w.appendChild(i); const b = document.createElement('button'); b.type = 'button'; b.className = 'pw-eye'; b.title = '显示密码'; b.setAttribute('aria-label', '显示密码'); b.innerHTML = EYE; w.appendChild(b); });
  }
  let ENH = false; new MutationObserver(() => { if (ENH) return; ENH = true; queueMicrotask(() => { ENH = false; enhance(app); }); }).observe(app, { childList: true, subtree: true });
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('.pw-eye'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); const i = b.parentNode.querySelector('input'); if (!i) return; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.classList.toggle('on', show); b.title = show ? '隐藏密码' : '显示密码'; b.setAttribute('aria-label', b.title); i.focus(); }, true);
  let RENDER_SNAP = null;
  function render() {
    if (REVIEW()) { const rid = location.hash.split('/').pop(); document.title = '审阅 · ' + D.endings[rid].title; app.innerHTML = endingHTML(rid, true); const en = app.querySelector('.ending'); if (en) en.scrollTop = 0; return; }
    if (PAGE()) { const same = PAGE_KEY === location.hash; const keep = same ? snapAny(app) : null; renderPage(); PAGE_KEY = location.hash; if (keep) restoreAny(app, keep); return; }
    document.title = '许禾的电脑 · 冬夜流星';
    if (!S.started) { app.innerHTML = introHTML(); return; }
    if (S.endView) { app.innerHTML = endingHTML(S.endView); return; }
    syncCur();
    const top = topApp();
    const wins = U.order.map((k, z) => {
      const g = geo(k); if (g.min) return ''; if (k === 'br' && !U.tabs.length) return '';
      const [x, y] = APPS[k].pos;
      const st = g.max ? '' : 'left:' + (g.x != null ? g.x : x) + 'px;top:' + (g.y != null ? g.y : y) + 'px;' + (g.w ? 'width:' + g.w + 'px;height:' + g.h + 'px;' : '');
      return '<div class="wwrap' + (k === top ? ' top' : '') + (g.max ? ' max' : '') + '" data-app="' + k + '" style="' + st + 'z-index:' + (10 + z) + '">' + winHTML(k) + '<i class="wr-h" data-rs="se" title="拖动调整大小"></i>' + (k === 'wx' || k === 'ds' ? '<i class="wr-h nw" data-rs="nw"></i><i class="wr-h ne" data-rs="ne"></i><i class="wr-h sw" data-rs="sw"></i>' : '') + '</div>';   /* V2.21z7：微信、DeepSeek Harness 四个角都能拖 */
    }).join('');
    const snap = (RENDER_SNAP && Date.now() - RENDER_SNAP.t < 300) ? RENDER_SNAP.m : snapScroll(); RENDER_SNAP = null;
    snapDrafts(app); app.innerHTML = desktop() + '<div class="wins">' + wins + '</div>';
    restoreScroll(snap); restoreDrafts(app);
  }
  /* 拖动标题栏移动窗口，拖角改大小（V2.21z7：微信、DeepSeek Harness 四个角都能拖，别的窗口只有右下角），双击标题栏最大化 */
  document.addEventListener('pointerdown', e => {
    if (e.button !== 0 || PT()) return;   /* V2.22：竖版窗口占满整屏，不拖不改大小 */
    const tb = e.target.closest('.wwrap .titlebar'); const rs = e.target.closest('.wwrap > .wr-h');
    if (!tb && !rs) return; if (tb && e.target.closest('button,[data-act],[data-go],input,form')) return;
    const ww = e.target.closest('.wwrap'); if (!ww || ww.classList.contains('max')) return;
    const area = document.querySelector('.wins').getBoundingClientRect(); const r = ww.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY, ox = r.left - area.left, oy = r.top - area.top, ow = r.width, oh = r.height; let moved = false;
    const mv = ev => { const dx = ev.clientX - sx, dy = ev.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; if (!moved) return;
      if (tb) { ww.style.left = Math.max(120 - ow, Math.min(area.width - 120, ox + dx)) + 'px'; ww.style.top = Math.max(0, Math.min(area.height - 40, oy + dy)) + 'px'; }
      else { const d = rs.getAttribute('data-rs') || 'se', MW = 440, MH = 300, R0 = ox + ow, B0 = oy + oh; let L = ox, T = oy, Rr = R0, Bb = B0;   /* V2.21z7：拖哪个角，哪个角跟着走，对角不动；最小 440×300，不拖出桌面 */
        if (d.includes('e')) Rr = Math.min(Math.max(area.width, R0), Math.max(ox + MW, R0 + dx)); if (d.includes('w')) L = Math.max(Math.min(0, ox), Math.min(R0 - MW, ox + dx));
        if (d.includes('s')) Bb = Math.min(Math.max(area.height, B0), Math.max(oy + MH, B0 + dy)); if (d.includes('n')) T = Math.max(0, Math.min(B0 - MH, oy + dy));
        ww.style.left = L + 'px'; ww.style.top = T + 'px'; ww.style.width = (Rr - L) + 'px'; ww.style.height = (Bb - T) + 'px'; } };
    const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.body.classList.remove('wdrag'); if (!moved) return; const r2 = ww.getBoundingClientRect(); Object.assign(geo(ww.dataset.app), { x: Math.round(r2.left - area.left), y: Math.round(r2.top - area.top), w: Math.round(r2.width), h: Math.round(r2.height), max: false }); save(); };
    document.body.classList.add('wdrag'); document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
  });
  document.addEventListener('dblclick', e => { const tb = e.target.closest('.wwrap .titlebar'); if (!tb || e.target.closest('button') || PT()) return; const k = tb.closest('.wwrap').dataset.app; geo(k).max = !geo(k).max; save(); render(); });
  function introHTML() {
    /* V2.20：开场整页一起出来——晚报标题、三人群两条消息的小卡片、几句叙述、一句加粗的问话，最后是"打开电脑"。config 里每行开头的〔报〕〔群〕〔陶雨〕〔系统〕〔问〕决定怎么画，没有标记的是叙述 */
    let clip = '', chat = '', nar = '';
    for (const ln of D.intro) {
      const m = /^〔(报|群|陶雨|系统|问)〕(.*)$/.exec(ln);
      if (!m) { nar += '<p>' + esc(ln) + '</p>'; continue; }
      const k = m[1], t = m[2];
      if (k === '报') { const sp = t.split('｜'); clip = '<div class="intro-clip"><div class="src">' + esc(sp[0]) + '</div><div class="hl">' + esc(sp[1] || '') + '</div></div>'; }
      else if (k === '群') chat += '<div class="hd">' + esc(t) + '</div>';
      else if (k === '陶雨') chat += '<div class="m"><span class="av" style="background-image:url(img/avatars/taoyu.jpg)"></span><div class="b">' + esc(t) + '</div></div>';
      else if (k === '系统') chat += '<div class="sys">' + esc(t) + '</div>';
      else nar += '<p class="q">' + esc(t) + '</p>';
    }
    return '<div class="intro"><div class="intro-in"><div class="meteor"></div><h1>冬夜流星</h1>' + clip + (chat ? '<div class="intro-chat">' + chat + '</div>' : '') + '<div class="intro-nar">' + nar + '</div><span class="btn" data-act="start">打开电脑</span>' + creditsHTML('intro') + '</div></div>';
  }

  /* V2.21u（用户）：点开的大图能继续放大——滚轮放大缩小（以鼠标为中心，触控板双指也行）、放大后按住拖动、右上角＋－还原×、双击放大／还原、Esc 关；点黑色空白处关（拖动松手不关），后面的页面不跟着滚 */
  function openZoom(src) {
    const old = document.querySelector('.ph-lightbox'); if (old) old.remove();
    const lb = document.createElement('div'); lb.className = 'ph-lightbox';
    lb.innerHTML = '<img class="lb-img" src="' + esc(src) + '" alt="" draggable="false"><div class="lb-tools"><button type="button" data-z="in" title="放大">＋</button><button type="button" data-z="out" title="缩小">－</button><button type="button" data-z="reset" title="还原">还原</button><button type="button" data-z="close" title="关闭（Esc）">×</button></div><div class="lb-hint">滚轮放大缩小 · 放大后按住拖动 · 双击放大 · Esc 关闭</div>';
    document.body.appendChild(lb);
    const img = lb.querySelector('.lb-img'); let s = 1, tx = 0, ty = 0, drag = null, moved = false; const MAX = 6;
    const apply = () => { img.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')'; lb.classList.toggle('zoomed', s > 1.001); };
    const clampT = () => { const w = img.offsetWidth * s, h = img.offsetHeight * s; const mx = Math.max(0, (w - innerWidth) / 2 + 80), my = Math.max(0, (h - innerHeight) / 2 + 80); tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); };
    const zoomTo = (ns, cx, cy) => { ns = Math.max(1, Math.min(MAX, ns)); if (ns <= 1.001) { s = 1; tx = 0; ty = 0; apply(); return; } const r = img.getBoundingClientRect(); const c0x = r.left + r.width / 2 - tx, c0y = r.top + r.height / 2 - ty; const k = ns / s; tx = cx - c0x - k * (cx - c0x - tx); ty = cy - c0y - k * (cy - c0y - ty); s = ns; clampT(); apply(); };
    const mid = f => zoomTo(s * f, innerWidth / 2, innerHeight / 2);
    const close = () => { document.removeEventListener('keydown', onKey, true); lb.remove(); };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === '+' || e.key === '=') { e.preventDefault(); mid(1.4); } else if (e.key === '-' || e.key === '_') { e.preventDefault(); mid(1 / 1.4); } else if (e.key === '0') { e.preventDefault(); zoomTo(1); } };
    document.addEventListener('keydown', onKey, true);
    lb.addEventListener('wheel', e => { e.preventDefault(); zoomTo(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY); }, { passive: false });
    img.addEventListener('pointerdown', e => { if (e.button !== 0) return; moved = false; if (s <= 1.001) return; e.preventDefault(); drag = { x: e.clientX, y: e.clientY, tx, ty }; try { img.setPointerCapture(e.pointerId); } catch (err) {} lb.classList.add('dragging'); });
    img.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; tx = drag.tx + dx; ty = drag.ty + dy; clampT(); apply(); });
    const endDrag = () => { drag = null; lb.classList.remove('dragging'); }; img.addEventListener('pointerup', endDrag); img.addEventListener('pointercancel', endDrag);
    img.addEventListener('dblclick', e => { e.preventDefault(); if (s > 1.001) zoomTo(1); else zoomTo(2.5, e.clientX, e.clientY); });
    lb.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest && e.target.closest('[data-z]'); if (b) { const z = b.getAttribute('data-z'); if (z === 'close') close(); else if (z === 'in') mid(1.4); else if (z === 'out') mid(1 / 1.4); else zoomTo(1); return; } if (e.target === lb && !moved) close(); moved = false; });
    apply();
  }
  /* V2.21z6（用户）：开场页、结局三最下面的作者信息——照《重勘：柳林雨夜旧案》开场页：提示（开场页）／感谢游玩（结局三）、小红书关注卡片、同一作者的其他作品、声明小字 */
  function creditsHTML(where) { const c = C.credits; if (!c) return ''; const U = (C.eggs || {}).urls || {}; const end = where === 'end';
    return '<div class="cr-foot' + (end ? ' end' : '') + '">' + (end ? '<p class="cr-thanks">' + esc(c.thanks) + '</p>' : '<p class="cr-hint">' + esc(c.hint) + '</p>')
      + (c.home && U[c.home.u] ? '<a class="cr-home" href="' + esc(U[c.home.u]) + '" target="_blank" rel="noopener" style="background-image:url(' + esc(c.home.img) + ');--home-img:url(' + esc(new URL(c.home.img, location.href).href) + ')"><span class="cr-home-in"><b>' + esc(c.home.title) + '</b><span>' + esc(c.home.text) + '</span><i>' + esc(c.home.btn) + '</i></span></a>' : '')   /* V2.23：作品集横幅 */
+ '<section class="cr-card"><img class="cr-qr" src="' + esc(c.qr) + '" alt="小熊饼干的小红书二维码"><div class="cr-who"><p class="cr-by">' + (c.avatar ? '<img class="cr-av" src="' + esc(c.avatar) + '" alt="">' : '') + esc(c.followTitle) + '</p><p class="cr-txt">' + esc(c.followText) + '</p><p class="cr-id">小红书号 <b>' + esc(c.xhsId) + '</b><button type="button" class="cr-copy" data-copy="' + esc(c.xhsId) + '">复制</button></p></div></section>'
            + '<p class="cr-fine">' + esc(c.fine) + '</p></div>'; }
  /* ---------- 交互 ---------- */
  document.addEventListener('click', ev => {
    const zi = ev.target.closest && ev.target.closest('img[data-zoom]');
    if (zi) { ev.preventDefault(); openZoom(zi.getAttribute('data-zoom')); return; }
    const t = ev.target;
    const olClose = !!(S.ui && S.ui.olme && !(t.closest && t.closest('.ol-mew'))); if (olClose) S.ui.olme = false;   /* V3.99z：点账户卡片外面，卡片收起 */
    { const wi = t.closest && t.closest('.wx-item[data-go]'); WX_CLICK = wi ? wi.getAttribute('data-go') : null; }   /* V3.97：点的是微信列表里的对话 */
    /* 点到后面的窗口：先把它提到最前 */
    const ww = t.closest('.wwrap'); let refocus = false;
    if (ww && ww.dataset.app !== topApp()) { focusApp(ww.dataset.app); refocus = true; }
    const cp = t.closest('[data-copy]');
    if (cp) { const v = cp.getAttribute('data-copy'); copyText(v, cp); if (refocus) { save(); render(); } return; }
    const bl = t.closest('.brq-lk'); if (bl) { if (bl.classList.contains('on')) { const i = document.querySelector('.brq-form input'); if (i) i.focus(); } else if (!bl.classList.contains('open')) brqShake(); return; }   /* V2.21z10 */
    const rem = t.closest('[data-remember]');
    if (rem) { const k = rem.getAttribute('data-remember'); S.solved[k] = 1; save(); go(k.split('>')[1], 'same'); return; }
    const op = t.closest('[data-open]');
    if (op) { const k = op.getAttribute('data-open'); if (k === 'br') { openReal('EDGE'); return; }   /* 桌面上的 Edge：在电脑自己的浏览器里新开窗口，顶上保留游戏内的地址栏 */ if (k !== 'br') S.seen[U.pages[k]] = 1; focusApp(k); save(); syncCur(); render(); checkTriggers(); return; }
    const g = t.closest('[data-go]');
    if (g) {
      ev.preventDefault();
      const to = g.getAttribute('data-go'); if (g.closest('.ol-mecard') && S.ui) S.ui.olme = false;
      if (to === 'D1') { if (S.endView) S.endView = null; go('D1'); return; }
      /* 网页里点开的链接一律开新标签；登录页的"切换账号"、站头的"返回首页"留在当前标签 */
      const from = ww ? ww.dataset.app : '';
      if (PAGE()) { go(to, g.closest('.edge-fav, .pg-bar, .sh, .sys-bar, .v2-switch, .v2-relog, .ol-mecard, .adm2 .spl-side, .ck-nav, .ck-brand, .ck-crumb, .ch-btn, .ck-sc-btn, .ch-foot, .qc-top, .qc-menu, .qc-main > p.small, .nc-back') ? 'same' : 'new'); return; }
      if ((from === 'ds' || from === 'wx' || from === 'vpn') && appOf(to) === 'br') {   /* 微信、DeepSeek、灯塔里点开的网页，一律在电脑自己的浏览器里新开窗口（和桌面上的 Edge 一样） */ if (!canOpen(to)) { toast('这个页面现在还打不开。'); return; } openReal(to); if (refocus) { save(); render(); } return; }
      const mode = (appOf(to) === 'br' && from === 'br' && g.closest('.edge-fav, .sh, .sys-bar, .v2-switch, .v2-relog, .ol-mecard, .adm2 .spl-side, .ck-nav, .ck-brand, .ck-crumb, .ch-btn, .ck-sc-btn, .ch-foot, .qc-top, .qc-menu, .qc-main > p.small, .nc-back')) ? 'same' : 'new';
      go(to, mode); return;
    }
    const a = t.closest('[data-act]');
    if (!a) { if (refocus || olClose) { save(); syncCur(); render(); } return; }
    const act = a.getAttribute('data-act');
    if (a.tagName === 'A' && a.getAttribute('href')) ev.preventDefault();   /* V3.89：带真地址的链接，左键由游戏处理，不让浏览器再开一次 */
    if (act === 'start') { S.started = true; save(); render(); }
    else if (act === 'endback') { S.endView = null; save(); syncCur(); render(); }
    else if (act.startsWith('fgt:')) { const fid = act.slice(4); const lf = document.querySelector('form[data-form="' + fid + '"] [name="u"]'); S.ui = S.ui || {}; S.ui.fgt = fid; S.ui.fgtU = lf ? lf.value.trim() : ''; save(); render(); }   /* V3.99i：忘记密码（警号从登录框带过去） */
    else if (act.startsWith('fgtback:')) { S.ui = S.ui || {}; S.ui.fgt = ''; save(); render(); }
    else if (act === 'olme') { S.ui = S.ui || {}; S.ui.olme = !S.ui.olme; save(); render(); }   /* V3.99z：点头像开关账户卡片 */
    else if (act === 'reset') { if (confirm('重新开始？所有进度都会清空。')) { localStorage.removeItem(KEY); S = def(); S.ui = { order: [], geo: {}, pages: { wx: 'W0', ds: 'H0', vpn: 'V0' }, tabs: [], tab: 0, tk: 0 }; U = S.ui; cur = 'D1'; render(); } }
    else if (act.startsWith('wmin:')) { geo(act.slice(5)).min = true; save(); syncCur(); render(); }
    else if (act.startsWith('wmax:')) { const k = act.slice(5); geo(k).max = !geo(k).max; focusApp(k); save(); render(); }
    else if (act.startsWith('wclose:')) { const k = act.slice(7); U.order = U.order.filter(x => x !== k); if (k === 'br') { U.tabs = []; U.tab = 0; } save(); syncCur(); render(); }
    else if (act.startsWith('task:')) { const k = act.slice(5); if (k === topApp() && !geo(k).min) geo(k).min = true; else focusApp(k); save(); syncCur(); render(); }
    else if (act.startsWith('tab:')) { U.tab = +act.slice(4); focusApp('br'); save(); syncCur(); const tt = U.tabs[U.tab]; if (tt && location.hash !== '#/' + tt.id) history.replaceState(null, '', '#/' + tt.id); render(); }
    else if (act.startsWith('tclose:')) { ev.stopPropagation(); closeTab(+act.slice(7)); }
    else if (act === 'tnew') go('EDGE', 'new');
    else if (act === 'bback') { const tt = U.tabs[U.tab]; if (tt && tt.back.length) { (tt.fwd = tt.fwd || []).push(tt.id); tt.id = tt.back.pop(); save(); syncCur(); render(); } }
    else if (act === 'bfwd') { const tt = U.tabs[U.tab]; if (tt && (tt.fwd || []).length) { tt.back.push(tt.id); tt.id = tt.fwd.pop(); save(); syncCur(); render(); } }
    else if (act === 'brefresh') render();
    else if (act === 'install') { if (!S.vpnInstalled) { S.vpnInstalled = true; save(); render(); if (PAGE()) toast('已经装好了。\n请回到“许禾的电脑”标签页打开它。', '灯塔加速器'); else go('V0');   /* V3.99n：网页标签切不回许禾的电脑，只给一句提示，不能点 */ } }   /* V3.99m：装好以后按钮变成"已安装"、不能再点；在网页标签里点的，右下角给"回桌面查看" */
    else if (act === 'vpn') { S.vpn = !S.vpn; if (S.vpn) { const st = dsState(); st.order = ['opus'].concat(st.order.filter(x => x !== 'opus')); st.used.opus = 1; } save(); render(); toast(S.vpn ? '灯塔加速器：已连接。' : '灯塔加速器：已断开。'); }
    else if (act.startsWith('ds:')) { dsState().cur = act.slice(3); save(); render(); }
    else if (act === 'wbopen') { setWbQ(''); save(); go('WBS', 'same'); }   /* 收藏夹里的"微博"：永远是空白的搜索页（下面有搜索历史） */
    else if (act === 'wbhome') { setWbQ(''); save(); const here = PAGE() ? pageId() : (U.tabs[U.tab] || {}).id; if (here === 'WBS') render(); else go('WBS', 'same'); }   /* 微博页头的"微博"和搜索框：当前标签页回到微博搜索页，搜索框清空 */
    else if (act.startsWith('wbq:')) { const q = decodeURIComponent(act.slice(4)); setWbQ(q); S.wbHist = [q].concat((S.wbHist || []).filter(x => x !== q)).slice(0, 8); save(); go('WBS', 'same'); render(); }   /* 微博搜索历史：点标签再搜一次 */
    else if (act === 'wbhclr') { S.wbHist = []; save(); render(); }
    else if (act.startsWith('olback:')) { OLREAD[act.slice(7)] = 0; render(); }   /* V2.22：竖版 Outlook 回到列表 */
    else if (act.startsWith('mailsel:')) { const [, mid, mi, mk] = act.split(':'); (S.mailSel = S.mailSel || {})[mid] = +mi; if (PT()) OLREAD[mid] = 1; if (mk) (S.mailRead = S.mailRead || {})[decodeURIComponent(mk)] = 1;   /* 点开就算读过 */ save(); render(); document.querySelectorAll('.ol-reader').forEach(e => { e.scrollTop = 0; }); }   /* 换一封邮件：列表不动，阅读区从头看 */
    else if (act.startsWith('mailfolder:')) { const [, mid, mf] = act.split(':'); (S.mailFolder = S.mailFolder || {})[mid] = mf; save(); render(); document.querySelectorAll('.ol-list, .ol-reader').forEach(e => { e.scrollTop = 0; }); }   /* 换文件夹：列表从头看 */
    else if (act.startsWith('sel:')) { const [, pid, key] = act.split(':'); (S.sel = S.sel || {})[pid] = /^\d+$/.test(key) ? +key : key; save(); const here = PAGE() ? decodeURIComponent(location.hash.replace(/^#\/p\//, '')) : (U.tabs[U.tab] || {}).id; /* 整页模式看自己的地址，不看桌面上那个浏览器窗口 */ if (pid === 'BRL' && here !== 'BRL') go('BRL', 'same'); else render(); }
    else if (act.startsWith('selgo:')) { const [, pid, key] = act.split(':'); (S.sel = S.sel || {})[pid] = key; save(); go(pid, 'same'); }
    else if (act.startsWith('blgnav:')) { const el = document.getElementById('blg-' + act.slice(7)); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (act.startsWith('fav:')) { const id = act.slice(4); S.favs = S.favs || []; const fi = S.favs.indexOf(id); if (fi >= 0) { S.favs.splice(fi, 1); toast('已从收藏夹中删除：' + favName(id), 'Microsoft Edge'); } else { S.favs.push(id); toast('已添加到收藏夹：' + favName(id), 'Microsoft Edge'); } save(); if (PAGE()) renderPage(); else render(); }   /* V3.80：再点一下取消收藏 */
    else if (act === 'e3news') e3News();   /* V3.99：结局三的剪报 */
    else if (act === 'e3card') e3Card();   /* V3.99：结局三的贺卡 */
    else if (act === 'campus') toast(CAMPUS_MSG, '无法访问此页面');
    else if (act === 'wmsend') { if (wmMine() && !wmTyping) { S.wm = (S.wm || 0) + 1; save(); render(); wmPump(); } }
    else if (act === 'm1dsend') { if (MAILFIX() && S.solved['M1>M1d'] && !S.m1dSent) { S.m1dSent = nowTime(); S.m1dFocus = 1; S.mailFolder = Object.assign({}, S.mailFolder, { M1: '已发送' }); save(); render(); checkTriggers(); } }   /* 把那封信发出去：挪到已发送，澜城公安服务号随即推送 */
    else if (refocus) { save(); syncCur(); render(); }
  });
  document.addEventListener('change', ev => {
    const f = ev.target.closest('form[data-report]');
    if (f && ev.target.name === 'who') { S.rsel = [...f.querySelectorAll('input[name=who]:checked')].map(x => x.value); save(); render(); }
  });
  document.addEventListener('submit', ev => {
    const f = ev.target; ev.preventDefault();
    const fd = k => (f.querySelector('[name="' + k + '"]') || {}).value || '';
    if (f.hasAttribute('data-addr')) {
      const u = nz(fd('u')).replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');   /* V2.5：带不带 www. 都认 */
      const hit = Object.entries(C.urls).find(([k]) => u === k || u.endsWith(k) || u.startsWith(k + '/'));
      if (hit) { const e = IN[hit[1]]; S.solved[ek(e)] = 1; S.seen[e[0]] = 1; if (hit[1] === 'WBS') { const m = /[?&]q=([^&#]*)/.exec(fd('u')); setWbQ(m ? decodeURIComponent(m[1]) : ''); }   /* 地址栏进微博：带 ?q= 就搜这个词，不带就是空白搜索页 */ save(); go(hit[1], 'same'); }
      else if (/lcu\.edu\.(lc|cn)/.test(u)) toast(CAMPUS_MSG, '无法访问此页面');
      else toast('无法访问此页面：' + fd('u'));
      return;
    }
    if (f.hasAttribute('data-search')) {
      const where = f.getAttribute('data-search'); const q = fd('q').trim();
      if (where === 'H0') { if (!q) return; const st = dsState(); const sid = st.cur === 'opus' ? 'opus' : 'ds'; if (sid === 'opus' && !S.vpn) return; st.hist[sid].push({ q, t: '11/13 ' + nowTime(), ban: false }); st.order = [sid].concat(st.order.filter(x => x !== sid)); st.used[sid] = 1; save(); render(); checkTriggers(); return; }
      if (where === 'WBS') setWbQ(q); else S.q[where] = q; if (where === 'WBS') { const r = wbResolve(q); if (r) S.wbHist = [r.name].concat((S.wbHist || []).filter(x => x !== r.name)).slice(0, 8); }   /* 搜不到的不进搜索历史 */ save(); render(); return;
    }
    if (f.hasAttribute('data-secq')) {   /* V3.99i：密保问题 */
      const id = f.getAttribute('data-secq'), F = C.forms[id], fu = fd('u').trim(), Q = (F.secq || {})[nz(fu)], er = f.querySelector('.err');
      if (!Q) { er.textContent = '这个警号没有设置密保问题。'; er.hidden = false; return; }
      if (!f.querySelector('[name="a"]')) { S.ui = S.ui || {}; S.ui.fgtU = fu; save(); render(); return; }   /* 先填警号，下一步才出问题 */
      const a = nz(fd('a'));
      if (Q.a.map(nz).includes(a)) { S.solved[id + '>' + Q.to] = 1; S.ui = S.ui || {}; S.ui.fgt = ''; save(); go(Q.to, 'same'); return; }
      er.textContent = (Q.near || {})[a] || '答案不正确。'; er.hidden = false; return;   /* V3.99j：完全不对"答案不正确。"；原名"她现在不叫这个名字。" */
    }
    if (f.hasAttribute('data-form')) {
      const id = f.getAttribute('data-form'), F = C.forms[id];
      const hit = Object.entries(F.keys).find(([, ans]) => Object.entries(ans).every(([k, arr]) => arr.map(nz).includes(nz(fd(k)))));
      if (hit) { S.solved[id + '>' + hit[0]] = 1; save(); go(hit[0], 'same'); }
      else { const er = f.querySelector('.err'); const hk = nz(fd('u')), need = (F.hintAfter || {})[hk]; const hf = (!need || (S.ends || {})[need]) ? (F.hintFor || {})[hk] : '';   /* V2.13b：有的账号（小破站的 zhengchanghe）要打出某个结局以后才给提示，免得第一层乱试名字就暴露 */ er.textContent = F.err + (hf ? ' ' + hf : ''); er.hidden = false; }   /* V3.99j：报错只说"用户名或密码错误。"，旁边就是「忘记密码？」 */
      return;
    }
    if (f.hasAttribute('data-lock')) {
      const k = f.getAttribute('data-lock'), L = C.locks[k];
      const dg = v => String(v || '').replace(/\D/g, '');   /* V3.99f：digits 的锁只比数字（20050320-2347、200503202347、2005-03-20 23:47 都算对） */
      const ok = L.qs.every((q, i) => L.digits ? q[1].map(dg).includes(dg(fd('q' + i))) : q[1].map(nz).includes(nz(fd('q' + i))));
      if (ok && k === 'M1>M1d') { S.solved[k] = 1; S.seen.M1d = 1; save(); render(); checkTriggers(); }
      else if (ok) { S.solved[k] = 1; save(); go(k.split('>')[1], /^(BRL|CBY|BRQ)>/.test(k) ? 'same' : 'new'); }
      else if (k === 'BRL>BRQ' || k === 'BRQ>BRQ2') { LOCKMISS[k] = (LOCKMISS[k] || 0) + 1; render(); brqShake(); }   /* V2.21z10：最后一篇答错不出字 */
      else { const er = f.querySelector('.err'); let msg = L.err || '答案不对。'; if (L.digits) { const v = dg(fd('q0')); if (L.near && L.near[v]) msg = L.near[v]; else if (L.len && v.length !== L.len) msg = L.lenErr || msg; } er.textContent = msg; er.hidden = false; }   /* V3.99f：特定的错答给专门的提示（只输日期→格式示例；12 小时制→按 24 小时制写） */
      return;
    }
    if (f.hasAttribute('data-report')) {
      const R = C.report, RP = R.replies || {}; const sel = [...f.querySelectorAll('input[name=who]:checked')].map(x => x.value);
      const post = !!TRIG.R3(), trio = ['余绍辉', '韩青', '沈知文'];   /* V3.99l：post＝那封信已经发出去（结局三时） */
      let end = null, msg = '';
      if (!sel.length) msg = RP.none || '请至少选择一名涉嫌人员。';
      else if (sel.length === 1 && sel[0] === '郑长河') end = 'E1';
      else if (sel.length === 1 && sel[0] === '余绍辉') end = 'E2';   /* 结局三时只勾余绍辉也还是结局二 */
      else if (sel.length === 3 && trio.every(n => sel.includes(n))) end = 'E3';
      else if (post && sel.every(n => trio.includes(n))) msg = sel.includes('余绍辉') ? RP.oneMissing : RP.noPusher;   /* 部分对 */
      else if (sel.length === 1) { const o = (RP.one || {})[sel[0]]; msg = Array.isArray(o) ? o[post ? 1 : 0] : o; }   /* 只勾一个错的人 */
      else if (RP.pair && sel.length === RP.pair.names.length && RP.pair.names.every(n => sel.includes(n))) msg = RP.pair.text;   /* 正好罗成＋方慧 */
      else msg = RP.many;   /* 两个及以上，不管含不含对的人 */
      const err = f.querySelector('.err');
      if (!end) { err.textContent = msg || RP.fallback || '证据不足，警方未予立案。'; err.hidden = false; return; }
      S.ends[end] = 1; S.rsel = []; save(); go(end);
    }
  });
  document.addEventListener('keydown', ev => { const t = ev.target; if (t && t.tagName === 'TEXTAREA' && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { const f = t.closest('form'); if (f) { ev.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); } } });
  /* 妈妈的对话：轮到许禾时按回车也能发 */
  document.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || ev.isComposing || ev.shiftKey) return; const t = ev.target; if (t && /^(TEXTAREA|INPUT)$/.test(t.tagName)) return; const b = document.querySelector('.wx-send[data-act="wmsend"]'); if (b) { ev.preventDefault(); b.click(); } });
  document.addEventListener('wheel', ev => { const ts = ev.target.closest && ev.target.closest('.btab-list'); if (ts && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { ts.scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false });
  window.addEventListener('hashchange', () => { if (REVIEW()) { render(); return; } if (PAGE()) { render(); const pg = document.querySelector('.pageonly'); if (pg) pg.scrollTop = 0; checkTriggers(); return; } const id = location.hash.replace(/^#\/?/, ''); if (id && id !== cur && N[id]) go(id, appOf(id) === 'br' ? 'focus' : undefined); else render(); });
  /* 另一个标签页改了进度：读进来，保持滚动位置重画 */
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue || e.newValue === LAST_SAVED) return;
    LAST_SAVED = e.newValue;
    const oldToasts = Object.assign({}, (S && S.toasts) || {});   /* 同步前已经弹过的通知 */
    let incoming; try { incoming = Object.assign(def(), JSON.parse(e.newValue)); } catch (err) { return; }
    try { applyInPlace(S, merge3(BASE, jcopy(S), incoming)); } catch (err) { S = incoming; }   /* V2.21z：别的标签页存的档并进来，这个标签页还没存的改动留着 */
    BASE = jcopy(incoming);
    if (!S.ui || !S.ui.pages) S.ui = { order: [], geo: {}, pages: { wx: 'W0', ds: 'H0', vpn: 'V0' }, tabs: [], tab: 0, tk: 0 };
    U = S.ui;
    sanitizeUI();
    const keep = [...document.querySelectorAll('.pageonly, .bview, .wx-body, .conv')].map(el => [el.className, el.scrollTop]);
    render();
    keep.forEach(([cls, top]) => { const el = document.getElementsByClassName(cls.split(' ')[0])[0]; if (el) el.scrollTop = top; });
    document.querySelectorAll('#v2-toasts .v2-toast[data-k]').forEach(t => { if ((S.toastDone || {})[t.getAttribute('data-k')]) t.remove(); });   /* V2.21z：关一处全关 */
    if (!PAGE()) checkTriggers();
    else if (document.visibilityState === 'visible') showToasts(Object.keys(S.toasts || {}).filter(k => !oldToasts[k]));   /* 网页标签（V3.69）：桌面标签页刚发出的通知，在玩家正看着的这个标签页也弹一下（只显示，不改存档；后台标签页不弹） */
  });

  /* ---------- 内容更新提示：切回这个窗口时，服务器上的游戏内容如果已经改过，提示按 F5（不自动刷新，进度存在浏览器里不会丢） ---------- */
  let VER_TOLD = false;
  const checkVer = () => { if (VER_TOLD || !D.ver || document.hidden) return; fetch('js/v2/data-v2.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { const m = /"ver":"([0-9a-f]+)"/.exec(t); if (m && m[1] !== D.ver && !VER_TOLD) { VER_TOLD = true; toast('游戏内容已经更新。按 F5 刷新后生效，进度不会丢。', '提示', 'RELOAD'); } }).catch(() => { }); };
  window.addEventListener('focus', checkVer); document.addEventListener('visibilitychange', checkVer); setInterval(checkVer, 120000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') showToasts(pendingToasts()); });   /* V2.21z2：切回来的标签页只补"8 秒内发出、还没有任何标签页弹过"的 */
  /* ---------- 测试用 ---------- */
  window.YD2GAME = { S: () => S, go: (id, m) => { if (id === 'D1') S.endView = null; go(id, m || (appOf(id) === 'br' ? 'new' : undefined)); }, canOpen, tabs: () => U.tabs.map(t => t.id), active: () => { syncCur(); return S.endView ? 'END' : cur; }, top: () => topApp(), solve: k => { S.solved[k] = 1; save(); }, see: k => { S.seen[k] = 1; save(); }, reset: () => { localStorage.removeItem(KEY); S = def(); BASE = jcopy(S); LAST_SAVED = ''; } };

  /* V2.22（用户定）：竖版——页面宽 < 1024 且高 > 宽才用竖版，其余一律是现在的横版。只在这里判断：给 <html> 挂 pt 标记，竖版的样式都写成 html.pt 开头，程序里的新走法也只认 PT() */
  function ptCalc() { const w = window.innerWidth, h = window.innerHeight; return w < 1024 && h > w; }
  function ptApply(redraw) { const p = ptCalc(); if (p === PT()) return; document.documentElement.classList.toggle('pt', p); if (redraw && !REVIEW() && (PAGE() || (S.started && !S.endView))) render(); }   /* 转屏、拉窗口时：桌面和网页标签重画；开场、结局只靠样式，不重画（免得读到一半跳回顶上） */
  ptApply(false);
  { let ptT = 0; window.addEventListener('resize', () => { clearTimeout(ptT); ptT = setTimeout(() => ptApply(true), 120); }); }
  /* ---------- 启动 ---------- */
  if (REVIEW()) { render(); return; }
  S.seen.D1 = 1;
  if (PAGE()) { render(); checkTriggers(); setTimeout(() => showToasts(pendingToasts()), 80); return; }   /* V2.21z2：刚打开的网页标签只补"8 秒内发出、还没有任何标签页弹过"的（弹过的不再弹） */
  const start = location.hash.replace(/^#\/?/, '');
  if (S.started && start && N[start] && start !== 'D1' && canOpen(start) && N[start].kind !== 'ending') go(start, appOf(start) === 'br' ? 'focus' : undefined);
  else { syncCur(); render(); }
})();
