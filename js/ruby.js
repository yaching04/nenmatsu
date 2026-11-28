/* むずかしい漢字にふりがなを付ける（小学校で習わない漢字・指定の語） */
(function (global) {
  'use strict';
  var TERMS = [
    ['源泉控除対象配偶者', 'げんせんこうじょたいしょうはいぐうしゃ'],
    ['同一生計配偶者', 'どういつせいけいはいぐうしゃ'],
    ['扶養控除等申告書', 'ふようこうじょとうしんこくしょ'],
    ['給与所得者', 'きゅうよしょとくしゃ'],
    ['給与所得控除', 'きゅうよしょとくこうじょ'],
    ['公的年金等控除', 'こうてきねんきんとうこうじょ'],
    ['所得金額調整控除', 'しょとくきんがくちょうせいこうじょ'],
    ['配偶者特別控除', 'はいぐうしゃとくべつこうじょ'],
    ['配偶者控除', 'はいぐうしゃこうじょ'],
    ['障害者控除', 'しょうがいしゃこうじょ'],
    ['寡婦控除', 'かふこうじょ'],
    ['ひとり親控除', 'ひとりおやこうじょ'],
    ['勤労学生控除', 'きんろうがくせいこうじょ'],
    ['控除対象扶養親族', 'こうじょたいしょうふようしんぞく'],
    ['老人扶養親族', 'ろうじんふようしんぞく'],
    ['青色事業専従者', 'あおいろじぎょうせんじゅうしゃ'],
    ['白色事業専従者', 'しろいろじぎょうせんじゅうしゃ'],
    ['事業専従者', 'じぎょうせんじゅうしゃ'],
    ['特定親族', 'とくていしんぞく'],
    ['扶養親族', 'ふようしんぞく'],
    ['扶養控除', 'ふようこうじょ'],
    ['同居老親等', 'どうきょろうしんとう'],
    ['特別障害者', 'とくべつしょうがいしゃ'],
    ['一般障害者', 'いっぱんしょうがいしゃ'],
    ['勤労学生', 'きんろうがくせい'],
    ['非居住者', 'ひきょじゅうしゃ'],
    ['所轄税務署長', 'しょかつぜいむしょちょう'],
    ['源泉徴収', 'げんせんちょうしゅう'],
    ['年末調整', 'ねんまつちょうせい'],
    ['直系尊属', 'ちょっけいそんぞく'],
    ['退職所得', 'たいしょくしょとく'],
    ['見積額', 'みつもりがく'],
    ['個人番号', 'こじんばんごう'],
    ['住民票', 'じゅうみんひょう'],
    ['世帯主', 'せたいぬし'],
    ['続柄', 'つづきがら'],
    ['配偶者', 'はいぐうしゃ'],
    ['給与', 'きゅうよ'],
    ['扶養', 'ふよう'],
    ['控除', 'こうじょ'],
    ['寡婦', 'かふ'],
    ['所得', 'しょとく'],
    ['申告書', 'しんこくしょ'],
    ['記載例', 'きさいれい'],
    ['記載', 'きさい'],
    ['添付', 'てんぷ'],
    ['婚姻', 'こんいん'],
    ['支払', 'しはらい'],
    ['療養', 'りょうよう'],
    ['所轄', 'しょかつ'],
    ['年齢', 'ねんれい'],
    ['又は', 'または'],
    ['保健福祉', 'ほけんふくし'],
    ['療育手帳', 'りょういくてちょう'],
    ['続き柄', 'つづきがら'],
    ['内縁', 'ないえん'],
    ['結婚', 'けっこん'],
    ['離婚', 'りこん'],
    ['範囲', 'はんい'],
    ['名称', 'めいしょう'],
    ['管轄', 'かんかつ'],
    ['和暦', 'われき'],
    ['西暦', 'せいれき'],
    ['斜線', 'しゃせん'],
    ['一般', 'いっぱん'],
    ['根拠', 'こんきょ'],
    ['該当', 'がいとう'],
    ['項目', 'こうもく'],
    ['事項', 'じこう'],
    ['名簿', 'めいぼ'],
    ['医療', 'いりょう'],
    ['治療', 'ちりょう'],
    ['見込み', 'みこみ'],
    ['甥', 'おい'],
    ['姪', 'めい'],
    ['桁', 'けた'],
    ['途中', 'とちゅう'],
    ['詳しい', 'くわしい'],
    ['戻る', 'もどる'],
    ['印刷', 'いんさつ'],
    ['添付書類', 'てんぷしょるい'],
    ['及び', 'および'],
    ['欄', 'らん'],
    ['歳', 'さい'],
    ['超', 'ちょう']
  ];

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ふりがなは、元の文字より横に長くならないように大きさを決める
  // （長いと、iPhone（WebKit）では漢字のあいだが広がったり、となりのふりがなと重なって、文字がずれて見える）。
  // 元の文字の幅 ≒ 文字数 × 1em、ふりがなの幅 ≒ かなの数 × 大きさ。10px までで、小さくても 8px 以上にする。
  // em や min()/max() で書くと、WebKit が 9px 未満を 9px に直してしまうので、px で決める（fit）。
  function ratio(base, kana) { return Math.round(base.length / kana.length * 1000) / 1000; }

  function wrap(text) {
    var out = '', i = 0;
    while (i < text.length) {
      var hit = null, kana = null, t;
      for (t = 0; t < TERMS.length; t++) {
        var k = TERMS[t][0];
        if (text.length - i >= k.length && text.substr(i, k.length) === k) {
          hit = k; kana = TERMS[t][1]; break;
        }
      }
      if (hit) {
        out += '<ruby>' + esc(hit) + '<rt data-n="' + ratio(hit, kana) + '">' + esc(kana) + '</rt></ruby>';
        i += hit.length;
      } else {
        // 「（」の直前で行が折れないようにする（ふりがなのあとにカッコだけが次の行へ行くのを防ぐ）
        if (text.charAt(i) === '（' && out) out += '⁠';
        out += esc(text.charAt(i));
        i += 1;
      }
    }
    return out;
  }

  function skipEl(el) {
    if (!el || !el.closest) return true;
    if (el.closest('.tehon-crop, .tehon-txt, ruby, rt, rp, script, style, code')) return true;
    if (/^(SCRIPT|STYLE|TEXTAREA|INPUT|RUBY|RT|RP|CODE)$/.test(el.tagName)) return true;
    return false;
  }

  function sideCap(sib, dir, bf) {
    var cap = bf * 0.4;
    if (!sib) return cap;
    if (sib.nodeType === 1) return sib.tagName === 'RUBY' ? 0 : cap;
    if (sib.nodeType !== 3) return cap;
    var len = sib.nodeValue.length;
    if (len === 0) return cap;
    var other = dir > 0 ? sib.nextSibling : sib.previousSibling;
    if (other && other.nodeType === 1 && other.tagName === 'RUBY') return Math.max(0, Math.min(cap, len * bf * 0.5 - 1.5));
    return Math.min(cap, len * bf);
  }
  function fit(root) {
    if (!root || !root.querySelectorAll) return;
    var cache = new Map();
    Array.prototype.forEach.call(root.querySelectorAll('rt[data-n]'), function (rt) {
      var ru = rt.parentNode, par = ru && ru.parentNode;
      if (!par || par.nodeType !== 1) return;
      var bf = cache.get(par);
      if (bf == null) { bf = parseFloat(getComputedStyle(par).fontSize) || 16; cache.set(par, bf); }
      var px = Math.max(8, Math.min(10, Math.floor(bf * parseFloat(rt.getAttribute('data-n')) * 10) / 10));
      rt.style.fontSize = px + 'px';
      // それでもふりがなが元の文字より長いときは、となりの文字の上へ少しはみ出させる（ふつうの日本語の組み方と同じ）。
      // こうしないと、漢字のあいだや前後が空いて、文字がずれて見える。となりが別のふりがなの語なら、その側にはみ出さない。
      var baseLen = ru.textContent.length - rt.textContent.length;
      var extra = rt.textContent.length * px - baseLen * bf;
      rt.style.marginLeft = ''; rt.style.marginRight = '';
      if (extra > 0.5) {
        var pv = ru.previousSibling, nx = ru.nextSibling;
        // となりが別のふりがなの語のときは、その側へははみ出さない（ふりがな同士がぶつかるため）。
        // 間に短い文字（「・」「と」など）だけがあるときは、そのはばの半分までにする（となりのふりがなも、はみ出すため）。
        var capL = sideCap(pv, -1, bf), capR = sideCap(nx, 1, bf);
        var l = capL > 0 ? 1 : 0, r = capR > 0 ? 1 : 0;
        if (l || r) {
          var share = extra / (l + r);
          rt.style.marginLeft = (l ? -Math.min(capL, share) : 0).toFixed(1) + 'px';
          rt.style.marginRight = (r ? -Math.min(capR, share) : 0).toFixed(1) + 'px';
        }
      }
    });
  }

  function apply(root) {
    if (!root) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = tw.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var t = node.nodeValue;
      if (!t || !/[一-龯]/.test(t)) return;
      if (skipEl(node.parentElement)) return;
      var html = wrap(t);
      if (html.indexOf('<ruby>') < 0) return;
      var sp = document.createElement('span');
      sp.innerHTML = html;
      var parent = node.parentNode;
      while (sp.firstChild) parent.insertBefore(sp.firstChild, node);
      parent.removeChild(node);
    });
    fit(root);
  }

  var api = { apply: apply, fit: fit, wrap: wrap, TERMS: TERMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NMRuby = api;
})(typeof window !== 'undefined' ? window : global);
