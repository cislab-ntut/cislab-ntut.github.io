/* ==========================================================
   關於我們第一段的打字效果：捲到時逐字出現，打完才跳出「老師自己打的」標籤
   還沒打到的字先用透明色占位，所以換行和外框高度不會變；點一下文字可以直接看全文
   ========================================================== */
(function () {
	'use strict';

	var lead = document.querySelector('.about-text .lead');
	if (!lead || !('IntersectionObserver' in window)) return;
	if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	var CHAR_MS = 45, MAX_MS = 6000;   // 每個字的時間；整段最多打多久（英文字母多，會自動加快）
	var original = '', parts = [], total = 0, raf = 0, played = false;

	function prepare() {
		original = lead.innerHTML;
		parts = []; total = 0;
		var walk = document.createTreeWalker(lead, NodeFilter.SHOW_TEXT), nodes = [], n;
		while ((n = walk.nextNode())) if (!n.parentElement.closest('.prof-note')) nodes.push(n);
		nodes.forEach(function (node) {
			var chars = Array.from(node.data), done = document.createElement('span'), rest = document.createElement('span');
			rest.className = 'type-rest';
			rest.textContent = node.data;
			node.replaceWith(done, rest);
			parts.push({ chars: chars, done: done, rest: rest, from: total, shown: 0 });
			total += chars.length;
		});
		lead.classList.add('is-typing');
	}
	function finish() {
		cancelAnimationFrame(raf);
		if (!lead.classList.contains('is-typing')) return;
		lead.innerHTML = original;
		lead.classList.remove('is-typing');
		lead.classList.add('is-typed');
	}
	function start() {
		if (played) return;
		played = true;
		var cur = document.createElement('span'), t0 = performance.now(), ms = Math.min(CHAR_MS, MAX_MS / total);
		cur.className = 'type-cur';
		cur.setAttribute('aria-hidden', 'true');
		(function step(now) {
			var count = Math.floor(Math.max(0, now - t0) / ms);
			if (count >= total) return finish();
			parts.forEach(function (p) {
				var k = Math.max(0, Math.min(p.chars.length, count - p.from));
				if (k !== p.shown) {
					p.done.textContent = p.chars.slice(0, k).join('');
					p.rest.textContent = p.chars.slice(k).join('');
					p.shown = k;
				}
				if (count >= p.from && count < p.from + p.chars.length && p.done.nextSibling !== cur) p.done.after(cur);
			});
			raf = requestAnimationFrame(step);
		})(t0);
	}

	prepare();
	lead.addEventListener('click', function () { if (played) finish(); });
	// 換語言時文字已整段換新：打到一半就直接顯示全文，還沒開始就重新準備
	window.CIS.onLang(function () {
		cancelAnimationFrame(raf);
		lead.classList.remove('is-typing');
		if (!played) prepare();
	});
	var io = new IntersectionObserver(function (es) {
		if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
	}, { threshold: 0.4 });
	io.observe(lead);
})();
