/* ==========================================================
   點擊效果：點的地方跳出一顆小精靈球，旁邊彈開幾顆黃、紅、藍星星
   ========================================================== */
(function () {
	'use strict';

	var canvas = document.getElementById('sparkle-canvas');
	if (!canvas || !canvas.getContext) return;
	var ctx = canvas.getContext('2d');
	var W = 0, H = 0, parts = [], running = false, last = 0;
	var MAX = 120, INK = '#14192b', STARS = ['#ffcb05', '#ff5a6e', '#5b9bff'];
	var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

	function resize() {
		var dpr = Math.min(window.devicePixelRatio || 1, 2);
		W = window.innerWidth; H = window.innerHeight;
		canvas.width = W * dpr; canvas.height = H * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}
	resize();
	window.addEventListener('resize', resize);

	function rand(a, b) { return a + Math.random() * (b - a); }

	function pop(x, y) {
		parts.push({ draw: ring, x: x, y: y, vx: 0, vy: 0, g: 0, age: 0, life: 320, size: 24, rot: 0, spin: 0 });
		if (!reduced) {
			var side = Math.random() < .5 ? -1 : 1;
			parts.push({ draw: ball, x: x, y: y, vx: side * rand(.5, 1.2), vy: -5, g: .26, age: 0, life: 720, size: 10, rot: 0, spin: side * .16 });
			for (var i = 0; i < 6; i++) {
				var a = (i + rand(-.25, .25)) / 6 * Math.PI * 2, v = rand(2.4, 3.8);
				parts.push({ draw: star, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .05, age: 0, life: rand(420, 620), size: rand(5, 8), rot: rand(0, 6), spin: rand(-.12, .12), color: STARS[i % 3] });
			}
		}
		if (parts.length > MAX) parts.splice(0, parts.length - MAX);
		if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
	}

	/* 以下都以 (0, 0) 為中心畫；t 是 0→1 的進度 */
	function ring(p, t) {
		ctx.globalAlpha = (1 - t) * .8;
		ctx.lineWidth = 3 * (1 - t) + .5;
		ctx.strokeStyle = '#ffcb05';
		ctx.beginPath(); ctx.arc(0, 0, 5 + p.size * t, 0, 6.284); ctx.stroke();
	}
	function star(p, t) {
		var r = p.size * (1 - t * .5);
		ctx.globalAlpha = Math.min(1, (1 - t) * 2);
		ctx.beginPath();
		for (var i = 0; i < 10; i++) {
			var q = i % 2 ? r * .48 : r, a = i * Math.PI / 5 - Math.PI / 2;
			ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
		}
		ctx.closePath();
		ctx.lineJoin = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
		ctx.fillStyle = p.color; ctx.fill();
	}
	function ball(p, t) {
		var r = p.size * Math.min(1, t * 6);
		ctx.globalAlpha = Math.min(1, (1 - t) * 3);
		ctx.fillStyle = '#f6f2f8'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.284); ctx.fill();
		ctx.fillStyle = '#e23a52'; ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fill();
		ctx.strokeStyle = INK; ctx.lineWidth = 2;
		ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.284); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
		ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * .32, 0, 6.284); ctx.fill(); ctx.stroke();
	}

	function tick(now) {
		var dt = Math.max(0, Math.min(now - last, 40)), k = dt / 16.67;
		last = now;
		ctx.clearRect(0, 0, W, H);
		parts = parts.filter(function (p) { return (p.age += dt) < p.life; });
		parts.forEach(function (p) {
			p.vy += p.g * k; p.x += p.vx * k; p.y += p.vy * k; p.rot += p.spin * k;
			ctx.save();
			ctx.translate(p.x, p.y); ctx.rotate(p.rot);
			p.draw(p, p.age / p.life);
			ctx.restore();
		});
		if (parts.length) requestAnimationFrame(tick);
		else { running = false; ctx.clearRect(0, 0, W, H); }
	}

	window.addEventListener('pointerdown', function (e) {
		if (!e.button) pop(e.clientX, e.clientY);
	}, { passive: true });
})();
