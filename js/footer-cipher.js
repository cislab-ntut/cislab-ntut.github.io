/* ==========================================================
   頁尾：用十六進位字元拼出 CIS LAB
   捲到頁尾時由左到右浮現；滑鼠或手指掃過的地方會重新加密
   ========================================================== */
(function () {
	'use strict';
	var canvas = document.getElementById('footerCipher');
	if (!canvas || !canvas.getContext) return;
	var ctx = canvas.getContext('2d');
	var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
	var HEX = '0123456789ABCDEF', FRAME = 70, REVEAL_MS = 1500, REACH = 80;
	var W = 0, H = 0, cw = 0, ch = 0, left = 0, mw = 0, cells = [];
	var raf = 0, last = 0, visible = false, shownAt = 0, pointer = null;
	var mask = new Image();

	function hex() { return HEX[Math.floor(Math.random() * 16)]; }

	function build() {
		if (!mask.naturalWidth) return;
		var dpr = Math.min(window.devicePixelRatio || 1, 2);
		W = canvas.clientWidth;
		mw = Math.min(560, W * .8);
		left = (W - mw) / 2;
		cw = Math.max(5, mw / 110); ch = cw * 1.3;
		var cols = Math.round(mw / cw), rows = Math.round(mw * mask.naturalHeight / mask.naturalWidth / ch);
		H = Math.ceil((rows + 2) * ch);
		canvas.style.height = H + 'px';
		canvas.width = W * dpr; canvas.height = H * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.font = '700 ' + (ch * .92).toFixed(1) + 'px ui-monospace, Consolas, Menlo, monospace';
		ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

		// 把字標縮到「一格一個像素」，有顏色的格子就是筆畫
		var off = document.createElement('canvas'), o = off.getContext('2d');
		off.width = cols; off.height = rows;
		o.imageSmoothingQuality = 'high';
		o.drawImage(mask, 0, 0, cols, rows);
		var px = o.getImageData(0, 0, cols, rows).data;
		var pad = Math.ceil(left / cw);
		cells = [];
		for (var r = -1; r <= rows; r++) {
			for (var c = -pad; c < cols + pad; c++) {
				var inside = r >= 0 && r < rows && c >= 0 && c < cols;
				cells.push({ x: left + (c + .5) * cw, y: (r + 1.5) * ch, on: inside && px[(r * cols + c) * 4 + 3] > 110, s: hex() });
			}
		}
	}

	function draw(t) {
		ctx.clearRect(0, 0, W, H);
		var front = still ? Infinity : (t - shownAt) / REVEAL_MS * (W + 120);   // 解密前緣的位置
		cells.forEach(function (c) {
			var near = pointer ? Math.max(0, 1 - Math.hypot(c.x - pointer.x, c.y - pointer.y) / REACH) : 0;
			var edge = front - c.x, fresh = edge > 0 && edge < 120;
			if (!still && Math.random() < (near > 0 || fresh ? .5 : .006)) c.s = hex();
			var lit = c.on && edge > 0;
			if (near > 0 || (fresh && c.on)) ctx.fillStyle = 'rgba(255,143,149,' + (lit ? .95 : .12 + near * .4).toFixed(2) + ')';
			else ctx.fillStyle = lit ? 'rgba(255,255,255,.92)' : 'rgba(190,204,255,.11)';
			ctx.fillText(c.s, c.x, c.y);
		});
	}
	function loop(t) {
		raf = visible && !still ? requestAnimationFrame(loop) : 0;
		if (t - last < FRAME) return;
		last = t;
		draw(t);
	}
	function wake() { if (!raf && !still) raf = requestAnimationFrame(loop); }

	function point(e) {
		var r = canvas.getBoundingClientRect();
		pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
	}
	mask.onload = function () {
		build(); draw(performance.now());
		var width = W;
		window.addEventListener('resize', function () {
			if (canvas.clientWidth === width) return;
			width = canvas.clientWidth; build(); draw(performance.now());
		});
		if (still) return;
		new IntersectionObserver(function (es) {
			var now = es[es.length - 1].isIntersecting;
			if (now && !visible) shownAt = performance.now();   // 每次捲回頁尾都重新解密一次
			visible = now;
			if (visible) wake();
		}, { threshold: .25 }).observe(canvas);
		canvas.addEventListener('pointermove', point);
		canvas.addEventListener('pointerdown', point);
		['pointerleave', 'pointercancel'].forEach(function (k) { canvas.addEventListener(k, function () { pointer = null; }); });
	};
	mask.src = 'image/logo/logo-wordmark.png';

	/* 草叢：每一叢在精靈球滾到時晃一下（路線與時間對應 index.css 的 ball-path） */
	var field = document.createElement('div'), LOOP = 15, TUFT = 44, fieldW = 0;
	field.className = 'footer-field';
	field.setAttribute('aria-hidden', 'true');
	canvas.parentNode.insertBefore(field, canvas.nextSibling);
	function plant() {
		if (field.clientWidth === fieldW) return;
		fieldW = field.clientWidth;
		var star = '<i class="fa-solid fa-star"></i>';
		var html = '<span class="field-ball"><b></b>' + star + star + star + '</span>';
		for (var x = -12; x < fieldW; x += TUFT) {
			var f = (x + 24) / fieldW;
			var at = f < .5 ? .4 * (f + .05) / .55 : .6 + .4 * (f - .5) / .55;   // 球經過這一叢的時間（0–1）
			html += '<span class="field-tuft" style="left:' + x + 'px;--at:' + ((at - 1.01) * LOOP).toFixed(2) + 's"></span>';
		}
		field.innerHTML = html;
	}
	plant();
	window.addEventListener('resize', plant);
	if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
		field.classList.toggle('is-live', es[es.length - 1].isIntersecting);
	}).observe(field);
	else field.classList.add('is-live');
})();
