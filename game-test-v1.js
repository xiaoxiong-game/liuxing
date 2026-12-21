;(() => {
  'use strict';
  const path = /^\/(liuxing|xiaoming|liulin)\/(\w+\.html)?$/.exec(location.pathname);
  if (!path || /[?&]preview(?:=|&|$)/.test(location.search) || window.top !== window) return;
  const [, game, file = 'index.html'] = path;
  const site = game === 'portfolio';
  const until=Number(document.currentScript?.dataset?.statsUntil)||Infinity;
  // 个人站入口只负责重定向，由实际落地页记一次浏览。
  if (site && file === 'index.html') return;
  const safe = fn => (...args) => { try { return fn(...args); } catch (_) {} };
  const pick = (table, key) => Object.prototype.hasOwnProperty.call(table, key) ? table[key] : '';
  const apps = { wx:'微信', ds:'智能助手', br:'浏览器', vpn:'加速器' };
  const themes = { search:'搜索', weibo:'微博', qc:'卷宗', clinic:'诊所', mail:'加密邮箱', blog:'博客', blogadmin:'博客后台', report:'报警', jwt:'警务通', edu:'学校邮箱', zhihu:'知乎', news:'新闻', ncnews:'新闻网', txl:'同学录', forum:'论坛', gov:'公安', court:'裁判文书' };
  const phone = { chats:'微信', chat:'微信聊天', info:'群资料', contacts:'通讯录', profile:'联系人资料', add:'添加好友', discover:'发现', moments:'朋友圈', album:'相册', me:'个人中心', reset:'重置进度', call:'视频通话', recall:'再次通话', nocall:'电话' };
  const pages = { 'wechat.html':'微信', 'ding.html':'钉钉', 'folder.html':'文件夹', 'notes.html':'笔记', 'call.html':'电话', 'web.html':'浏览器', 'qc.html':'卷宗', 'viewer.html':'查看器', 'photo.html':'照片', 'qq.html':'即时通讯' };
  const routes = { moments:'朋友圈', album:'相册', dial:'拨号', down:'下载', gei:'文档', scan:'扫描', recycle:'回收站', call:'通话', rescue:'救援', choice:'最终选择', qzone:'空间', qzw:'空间文章', pdf:'文档预览', search:'搜索' };
  const controls = { begin:'开始游戏', go:'确认', stay:'选择留下', gmRestart:'重新开始', gmBtn:'游戏菜单', find:'查找', apply:'申请添加', replay:'重新选择', seeEnding:'重看结局', accept:'接听', decline:'拒接', wxSend:'发送', dlgGo:'确认出发' };
  const acts = { start:'开始游戏', reset:'重新开始', endback:'返回桌面', bback:'后退', bfwd:'前进', brefresh:'刷新', tab:'切换标签', close:'关闭窗口', min:'最小化', max:'最大化' };
  const route = hash => hash.replace(/^#\//, '').split(/[/?]/, 1)[0];
  const works = { liuxing:'冬夜流星详情', liulin:'柳林旧案详情', hedeng:'河灯秘事详情' };
  const sections = { '#games':'游戏库', '#theater':'小剧场', '#about':'关于我' };
  function sitePage(name, url) {
    if (url.hash === '#about') return '关于我';
    if (name === 'game.html') return pick(works, new URLSearchParams(url.search).get('id')) || '作品详情';
    if (name === 'read.html') return '漫画阅读';
    return pick(sections, url.hash) || '个人站首页';
  }
  function siteAction(el) {
    if (el.matches('a')) {
      const url = new URL(el.href, location.href);
      if (url.hostname === 'miyeji.cn') return '外链：谜页集';
      if (url.hostname === 'qiandao.com') return '外链：千岛';
      if (url.origin !== location.origin) return '外链：其他';
      return '打开' + sitePage(url.pathname.split('/').pop(), url);
    }
    for (const [selector, action] of [['.ask,.speech','小熊对话'],['.copy','复制小红书号'],['.qr','放大二维码'],['.episode','选择剧集'],['.prev','上一页'],['.next','下一页'],['.unlock,.primary','继续阅读'],['.leaf,.enlarge','展开阅读'],['.close,.closecode,.done','关闭弹窗']]) {
      if (el.matches(selector)) return action;
    }
    return '点击按钮';
  }
  function current() {
    if (site) return sitePage(file, location);
    if (file === 'ending.html') return '结局';
    if (game === 'xiaoming') {
      if (file !== 'phone.html') return pick({'index.html':'首页','blog.html':'博客','club.html':'开源社','miao.html':'水府庙','mirror.html':'镜像站','news.html':'新闻','rescue.html':'救援','space.html':'空间','tieba.html':'贴吧','zupu.html':'族谱'},file)||'其他页面';
      if (/^#\/album\/\d/.test(location.hash)) return '照片';
      return pick(phone, route(location.hash)) || '手机桌面';
    }
    if (file !== 'index.html') {
      const part = route(location.hash);
      const base = pick(pages, file);
      if (part === 'chat' && base) return base + '聊天';
      return pick(routes, part) || base || '其他页面';
    }
    const root = document.getElementById('app');
    if (!root) return '首页';
    if (root.querySelector('.intro')) return '序章';
    if (root.querySelector('.lockscreen')) return '锁屏';
    if (root.querySelector('.ending')) return '结局';
    if (game === 'liuxing') {
      const win = root.querySelector('.wwrap.top,.pageonly');
      if (win) {
        if (win.querySelector('.wx-body')) return '微信聊天';
        const view = win.matches('.pageonly') ? win : win.querySelector('.bview');
        if (view) return pick(themes, (/\bth-(\w+)/.exec(view.className) || [])[1]) || '浏览器';
        return pick(apps, win.dataset.app) || '应用窗口';
      }
    }
    return '电脑桌面';
  }
  function label(el) {
    if (site) return siteAction(el);
    if (el.matches('a.start[href="phone.html"]')) return '开始游戏';
    if (pick(controls, el.id)) return controls[el.id];
    if (el.hasAttribute('data-open')) {
      const key = el.dataset.open.split('#', 1)[0];
      return '打开' + (pick(apps, key) || pick(pages, key) || '应用');
    }
    if (el.hasAttribute('data-act')) return pick(acts, el.dataset.act.split(':', 1)[0]) || (game === 'xiaoming' ? '通话选择' : '界面操作');
    if (el.matches('[data-pad]')) return '使用键盘';
    if (el.matches('[data-chen],[data-opt]')) return '选择回复';
    if (el.matches('.wx-item,.wx-row')) return '打开聊天';
    if (el.matches('[data-go]')) return '查看线索';
    if (el.matches('.lockscreen')) return '解锁';
    if (el.matches('[data-copy]')) return '复制';
    if (el.matches('a')) {
      const href = el.getAttribute('href') || '';
      const dest = href.startsWith('#/') ? pick(game === 'xiaoming' ? phone : routes, route(href)) : pick(pages, href.split('#', 1)[0]);
      return dest ? '打开' + dest : '页面跳转';
    }
    return '点击按钮';
  }

  // 仅缓存白名单值；存储和网络推迟到异步发送阶段。
  const queue = [];
  const sessionKey = 'bear.games1.' + game;
  const visitorKey = 'bear.games1.visitor';
  const valid = value => typeof value === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
  let visitor, state, last = '', timer, scheduled = false;
  const uuid = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    return Array.from(b, (n, i) => ([4,6,8,10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0')).join('');
  };
  function identify(ts) {
    try {
      const v = localStorage.getItem(visitorKey);
      if (valid(v)) visitor = v;
      const s = JSON.parse(localStorage.getItem(sessionKey));
      if (s && valid(s.id) && Number.isFinite(s.ts)) state = s;
    } catch (_) {}
    visitor ||= uuid();
    if (!state || ts - state.ts >= 1800000) state = { id:uuid(), ts };
    state.ts = Math.max(state.ts, ts);
  }
  const flush = safe((leaving = false) => {
    clearTimeout(timer);
    timer = null;
    if (!queue.length || Date.now()>=until) return;
    identify(queue[0].ts);
    while (queue.length) {
      const events = [];
      for (const e of queue.splice(0, 20)) {
        state.ts = Math.max(state.ts, e.ts);
        if (e.type === 'start' || e.type === 'finish') {
          if (state[e.type]) continue;
          state[e.type] = true;
        }
        events.push({ id:uuid(), game, visitor, session:state.id, ...e });
      }
      if (!events.length) continue;
      const body = JSON.stringify({events});
      try {
        if (leaving && !location.search && navigator.sendBeacon?.('https://bear-site-test-78c6a4b9.azurewebsites.net/api/events', new Blob([body], {type:'text/plain'}))) continue;
      } catch (_) {}
      try {
        fetch('https://bear-site-test-78c6a4b9.azurewebsites.net/api/events', { method:'POST', body, headers:{'Content-Type':'text/plain'}, keepalive:true, referrerPolicy:'no-referrer', credentials:'omit' }).catch(() => {});
      } catch (_) {}
    }
    try { localStorage.setItem(visitorKey, visitor); localStorage.setItem(sessionKey, JSON.stringify(state)); } catch (_) {}
  });
  function record(type, page, action = '') {
    if (queue.length >= 60 || Date.now()>=until) return;
    queue.push({ ts:Date.now(), type, page, action });
    if (queue.length === 20) { clearTimeout(timer); timer = null; }
    if (!timer) timer = setTimeout(flush, queue.length >= 20 ? 0 : 3000);
  }
  let replay = false;
  function scan() {
    scheduled = false;
    const page = current();
    if (page === last) return;
    const prev = last;
    last = page;
    record('view', page);
    if (site) return;
    if (page === '结局') {
      // 不将预览、无存档直达结局和回看按钮算作首次通关。
      let finished = false;
      if (game === 'liuxing') finished = prev && prev !== '序章';
      if (game === 'liulin') finished = window.BM?.state?.ending;
      if (game === 'xiaoming') {
        finished = window.XM?.state?.ending && !window.XM.preview;
        try {
          if (Date.now() - Number(sessionStorage.getItem('gameStats.replay')) < 60000) finished = false;
          sessionStorage.removeItem('gameStats.replay');
        } catch (_) {}
      }
      if (finished) record('finish', page);
    } else if (file === 'phone.html' || (file === 'index.html' && page !== '序章' && page !== '首页')) record('start', page);
  }
  const deferScan = safe(() => {
    if (!scheduled) { scheduled = true; setTimeout(safe(scan), 0); }
  });
  document.addEventListener('click', safe(e => {
    if (!last) scan();
    const el = e.target.closest('a,button,[role="button"],[data-open],[data-go],[data-act],[data-chen],[data-opt],[data-pad],[data-copy],[data-file],[data-wxadd],.lockscreen,.wx-row,.wx-item');
    if (el && !e.target.closest('input,textarea,select,[contenteditable]')) {
      record('click', last, label(el));
      replay = el.id === 'seeEnding';
      // 新标签不继承会话时，短暂标记站内目的页。不修改网址、链接、窗口或游戏存档。
      if (!site && isFinite(until) && Date.now()<until && el.matches('a[target="_blank"][href]')) {
        const u=new URL(el.href,location.href);
        if(u.origin===location.origin && u.pathname.startsWith('/'+game+'/')){
          localStorage.setItem('bear.launch.'+u.pathname,JSON.stringify([Date.now(),until]));
        }
      }
    }
    deferScan();
  }), { capture:true, passive:true });
  window.addEventListener('hashchange', deferScan);
  window.addEventListener('pageshow', e => { if (e.persisted) { last = ''; deferScan(); } });
  window.addEventListener('pagehide', () => {
    if (replay) try { sessionStorage.setItem('gameStats.replay', String(Date.now())); } catch (_) {}
    flush(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush(true); else deferScan();
  });
  const init = safe(() => {
    const root = document.getElementById('app');
    if (file === 'index.html' && root) new MutationObserver(deferScan).observe(root, {childList:true});
    scan();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', deferScan, {once:true});
  setTimeout(init, 0);
})();
