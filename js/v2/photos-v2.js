/* 冬夜流星 v2：页面里"［图片：……］""【照片】……"的配图，用 SVG 画出来（按描述里的关键词选画法，卡片、文书上的字照描述写上去） */
(function () {
  let SEQ = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const quoteOf = d => { const m = /[“"「]([^”"」]+)[”"」]/.exec(d); return m ? m[1] : ''; };
  const wrap = (s, n) => { const out = []; let cur = ''; for (const ch of String(s)) { cur += ch; if (cur.length >= n) { out.push(cur); cur = ''; } } if (cur) out.push(cur); return out; };
  const rnd = seed => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const svg = (inner, defs) => '<svg class="ph-svg" viewBox="0 0 400 260" role="img" xmlns="http://www.w3.org/2000/svg">' + (defs ? '<defs>' + defs + '</defs>' : '') + inner + '</svg>';
  const T = (x, y, s, o) => { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-size="' + (o.size || 13) + '" fill="' + (o.fill || '#333') + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') + ' font-family="' + (o.font || "'Microsoft YaHei','PingFang SC',sans-serif") + '"' + (o.rot ? ' transform="rotate(' + o.rot + ' ' + x + ' ' + y + ')"' : '') + (o.op ? ' opacity="' + o.op + '"' : '') + '>' + esc(s) + '</text>'; };
  const wood = id => '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c79a6b"/><stop offset="1" stop-color="#9c6f45"/></linearGradient>';
  const woodBg = id => '<rect width="400" height="260" fill="url(#' + id + ')"/>' + [30, 78, 131, 170, 221].map((y, i) => '<path d="M0 ' + y + ' C120 ' + (y + 8) + ' 260 ' + (y - 6) + ' 400 ' + (y + 4) + '" stroke="#8a5f3a" stroke-opacity="' + (0.18 + i * 0.03) + '" fill="none"/>').join('');
  const vignette = id => '<radialGradient id="' + id + '" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".35"/></radialGradient>';

  /* 老水塔和夜空 */
  function tower(d) {
    const k = ++SEQ, r = rnd(d.length * 7 + 3);
    const old = /旧照片/.test(d);
    let stars = ''; for (let i = 0; i < 70; i++) { const x = r() * 400, y = r() * 150, s = r() < 0.12 ? 1.6 : 0.8; stars += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + s + '" fill="#fff" opacity="' + (0.35 + r() * 0.6).toFixed(2) + '"/>'; }
    const defs = '<linearGradient id="sk' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07112a"/><stop offset=".75" stop-color="#1d3560"/><stop offset="1" stop-color="#2e4a78"/></linearGradient>' + vignette('vg' + k);
    const tw = '<g fill="#0c1322" stroke="#24375a" stroke-width="1">' +
      '<path d="M176 96 L200 74 L224 96 Z"/><rect x="170" y="96" width="60" height="50" rx="3"/>' +
      '<path d="M178 146 L170 232 M222 146 L230 232 M192 146 L189 232 M208 146 L211 232" stroke="#0c1322" stroke-width="5"/>' +
      '<path d="M174 175 L226 175 M172 205 L228 205 M176 146 L226 205 M224 146 L174 205" stroke="#18243c" stroke-width="2"/>' +
      '<path d="M200 96 L200 146" stroke="#1a2740" stroke-width="1.5"/></g>';
    const hills = '<path d="M0 220 C70 205 120 214 170 224 C230 236 290 210 400 218 L400 260 L0 260 Z" fill="#070d1a"/>';
    return svg('<rect width="400" height="260" fill="url(#sk' + k + ')"/>' + stars + '<circle cx="330" cy="48" r="13" fill="#f4efd8" opacity=".85"/><circle cx="336" cy="44" r="12" fill="#0d1a38"/>' + tw + hills + '<rect width="400" height="260" fill="url(#vg' + k + ')"/>' + (old ? '<rect width="400" height="260" fill="#c8a46a" opacity=".12"/><rect x="6" y="6" width="388" height="248" fill="none" stroke="#f3ead6" stroke-width="10" opacity=".9"/>' : ''), defs);
  }
  /* 白色 SUV（正面），车头扎红绸，小女孩比剪刀手，车牌 */
  function suv(d) {
    const k = ++SEQ;
    const plate = (/[浙][A-Z]·?[0-9A-Z]{5}/.exec(d) || ['浙B·5K72X'])[0];
    const defs = '<linearGradient id="bg' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e3d8"/><stop offset="1" stop-color="#d6cfc2"/></linearGradient>';
    const car = '<g><path d="M96 124 Q104 92 136 88 L264 88 Q296 92 304 124 L314 182 Q314 200 296 202 L104 202 Q86 200 86 182 Z" fill="#f7f8f9" stroke="#b9c1c7" stroke-width="2"/>' +
      '<path d="M128 98 L272 98 L288 136 L112 136 Z" fill="#9fbdd3" stroke="#7e9bb0"/><path d="M140 104 L170 104 L160 130 L124 130 Z" fill="#c4dae8" opacity=".7"/>' +
      '<ellipse cx="126" cy="156" rx="18" ry="9" fill="#fffbe6" stroke="#aab2b8"/><ellipse cx="274" cy="156" rx="18" ry="9" fill="#fffbe6" stroke="#aab2b8"/>' +
      '<rect x="160" y="146" width="80" height="20" rx="4" fill="#d5dade" stroke="#a7afb5"/><path d="M166 152 H234 M166 158 H234" stroke="#9aa3a9"/>' +
      '<rect x="158" y="172" width="84" height="22" rx="2" fill="#1f4fa3" stroke="#ffffff" stroke-width="1.5"/>' + T(200, 188, plate, { size: 14, fill: '#fff', anchor: 'middle', weight: 700 }) +
      '<rect x="92" y="198" width="34" height="16" rx="4" fill="#2b2b2b"/><rect x="274" y="198" width="34" height="16" rx="4" fill="#2b2b2b"/></g>';
    const ribbon = '<g fill="#cf2a2a"><path d="M112 136 Q200 152 288 136 L288 144 Q200 160 112 144 Z" opacity=".95"/><ellipse cx="182" cy="142" rx="22" ry="12" transform="rotate(-18 182 142)"/><ellipse cx="218" cy="142" rx="22" ry="12" transform="rotate(18 218 142)"/><circle cx="200" cy="144" r="8" fill="#a71d1d"/><path d="M196 150 L186 176 L196 172 Z M204 150 L214 176 L204 172 Z"/></g>';
    const girl = '<g transform="translate(345 150)"><path d="M-14 52 L0 14 L14 52 Z" fill="#f29bb5"/><circle cx="0" cy="4" r="11" fill="#f3cfae"/><path d="M-11 2 Q0 -12 11 2 Q12 -6 0 -9 Q-12 -6 -11 2" fill="#3a2a22"/><circle cx="-4" cy="5" r="1.2" fill="#333"/><circle cx="4" cy="5" r="1.2" fill="#333"/><path d="M-3 9 Q0 12 3 9" stroke="#b5534f" fill="none"/><rect x="-1.5" y="8.2" width="3" height="2" fill="#fff"/><path d="M8 24 L22 6 M8 24 L26 12" stroke="#f3cfae" stroke-width="3" stroke-linecap="round"/><path d="M-8 24 L-14 40" stroke="#f3cfae" stroke-width="3" stroke-linecap="round"/><path d="M-6 52 V66 M6 52 V66" stroke="#f3cfae" stroke-width="3"/></g>';
    return svg('<rect width="400" height="260" fill="url(#bg' + k + ')"/><rect y="200" width="400" height="60" fill="#a9aeb1"/><path d="M0 200 H400" stroke="#8f9497"/>' + car + ribbon + girl, defs);
  }
  /* 后巷的三级水泥台阶、啤酒瓶、烟头 */
  function alley(d) {
    const k = ++SEQ;
    const defs = '<radialGradient id="lt' + k + '" cx="30%" cy="0%" r="90%"><stop offset="0" stop-color="#f6d58c" stop-opacity=".55"/><stop offset=".6" stop-color="#f6d58c" stop-opacity="0"/></radialGradient>';
    const steps = [[60, 200, 280, 26], [80, 174, 240, 26], [100, 148, 200, 26]].map(([x, y, w, h]) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#7b7d7f"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="4" fill="#9a9c9e"/>').join('');
    return svg('<rect width="400" height="260" fill="#23262b"/><rect x="0" y="0" width="400" height="150" fill="#2f3338"/>' + [20, 50, 80, 110].map(y => '<path d="M0 ' + y + ' H400" stroke="#3a3f45"/>').join('') +
      '<rect x="150" y="40" width="100" height="108" fill="#4a3a2c" stroke="#2a2018"/><circle cx="236" cy="96" r="3" fill="#c9b27a"/>' + steps +
      '<g transform="rotate(-70 120 196)"><rect x="104" y="190" width="40" height="12" rx="5" fill="#2f6b3b"/><rect x="144" y="193" width="12" height="6" rx="2" fill="#2f6b3b"/></g>' +
      '<g><rect x="232" y="168" width="13" height="4" rx="1.5" fill="#efe9dc"/><rect x="243" y="168" width="4" height="4" fill="#d9883a"/><rect x="270" y="194" width="12" height="4" rx="1.5" fill="#efe9dc" transform="rotate(25 276 196)"/></g>' +
      '<rect width="400" height="260" fill="url(#lt' + k + ')"/>', defs);
  }
  /* 旧工牌 */
  function badge(d) {
    const k = ++SEQ;
    const name = (/姓名\s*([^\s，,。]+)/.exec(d) || [, '罗成'])[1], no = (/工号\s*([A-Z]-?\d+)/.exec(d) || [, ''])[1], dept = (/([^\s，,。]*营业所)/.exec(d) || [, ''])[1];
    return svg(woodBg('wd' + k) + '<path d="M200 0 L186 70 M200 0 L214 70" stroke="#2c5aa0" stroke-width="8"/><rect x="186" y="62" width="28" height="16" rx="3" fill="#9aa4ad"/>' +
      '<g transform="rotate(-4 200 160)"><rect x="120" y="74" width="160" height="176" rx="10" fill="#fdfdfb" stroke="#c9ccd0"/><rect x="120" y="74" width="160" height="34" rx="10" fill="#e05a1a"/><rect x="120" y="96" width="160" height="12" fill="#e05a1a"/>' + T(200, 97, '澜城燃气', { size: 15, fill: '#fff', anchor: 'middle', weight: 700 }) +
      '<rect x="168" y="116" width="64" height="76" fill="#dfe6ee" stroke="#b8c2cc"/><circle cx="200" cy="146" r="16" fill="#e8c4a0"/><path d="M184 140 Q200 122 216 140 Q214 132 200 129 Q186 132 184 140" fill="#2b2b2b"/><path d="M178 192 Q200 166 222 192 Z" fill="#3c5a80"/>' +
      T(200, 212, '姓名　' + name, { size: 13, anchor: 'middle', weight: 700 }) + (no ? T(200, 230, '工号　' + no, { size: 12, anchor: 'middle' }) : '') + (dept ? T(200, 246, dept, { size: 11, anchor: 'middle', fill: '#666' }) : '') + '</g>', wood('wd' + k));
  }
  /* 文书照片：判决书、通知书、信访答复意见书 */
  function doc(d) {
    const k = ++SEQ;
    const title = /判决书/.test(d) ? ['澜城市城南区人民法院', '刑事附带民事判决书'] : /不予立案/.test(d) ? ['澜城市公安局江滨分局', '不予立案通知书'] : /信访/.test(d) ? ['澜城市公安局城南分局', '信访答复意见书'] : ['', /《([^》]+)》/.exec(d) ? /《([^》]+)》/.exec(d)[1] : '文书'];
    const q = quoteOf(d).replace(/\*\*/g, '');
    const thumbTop = /抬头|文号/.test(d) && /挡|拇指|手指/.test(d);
    const fingerName = /名字被手指挡/.test(d);
    const fold = /对折|折/.test(d);
    let body = '';
    for (let i = 0; i < 7; i++) body += '<rect x="96" y="' + (108 + i * 16) + '" width="' + (200 - (i % 3) * 22) + '" height="5" rx="2" fill="#c9c4b8"/>';
    let vis = '';
    if (q) { const ls = wrap(q, 17).slice(0, 4); vis = ls.map((l, i) => T(96, 172 + i * 17, l, { size: 12.5, fill: '#222' })).join(''); body = ''; for (let i = 0; i < 3; i++) body += '<rect x="96" y="' + (110 + i * 16) + '" width="' + (200 - i * 30) + '" height="5" rx="2" fill="#c9c4b8"/>'; }
    if (fingerName) vis += T(96, 158, '被告人', { size: 12.5, fill: '#222' }) + '<ellipse cx="166" cy="152" rx="26" ry="13" fill="#e9bf9c"/><path d="M150 146 Q166 140 182 146" stroke="#d39c76" fill="none"/>';
    const paper = '<g transform="rotate(-3 200 140)"><rect x="80" y="30" width="240" height="225" fill="#fbf8f0" stroke="#d8d1c2"/>' + T(200, 58, title[0], { size: 12, anchor: 'middle', fill: '#444' }) + T(200, 80, title[1], { size: 17, anchor: 'middle', weight: 700, fill: '#111' }) + '<rect x="230" y="88" width="80" height="6" rx="2" fill="#bdb6a8"/>' + body + vis +
      (fold ? '<path d="M320 30 L268 30 L320 92 Z" fill="#e8e1d2" stroke="#cfc6b4"/><path d="M80 140 H320" stroke="#d8cfbd" stroke-dasharray="3 3"/>' : '') +
      (thumbTop ? '<ellipse cx="200" cy="70" rx="62" ry="26" fill="#e9bf9c"/><path d="M150 62 Q200 48 250 62" stroke="#d39c76" fill="none"/><ellipse cx="236" cy="64" rx="14" ry="9" fill="#f3d6bf"/>' : '') + '</g>';
    const dino = /恐龙/.test(d) ? '<g transform="translate(320 214)"><path d="M0 22 Q-4 2 14 -4 Q28 -10 34 -2 Q40 6 30 10 L40 22 Z" fill="#8fbf6a" stroke="#6f9a4f"/><path d="M6 -2 L10 -10 L14 -4 L18 -12 L22 -5 L26 -12 L28 -4" fill="#7aab57"/><circle cx="31" cy="0" r="1.6" fill="#333"/><path d="M8 22 V30 M24 22 V30" stroke="#6f9a4f" stroke-width="4"/></g>' : '';
    return svg(woodBg('wd' + k) + paper + dino, wood('wd' + k));
  }
  /* 卡片：门缝里的邮箱卡片、淡绿色的预约卡 */
  function card(d) {
    const k = ++SEQ;
    const appt = /预约卡|就诊卡/.test(d);
    let lines;
    if (appt) {
      const g = re => (re.exec(d) || [, ''])[1];
      lines = [['初诊', g(/初诊\s*([\d-]+\s*[\d:]+)/)], ['病历号', g(/病历号\s*\**([A-Z]{2}-\d{6}-\d{4})/)], ['咨询师', g(/咨询师\s*([^\s　，。]+)/)], ['地址', g(/(北站路[^\s　，。]*)/) || '北站路 18 号 3 楼']].filter(x => x[1]);
    } else { lines = [['', (/([a-z0-9.]+@[a-z.]+)/i.exec(d.replace(/\*\*/g, '')) || [, ''])[1]]]; }
    const prop = /奶茶/.test(d) ? '<g transform="translate(300 70)"><circle r="44" fill="#f2efe8" stroke="#d9d3c6" stroke-width="3"/><circle r="38" fill="#c9a27c"/><path d="M-38 0 A38 38 0 0 0 38 0 Z" fill="#b88f66"/><rect x="-4" y="-60" width="8" height="70" rx="3" fill="#e5484d" transform="rotate(28)"/></g>' :
      /面/.test(d) ? '<g transform="translate(305 78)"><ellipse rx="58" ry="48" fill="#f4f1ea" stroke="#d6d0c4" stroke-width="3"/><ellipse rx="46" ry="37" fill="#e9c98f"/>' + [0, 1, 2, 3, 4].map(i => '<path d="M' + (-36 + i * 4) + ' ' + (-14 + i * 8) + ' C-10 ' + (-24 + i * 9) + ' 12 ' + (-4 + i * 7) + ' ' + (38 - i * 3) + ' ' + (-12 + i * 9) + '" stroke="#f7e3b5" stroke-width="3" fill="none"/>').join('') + '<path d="M-60 40 L40 -60" stroke="#8b5a2b" stroke-width="4"/></g>' : '';
    const cw = appt ? 220 : 250, ch = appt ? 140 : 110;
    const cardG = '<g transform="rotate(' + (appt ? -6 : 4) + ' 170 160)"><rect x="' + (170 - cw / 2) + '" y="' + (160 - ch / 2) + '" width="' + cw + '" height="' + ch + '" rx="6" fill="' + (appt ? '#d9efe0' : '#ffffff') + '" stroke="' + (appt ? '#a9cdb4' : '#d6d6d6') + '"/>' +
      (appt ? T(170, 116, '来访者就诊卡', { size: 14, anchor: 'middle', weight: 700, fill: '#2f6b4a' }) + lines.map((l, i) => T(80, 140 + i * 20, l[0] + '　' + l[1], { size: 12.5, fill: '#234' })).join('') : T(170, 166, lines[0][1], { size: 13, anchor: 'middle', fill: '#222', font: "Consolas,'Courier New',monospace" })) + '</g>';
    return svg(woodBg('wd' + k) + prop + '<ellipse cx="174" cy="232" rx="120" ry="8" fill="#000" opacity=".12"/>' + cardG, wood('wd' + k));
  }
  /* 蛋糕：小卡片上的字照描述写 */
  function cake(d) {
    const k = ++SEQ;
    const q = quoteOf(d) || '生日快乐';
    const straw = /草莓/.test(d);
    return svg('<rect width="400" height="260" fill="#efe6da"/><ellipse cx="200" cy="200" rx="130" ry="34" fill="#fff" stroke="#e0d6c8" stroke-width="3"/>' +
      '<path d="M120 196 L120 140 Q200 120 280 140 L280 196 Q200 214 120 196 Z" fill="' + (straw ? '#fbe3e8' : '#fff7ea') + '" stroke="#e5d3c0"/><path d="M120 140 Q200 120 280 140 Q200 160 120 140 Z" fill="#fffdf8" stroke="#eadccc"/>' +
      '<path d="M120 168 Q200 184 280 168" stroke="' + (straw ? '#f28aa2' : '#f0d9b5') + '" stroke-width="6" fill="none"/>' +
      (straw ? '<g fill="#e23b4e"><path d="M170 132 Q178 118 186 132 Q178 144 170 132"/><path d="M200 128 Q208 114 216 128 Q208 140 200 128"/><path d="M230 132 Q238 118 246 132 Q238 144 230 132"/></g><g fill="#3e8f3e"><path d="M175 121 l3 -5 l3 5z M205 117 l3 -5 l3 5z M235 121 l3 -5 l3 5z"/></g>' : [150, 175, 200, 225, 250].map(x => '<circle cx="' + x + '" cy="134" r="7" fill="#fffdf7" stroke="#eadfcd"/>').join('')) +
      '<path d="M250 136 L262 60" stroke="#c9a37a" stroke-width="2"/><g transform="rotate(-6 262 52)"><rect x="214" y="30" width="96" height="40" rx="3" fill="#fff" stroke="#d7cfc2"/>' + T(262, 56, q, { size: 13, anchor: 'middle', fill: '#5a3e2b', font: "'KaiTi','STKaiti',serif" }) + '</g>');
  }
  /* 一盘曲奇，边上一圈黑 */
  function cookies() {
    const k = ++SEQ; const r = rnd(42);
    let c = ''; for (let i = 0; i < 8; i++) { const x = 130 + (i % 4) * 46 + r() * 8, y = 110 + Math.floor(i / 4) * 52 + r() * 8; const burnt = i % 2 === 0; c += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="21" fill="' + (burnt ? '#3b2a1e' : '#d6a35f') + '"/><circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + (burnt ? 15 : 19) + '" fill="#d9a865"/>' + [0, 1, 2].map(j => '<circle cx="' + (x - 6 + j * 6).toFixed(0) + '" cy="' + (y - 4 + (j % 2) * 7).toFixed(0) + '" r="2.4" fill="#5a3a22"/>').join(''); }
    return svg('<rect width="400" height="260" fill="#e7ddd0"/><ellipse cx="200" cy="138" rx="150" ry="100" fill="#fbfbf9" stroke="#ddd5c8" stroke-width="4"/>' + c);
  }
  /* 糖醋排骨（MJ 那张加女式旧表；XW 那张加米饭和筷子） */
  function ribs(d) {
    const k = ++SEQ; const r = rnd(7);
    let p = ''; for (let i = 0; i < 9; i++) { const x = 140 + (i % 3) * 40 + r() * 10, y = 100 + Math.floor(i / 3) * 34 + r() * 8, a = (r() * 60 - 30).toFixed(0); p += '<g transform="rotate(' + a + ' ' + x.toFixed(0) + ' ' + y.toFixed(0) + ')"><rect x="' + (x - 20).toFixed(0) + '" y="' + (y - 11).toFixed(0) + '" width="40" height="22" rx="10" fill="#8e2f1c"/><rect x="' + (x - 16).toFixed(0) + '" y="' + (y - 8).toFixed(0) + '" width="22" height="7" rx="3" fill="#c25a3a" opacity=".7"/><rect x="' + (x + 12).toFixed(0) + '" y="' + (y - 3).toFixed(0) + '" width="12" height="6" rx="3" fill="#efe3cf"/></g>'; }
    for (let i = 0; i < 16; i++) p += '<ellipse cx="' + (130 + r() * 140).toFixed(0) + '" cy="' + (90 + r() * 90).toFixed(0) + '" rx="1.8" ry="1" fill="#fff6e0"/>';
    const watch = /表/.test(d) ? '<g><path d="M300 260 L330 150 Q336 130 356 134 L400 150 L400 260 Z" fill="#efc9a6"/><rect x="318" y="168" width="70" height="26" rx="4" fill="#5b3a26" transform="rotate(18 352 181)"/>' + [0, 1, 2, 3, 4].map(i => '<circle cx="' + (328 + i * 12) + '" cy="' + (172 + i * 4) + '" r="1.8" fill="#2c1b10"/>').join('') + '<circle cx="342" cy="178" r="15" fill="#e8e3d6" stroke="#b9a77d" stroke-width="3"/><path d="M342 178 L342 168 M342 178 L349 181" stroke="#333" stroke-width="1.5"/><path d="M332 170 L352 188" stroke="#8d8d8d" stroke-width=".8"/></g>' : '';
    const rice = /米饭/.test(d) ? '<g transform="translate(330 70)"><ellipse rx="46" ry="38" fill="#f6f6f2" stroke="#d8d4c8" stroke-width="3"/><ellipse rx="36" ry="28" fill="#fffdf6"/>' + Array.from({ length: 18 }, (_, i) => '<ellipse cx="' + ((i * 37) % 50 - 25) + '" cy="' + ((i * 23) % 36 - 18) + '" rx="3" ry="1.4" fill="#eee9da"/>').join('') + '</g><path d="M300 240 L392 150 M310 248 L398 160" stroke="#7a4a24" stroke-width="5" stroke-linecap="round"/>' : '';
    return svg('<rect width="400" height="260" fill="#d9cdbd"/><ellipse cx="190" cy="140" rx="135" ry="96" fill="#fdfdfb" stroke="#ddd6c9" stroke-width="4"/><ellipse cx="190" cy="140" rx="108" ry="74" fill="#f4efe6"/>' + p + rice + watch);
  }
  function generic(d) {
    const k = ++SEQ;
    return svg('<rect width="400" height="260" fill="#e6e8eb"/><rect x="14" y="14" width="372" height="232" fill="none" stroke="#c9cdd2" stroke-dasharray="6 5"/>' + wrap(d.replace(/\*\*/g, ''), 22).slice(0, 5).map((l, i) => T(200, 108 + i * 20, l, { size: 13, anchor: 'middle', fill: '#667' })).join(''));
  }
  function photoSVG(desc) {
    const d = String(desc || '');
    if (/水塔/.test(d)) return tower(d);
    if (/SUV|车牌/.test(d)) return suv(d);
    if (/台阶|后巷/.test(d)) return alley(d);
    if (/工牌/.test(d)) return badge(d);
    if (/判决书|通知书|意见书/.test(d)) return doc(d);
    if (/蛋糕/.test(d)) return cake(d);
    if (/曲奇/.test(d)) return cookies(d);
    if (/排骨/.test(d)) return ribs(d);
    if (/预约卡|就诊卡|卡片/.test(d)) return card(d);
    return generic(d);
  }
  /* 真实照片（用 RealVisXL 生成，线索文字按透视印在纸面上）：按描述里的关键词找对应的照片 */
  const PHOTOS = [
    [d => /灯塔/.test(d) && /蜡笔/.test(d), 'nn_lighthouse'],
    [d => /排骨/.test(d) && /表/.test(d), 'mj_ribs'], [d => /卡片/.test(d) && /奶茶/.test(d), 'mj_card'], [d => /判决书/.test(d), 'yw_judge'],
    [d => /SUV|车牌/.test(d), 'yw_suv'], [d => /台阶|后巷/.test(d), 'fkw_alley'], [d => /预约卡|就诊卡/.test(d), 'xw_card'], [d => /排骨/.test(d) && /米饭/.test(d), 'xw_ribs'],
    [d => /信访/.test(d), 'xh_letter'], [d => /拿铁/.test(d), 'lmw_latte'], [d => /奶油蛋糕/.test(d), 'lcw_cake'],
    [d => /工牌/.test(d), 'lcw_badge'], [d => /水塔/.test(d), 'swz_tower']
  ];
  function photoSrc(desc) { const d = String(desc || ''); const sc = /卷宗翻拍\s*(BRS\d)-(\d+)/.exec(d); if (sc) return 'img/photos/scan_' + sc[1].toLowerCase() + '_' + sc[2] + '.jpg';   /* V3.75：暗格卷宗的手机翻拍照片（先于下面的关键词，免得"判决书""信访"配到别的照片） */ const hit = PHOTOS.find(([f]) => f(d)); return hit ? 'img/photos/' + hit[1] + '.jpg' : ''; }
  window.YD2PH = { photoSVG, photoSrc };
})();
