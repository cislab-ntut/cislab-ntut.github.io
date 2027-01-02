/* ==========================================================
   首頁主視覺：從 Logo 節點往外延伸的節點網路
   1. 背景畫布：節點與連線
   2. Logo 動畫：載入時畫出來，之後偶爾有訊號點沿著連線走進鎖頭
   ========================================================== */
(function () {
	'use strict';
	var canvas = document.getElementById('heroNet'), logo = document.getElementById('heroLogo');
	if (!canvas || !logo || !canvas.getContext) return;
	var ctx = canvas.getContext('2d'), hero = canvas.parentNode;
	var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

	// 首頁 Banner 填滿到螢幕下緣：量出上方導覽列與手機底部選單的高度，交給 index.css 計算
	var nav = document.querySelector('nav'), menu = nav && nav.querySelector('.container');   // 手機版時 .container 固定在螢幕下緣
	function fit() {
		hero.style.setProperty('--hero-top', nav.offsetHeight + 'px');
		hero.style.setProperty('--hero-foot', (menu && getComputedStyle(menu).position === 'fixed' ? menu.offsetHeight : 0) + 'px');
	}
	if (nav) {
		fit();
		window.addEventListener('resize', fit);
		if (window.ResizeObserver) { var fitRo = new ResizeObserver(fit); fitRo.observe(nav); if (menu) fitRo.observe(menu); }
	}

	// Logo 外圈節點（座標同 #cis-mark 的 viewBox：70 38 302 288）
	var ANCHORS = [[271, 50.5], [129.5, 70], [351, 115.5], [83.5, 184], [146, 281], [248, 313], [347, 277]];
	var CELL = 150, DRIFT = 16, NEAR = 200;
	var PACKETS = 7, PACKET_SPEED = .05;   // 背景同時傳送的光點數、每毫秒走幾 px
	var W = 0, H = 0, nodes = [], edges = [], packets = [], raf = 0, visible = true, pointer = null;

	// 固定種子：每次載入、每個尺寸的排列都一致
	function random(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

	function build() {
		var dpr = Math.min(window.devicePixelRatio || 1, 2);
		W = hero.clientWidth; H = hero.clientHeight;
		canvas.width = W * dpr; canvas.height = H * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		var h = hero.getBoundingClientRect(), b = logo.getBoundingClientRect();
		var lx = b.left - h.left, ly = b.top - h.top, k = b.width / 302;
		var cx = lx + b.width / 2, cy = ly + b.height / 2, keep = b.width * .62;
		var rnd = random(20271);
		nodes = ANCHORS.map(function (a) { return { x: lx + (a[0] - 70) * k, y: ly + (a[1] - 38) * k, fixed: true }; });
		for (var gy = -CELL / 2; gy < H + CELL; gy += CELL) {
			for (var gx = -CELL / 2; gx < W + CELL; gx += CELL) {
				var x = gx + rnd() * CELL * .8, y = gy + rnd() * CELL * .8, size = 3 + rnd() * 4, phase = rnd() * 6.28;
				if (Math.hypot(x - cx, y - cy) < keep) continue;   // Logo 周圍留白
				nodes.push({ x: x, y: y, size: size, phase: phase });
			}
		}
		edges = []; packets = [];
		var seen = {};
		nodes.forEach(function (n, i) {
			nodes.map(function (m, j) { return { j: j, d: Math.hypot(m.x - n.x, m.y - n.y) }; })
				.filter(function (o) { return o.j !== i && !(n.fixed && nodes[o.j].fixed); })
				.sort(function (p, q) { return p.d - q.d; })
				.slice(0, n.fixed ? 2 : 3)
				.forEach(function (o) {
					var key = Math.min(i, o.j) + '-' + Math.max(i, o.j);
					if (!seen[key]) { seen[key] = true; edges.push([n, nodes[o.j]]); }
				});
		});
	}

	// 離 Logo 越遠越淡，文字那側保持乾淨；游標附近稍微亮一點
	function alpha(x, y) {
		var a = W > 768 ? .11 + .4 * Math.pow(Math.max(0, Math.min(1, x / W)), 2) : .15;
		if (pointer) a += .35 * Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / NEAR);
		return a;
	}
	function draw(t) {
		ctx.clearRect(0, 0, W, H);
		nodes.forEach(function (n) {
			var p = n.fixed || still ? 0 : t / 2200 + n.phase;
			n.px = n.x + (p ? Math.sin(p) * DRIFT : 0);
			n.py = n.y + (p ? Math.cos(p * .8) * DRIFT : 0);
		});
		ctx.lineWidth = 1;
		edges.forEach(function (e) {
			var a = e[0], b = e[1];
			ctx.strokeStyle = 'rgba(190,204,255,' + alpha((a.px + b.px) / 2, (a.py + b.py) / 2).toFixed(3) + ')';
			ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
		});
		nodes.forEach(function (n) {
			if (n.fixed) return;
			ctx.fillStyle = 'rgba(190,204,255,' + Math.min(1, alpha(n.px, n.py) * 1.7).toFixed(3) + ')';
			ctx.fillRect(n.px - n.size / 2, n.py - n.size / 2, n.size, n.size);
		});
	}
	// 光點沿著連線走到下一個節點，再隨機接到相鄰的連線；走幾段後淡出、換一個起點
	function spawn(t) {
		var e = edges[Math.floor(Math.random() * edges.length)], flip = Math.random() < .5;
		return { from: e[flip ? 1 : 0], to: e[flip ? 0 : 1], at: t + Math.random() * 2500, hops: 3 + Math.floor(Math.random() * 3), first: true };
	}
	function drawPackets(t) {
		if (still || !edges.length) return;
		var want = W > 768 ? PACKETS : 3;
		while (packets.length < want) packets.push(spawn(t));
		packets.forEach(function (p, i) {
			if (t < p.at) return;
			var dx = p.to.px - p.from.px, dy = p.to.py - p.from.py, k = (t - p.at) * PACKET_SPEED / Math.max(1, Math.hypot(dx, dy));
			if (k >= 1) {
				var next = edges.filter(function (e) { return (e[0] === p.to || e[1] === p.to) && e[0] !== p.from && e[1] !== p.from; });
				if (p.hops <= 1 || !next.length) { packets[i] = spawn(t); return; }
				var e = next[Math.floor(Math.random() * next.length)];
				packets[i] = { from: p.to, to: e[0] === p.to ? e[1] : e[0], at: t, hops: p.hops - 1, first: false };
				return;
			}
			var x = p.from.px + dx * k, y = p.from.py + dy * k;
			var fade = p.first ? Math.min(1, k * 3) : p.hops <= 1 ? Math.min(1, (1 - k) * 3) : 1;
			ctx.fillStyle = 'rgba(255,143,149,' + (Math.min(.9, alpha(x, y) * 1.9 + .1) * fade).toFixed(3) + ')';
			ctx.fillRect(x - 2, y - 2, 4, 4);
		});
	}
	function loop(t) { draw(t); drawPackets(t); moveSignal(t); raf = visible && !still ? requestAnimationFrame(loop) : 0; }
	function wake() { if (!raf) raf = requestAnimationFrame(loop); }

	/* ---------------- Logo 動畫 ---------------- */
	// 訊號路線：都沿著 Logo 既有的連線，終點是鎖頭
	var ROUTES = [
		[[129.5, 70], [171, 103.5], [202.5, 134.5], [172, 213], [331, 272]],
		[[271, 50.5], [253.5, 125], [172, 213], [248, 313], [331, 272]],
		[[129.5, 70], [83.5, 184], [146, 281], [248, 313], [331, 272]]
	];
	var SPEED = .13, REST = 2800, LEAD = 450;   // 每毫秒走幾個 viewBox 單位；兩次訊號的間隔；起點亮起後多久出發
	var signal = null, trail = null, lock = null, dots = [], route = 0, startAt = Infinity;

	function setupLogo() {
		var svg = logo.querySelector('svg'), mark = document.getElementById('cis-mark');
		if (still || !svg || !mark) return;   // 減少動態效果：維持完整的靜態 Logo
		// <use> 裡的線條不能各自設定動畫，所以把同一份圖形複製進來
		svg.setAttribute('viewBox', mark.getAttribute('viewBox'));
		svg.innerHTML = mark.innerHTML;
		svg.querySelectorAll('line').forEach(function (el, i) {
			el.style.setProperty('--i', i);
			if (!el.parentNode.hasAttribute('stroke-dasharray')) el.setAttribute('pathLength', '1');
		});
		svg.querySelectorAll('rect').forEach(function (el, i) {
			el.style.setProperty('--i', i);
			dots.push({ el: el, x: +el.getAttribute('x') + el.getAttribute('width') / 2, y: +el.getAttribute('y') + el.getAttribute('height') / 2 });
		});
		lock = svg.querySelector('path');
		signal = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
		signal.setAttribute('class', 'hero-signal');
		signal.setAttribute('r', '4');
		signal.setAttribute('visibility', 'hidden');
		lock.parentNode.insertBefore(signal, lock);
		trail = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
		trail.setAttribute('class', 'hero-trail');
		lock.parentNode.insertBefore(trail, lock.parentNode.firstChild);   // 在節點下面、線條上面
		logo.classList.add('is-armed');

		// 等開場動畫收起來才開始，不然會被蓋住
		var pre = document.getElementById('preloader');
		function play() {
			setTimeout(function () { logo.classList.add('is-live'); startAt = performance.now() + 3200; }, 250);
		}
		if (!pre || pre.classList.contains('is-hidden')) return play();
		var mo = new MutationObserver(function () {
			if (pre.classList.contains('is-hidden')) { mo.disconnect(); play(); }
		});
		mo.observe(pre, { attributes: true, attributeFilter: ['class'] });
	}
	// 起點先亮 → 光點沿線前進，走過的線和節點跟著變粉紅 → 鎖頭亮起 → 一起淡回白色
	function nodeAt(p) {
		return dots.filter(function (d) { return Math.hypot(d.x - p[0], d.y - p[1]) < 8; })[0];
	}
	function light(p) { var d = nodeAt(p); if (d) d.el.classList.add('is-hot'); }
	function moveSignal(t) {
		if (!signal || t < startAt) return;
		var pts = ROUTES[route], left = (t - startAt - LEAD) * SPEED, done = [pts[0]];
		light(pts[0]);
		trail.classList.add('is-on');
		if (left < 0) { trail.setAttribute('points', ''); return; }
		for (var i = 1; i < pts.length; i++) {
			var a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
			if (left <= d) {
				var x = a[0] + (b[0] - a[0]) * left / d, y = a[1] + (b[1] - a[1]) * left / d;
				signal.setAttribute('cx', x);
				signal.setAttribute('cy', y);
				signal.setAttribute('visibility', 'visible');
				trail.setAttribute('points', done.concat([[x, y]]).join(' '));
				return;
			}
			left -= d;
			done.push(b);
			light(b);
		}
		trail.setAttribute('points', pts.join(' '));
		signal.setAttribute('visibility', 'hidden');
		lock.classList.add('is-hot');
		if (lock.animate) lock.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
		setTimeout(function () {
			trail.classList.remove('is-on');
			lock.classList.remove('is-hot');
			dots.forEach(function (d) { d.el.classList.remove('is-hot'); });
		}, 900);
		route = (route + 1) % ROUTES.length;
		startAt = t + REST;
	}

	function rebuild() { build(); wake(); }
	if (window.ResizeObserver) { var ro = new ResizeObserver(rebuild); ro.observe(hero); ro.observe(logo); }
	else window.addEventListener('resize', rebuild);
	if (window.IntersectionObserver) new IntersectionObserver(function (e) {
		visible = e[e.length - 1].isIntersecting;
		if (visible) wake();
	}).observe(hero);
	if (!still) {
		hero.addEventListener('pointermove', function (e) {
			if (e.pointerType !== 'mouse') return;
			var r = hero.getBoundingClientRect();
			pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
		});
		hero.addEventListener('pointerleave', function () { pointer = null; });
	}
	setupLogo();
	rebuild();
})();
