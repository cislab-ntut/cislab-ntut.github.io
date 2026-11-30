/* ==========================================================
   CIS Lab 主程式（純原生 JS，不需 jQuery）
   ========================================================== */
(function () {
	'use strict';

	var CIS = window.CIS;
	var root = document.documentElement;
	var $ = CIS.$, lang = CIS.lang, ui = CIS.ui, esc = CIS.esc, md = CIS.md, mdInline = CIS.mdInline,
		bi = CIS.bi, getText = CIS.getText, failMsg = CIS.failMsg;

	var LIMIT = { news: 5, alumniYears: 3 };   // 首頁最新消息最多 5 則；校友預設顯示最近 3 屆
	var SHOW_THESIS = false;   // 畢業論文先不公開：資料保留在 content/alumni.md，改成 true 就會在彈窗顯示、也能搜尋
	var expanded = { alumni: false };

	/* ---------------- Preloader ---------------- */
	// 第一次進站播完 Logo 組裝動畫（約 1.8 秒）再淡出；同一次瀏覽再進來或偏好減少動態時直接淡出
	var quickIntro = root.classList.contains('intro-seen') ||
		(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
	var INTRO_MS = quickIntro ? 0 : 1850;
	function hidePreloader() {
		var p = $('preloader');
		if (!p || p.classList.contains('is-hidden')) return;
		p.classList.add('is-hidden');
		try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
	}
	window.addEventListener('load', function () {
		setTimeout(hidePreloader, Math.max(0, INTRO_MS - performance.now()));
	});
	setTimeout(hidePreloader, 5000);

	/* 論文、榮譽已移到 achievements.html：舊網址 index.html#Publications / #Honors 自動轉過去 */
	function redirectMoved() {
		if (/^#(Publications|Honors)$/.test(location.hash)) location.replace('achievements.html' + location.hash);
	}
	redirectMoved();
	window.addEventListener('hashchange', redirectMoved);

	/* ---------------- 選單高亮 ---------------- */
	var links = Array.prototype.slice.call(document.querySelectorAll('.menu a'));
	var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
	var spyQueued = false;
	function spy() {
		spyQueued = false;
		var y = window.innerHeight * 0.35, current = -1;
		targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= y) current = i; });
		links.forEach(function (a, i) { a.classList.toggle('active', i === current); });
		if (current >= 0 && window.innerWidth <= 768) {
			var a = links[current], menu = a.closest('.menu');
			var left = a.parentNode.offsetLeft - (menu.clientWidth - a.parentNode.offsetWidth) / 2;
			if (Math.abs(menu.scrollLeft - left) > 4) menu.scrollTo({ left: left, behavior: 'smooth' });
		}
	}
	window.addEventListener('scroll', function () {
		if (!spyQueued) { spyQueued = true; requestAnimationFrame(spy); }
	}, { passive: true });


	/* ---------------- 首頁最新消息（最多 5 則，置頂優先；全部公告在 news.html） ---------------- */
	function renderHomeNews() {
		var list = $('newsList');
		CIS.loadNews().then(function (all) {
			var shown = all.slice(0, LIMIT.news);
			CIS.setNewsOrder(shown.filter(function (p) { return p.body; }).map(function (p) { return p.id; }));
			list.innerHTML = shown.length
				? '<ul class="news-rows">' + shown.map(CIS.newsItemHTML).join('') + '</ul>'
				: '<p class="state-msg">' + ui('noNews') + '</p>';
			$('newsAllCount').textContent = all.length ? ui('newsAllCount')(all.length) : '';
		}).catch(function (e) { failMsg(list, e); });
	}

	/* ---------------- 成員 / 歷屆成員 ---------------- */
	var GROUP_GRADIENTS = [
		'linear-gradient(135deg, #f37335, #f68084)',
		'linear-gradient(135deg, #a6c0fe, #f68084)',
		'linear-gradient(135deg, #f6b26b, #fdc830)',
		'linear-gradient(135deg, #7f9cf5, #30d2be)'
	];
	function avatarText(name) {
		if (/^[\u4e00-\u9fff]+$/.test(name)) return name.length >= 3 ? name.slice(-2) : name.slice(-1);
		return name.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
	}


	// 英文名：有第二個英文法定姓名（例如雙重國籍）時一起列出，例如「Kai-Che Shih / Benjamin Schoen」
	function enName(p) { return [p.en].concat(p.legal || []).filter(Boolean).join(' / '); }
	var memberShown = [];
	function drawMembers(groups) {
		var box = $('membersList'), en = lang() === 'en';   // 只有英文模式用英文名當主名，日文模式顯示漢字
		memberShown = [];
		// 分頁上的人數：members.md 裡所有人（老師不在名單裡，所以不算）
		$('membersCount').textContent = groups.reduce(function (n, g) { return n + g.people.length; }, 0) || '';
		box.innerHTML = groups.map(function (g, gi) {
			var grad = GROUP_GRADIENTS[gi % GROUP_GRADIENTS.length];
			return '<div class="member-group"><h2>' + esc(CIS.secName(g)) + '<span class="count">' + ui('people')(g.people.length) + '</span></h2>' +
				'<ul class="member-grid">' + g.people.map(function (p) {
					p.grad = grad;
					var idx = memberShown.push(p) - 1;
					var pe = enName(p), main = en && pe ? pe : p.zh, sub = en ? (pe ? p.zh : '') : pe;
					var av = p.photo
						? '<img class="avatar" src="' + esc(p.photo) + '" alt="" loading="lazy">'
						: '<span class="avatar notranslate" translate="no" style="--g:' + grad + '" aria-hidden="true">' + esc(avatarText(p.zh)) + '</span>';
					return '<li><button type="button" class="member" data-person="m:' + idx + '" aria-haspopup="dialog">' + av +
						'<span class="member-name notranslate" translate="no">' + esc(main) + '</span>' +
						(sub ? '<span class="member-en notranslate" translate="no">' + esc(sub) + '</span>' : '') +
						(p.coadvisor ? '<span class="co-badge"><i class="fa-solid fa-handshake"></i>' + ui('coBadge') + '</span>' : '') +
						'</button></li>';
				}).join('') + '</ul></div>';
		}).join('');
	}

	/* ---------------- 歷屆成員 ---------------- */

	var alumData = [], alumState = { q: '', from: null, to: null, deg: 'all' }, alumShown = [];
	// 各校代表色：北科藍綠漸層、元智藍到紅；其他學校用實驗室的橘粉色
	var SCHOOL_GRADIENTS = [
		{ re: /臺北科技|台北科技|Taipei Tech|NTUT/i, g: 'linear-gradient(135deg, #2f80ed, #30d2be)' },
		{ re: /元智|Yuan Ze|YZU/i, g: 'linear-gradient(135deg, #4d9fff, #ff5c7a)' }
	];
	var ERA_GRADIENTS = ['linear-gradient(135deg, #f37335, #f68084)', 'linear-gradient(135deg, #a6c0fe, #f68084)'];
	function eraGradient(era, i) {
		var name = [era.zh, era.en].join(' ');
		for (var k = 0; k < SCHOOL_GRADIENTS.length; k++) if (SCHOOL_GRADIENTS[k].re.test(name)) return SCHOOL_GRADIENTS[k].g;
		return ERA_GRADIENTS[i % ERA_GRADIENTS.length];
	}

	function alumYears() {
		var ys = [];
		alumData.forEach(function (e) { e.years.forEach(function (y) { var n = parseInt(y.year, 10); if (!isNaN(n) && ys.indexOf(n) < 0) ys.push(n); }); });
		return ys.sort(function (a, b) { return b - a; });
	}

	function fillYearSelects() {
		var ys = alumYears();
		if (!ys.length) return;
		var minY = ys[ys.length - 1], maxY = ys[0];
		if (alumState.from == null) alumState.from = minY;
		if (alumState.to == null) alumState.to = maxY;
		var opts = ys.slice().reverse().map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
		$('alumniFrom').innerHTML = opts; $('alumniTo').innerHTML = opts;
		$('alumniFrom').value = alumState.from; $('alumniTo').value = alumState.to;
	}

	function filterActive() {
		var ys = alumYears();
		return !!alumState.q || alumState.deg !== 'all' || (ys.length && (alumState.from !== ys[ys.length - 1] || alumState.to !== ys[0]));
	}

	function personMatch(p, q) {
		if (!q) return true;
		var hay = [p.zh, p.en, (p.legal || []).join(' '), p.note, p.now, SHOW_THESIS ? p.thesis : ''].join(' ').toLowerCase();   // 開啟論文時，中英文題目都能搜尋
		return hay.indexOf(q) >= 0;
	}

	// 學位標記：碩士／博士
	function degBadge(p) {
		return p.degree ? '<span class="deg deg--' + p.degree + '">' + esc(ui(p.degree === 'phd' ? 'degPhd' : 'degMs')) + '</span>' : '';
	}
	function drawDegreeFilter() {
		var has = {};
		alumData.forEach(function (e) { e.years.forEach(function (y) { y.people.forEach(function (p) { has[p.degree] = true; }); }); });
		var box = $('alumniDegree');
		box.hidden = !(has.ms && has.phd);   // 有博士畢業的人之後才會出現
		if (box.hidden) alumState.deg = 'all';
		box.querySelectorAll('[data-deg]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-deg') === alumState.deg ? 'true' : 'false'); });
	}

	function drawAlumni() {
		var box = $('alumniList'), en = lang() === 'en';
		var total = alumData.reduce(function (s, e) { return s + e.count; }, 0);
		$('alumniCount').textContent = total || '';
		if (!alumData.length) { box.innerHTML = ''; return; }

		var q = alumState.q.trim().toLowerCase();
		var lo = Math.min(alumState.from, alumState.to), hi = Math.max(alumState.from, alumState.to);
		var active = filterActive();
		// 預設只顯示最近幾個畢業年份（不同學校同一年都算同一屆）
		var recent = active || expanded.alumni ? null : alumYears().slice(0, LIMIT.alumniYears);
		var hiddenSet = {};
		var matched = 0;
		alumShown = [];

		var html = alumData.map(function (era, ei) {
			var groups = era.years.map(function (y) {
				var n = parseInt(y.year, 10);
				if (!isNaN(n) && (n < lo || n > hi)) return null;
				var ps = y.people.filter(function (p) { return personMatch(p, q) && (alumState.deg === 'all' || p.degree === alumState.deg); });
				if (!ps.length) return null;
				return { y: y, ps: ps };
			}).filter(Boolean);
			if (!groups.length) return '';
			var visible = [];
			groups.forEach(function (g) {
				matched += g.ps.length;
				if (!recent || recent.indexOf(parseInt(g.y.year, 10)) >= 0) visible.push(g); else hiddenSet[g.y.year] = true;
			});
			if (!visible.length) return '';

			var range = era.min === era.max ? era.min : era.min + '–' + era.max;
			var divider = era.zh ? '<div class="era-divider" role="separator">' +
				'<span class="era-label"><i class="fa-solid fa-building-columns"></i>' +
				'<b>' + esc(CIS.secName(era)) + '</b>' +
				'<small>' + esc(ui('eraRange')(range, era.count)) + '</small></span></div>' : '';

			return '<div class="era era-' + ei + '" style="--g:' + eraGradient(era, ei) + '">' + divider +
				visible.map(function (g) {
					var label = /^\d{4}$/.test(g.y.year) ? ui('alumniYear')(g.y.year) : g.y.year;
					return '<div class="alum-year"><h3>' + esc(label) + '<span class="count">' + ui('people')(g.ps.length) + '</span></h3>' +
						'<ul class="alum-grid">' + g.ps.map(function (p) {
							var pe = enName(p), main = en && pe ? pe : p.zh, sub = en ? (pe ? p.zh : '') : pe;
							// 英文名的連字號換成不斷行的連字號：放不下時只在空格處換行（例如 Carlomagno Amaya Flores）
							var nb = function (v) { return esc(v).replace(/-/g, '\u2011'); };
							var inner = '<span class="avatar avatar--sm notranslate" translate="no" aria-hidden="true">' + esc(avatarText(p.zh)) + '</span>' +
								// 學位標記放在中文名字那一行（中文名字短，英文名才有完整寬度）
								(en && sub
									? '<span class="alum-text"><span class="alum-name alum-name--latin notranslate" translate="no">' + nb(main) + '</span>' +
										'<span class="alum-line"><span class="alum-en notranslate" translate="no">' + esc(sub) + '</span>' + degBadge(p) + '</span></span>'
									: '<span class="alum-text"><span class="alum-line"><span class="alum-name notranslate" translate="no">' + esc(main) + '</span>' + degBadge(p) + '</span>' +
										(sub ? '<span class="alum-en notranslate" translate="no">' + nb(sub) + '</span>' : '') + '</span>');
							p.grad = eraGradient(era, ei);
							var idx = alumShown.push(p) - 1;
							return '<li><button type="button" class="alum-chip has-info" data-person="a:' + idx + '" aria-haspopup="dialog">' + inner + '</button></li>';
						}).join('') + '</ul></div>';
				}).join('') + '</div>';
		}).join('');

		box.innerHTML = html || '<p class="state-msg"><i class="fa-solid fa-user-slash"></i> ' + ui('noMatch') + '</p>';

		var ys = alumYears();
		$('alumniSummary').textContent = active
			? ui('matched')(matched)
			: ui('alumTotal')(total, ys[ys.length - 1], ys[0]);
		$('alumniReset').hidden = !active;

		var hiddenYears = Object.keys(hiddenSet).length;
		var more = $('alumniMore');
		if (active) { more.hidden = true; }
		else if (hiddenYears > 0 || expanded.alumni) {
			more.hidden = false;
			more.innerHTML = expanded.alumni
				? '<i class="fa-solid fa-chevron-up"></i>' + ui('less')
				: '<i class="fa-solid fa-chevron-down"></i>' + ui('moreYears')(hiddenYears);
		} else more.hidden = true;
	}

	$('alumniMore').addEventListener('click', function () {
		var was = expanded.alumni;
		expanded.alumni = !expanded.alumni;
		drawAlumni();
		if (was) $('Members').scrollIntoView();
	});
	var searchTimer;
	$('alumniSearch').addEventListener('input', function (e) {
		clearTimeout(searchTimer);
		searchTimer = setTimeout(function () { alumState.q = e.target.value; drawAlumni(); }, 150);
	});
	['alumniFrom', 'alumniTo'].forEach(function (id, i) {
		$(id).addEventListener('change', function (e) {
			alumState[i ? 'to' : 'from'] = parseInt(e.target.value, 10);
			drawAlumni();
		});
	});
	$('alumniDegree').addEventListener('click', function (e) {
		var b = e.target.closest('[data-deg]');
		if (!b) return;
		alumState.deg = b.getAttribute('data-deg');
		drawDegreeFilter();
		drawAlumni();
	});
	$('alumniReset').addEventListener('click', function () {
		var ys = alumYears();
		alumState.q = ''; $('alumniSearch').value = ''; alumState.deg = 'all'; drawDegreeFilter();
		alumState.from = ys[ys.length - 1]; alumState.to = ys[0];
		$('alumniFrom').value = alumState.from; $('alumniTo').value = alumState.to;
		drawAlumni();
	});

	/* 成員 / 校友彈窗 */
	var dlg = $('alumDialog'), dlgList = 'a', dlgIdx = -1;
	function personList(k) { return k === 'm' ? memberShown : alumShown; }
	function notPublic() { return '<span class="not-public">' + ui('notPublic') + '</span>'; }
	function infoRow(icon, label, valueHtml) {
		return '<div class="info-row"><dt><i class="fa-solid ' + icon + '"></i>' + label + '</dt><dd>' + (valueHtml || notPublic()) + '</dd></div>';
	}
	// 個人連結：自己的網站、GitHub、HackMD、LinkedIn、ORCID 各一顆附圖示的小按鈕
	function linksHtml(links) {
		if (!links || !links.length) return '';
		return '<span class="link-chips">' + links.map(function (l) {
			var path = l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
			var user = path.split('/')[1] || '', icon, text;
			if (l.kind === 'github') { icon = 'fa-brands fa-github'; text = 'GitHub' + (user ? ' · ' + user : ''); }
			else if (l.kind === 'hackmd') { icon = 'fa-solid fa-file-pen'; text = 'HackMD' + (user ? ' · ' + user : ''); }
			else if (l.kind === 'orcid') { icon = 'fa-brands fa-orcid'; text = 'ORCID' + (user ? ' · ' + user : ''); }
			else if (l.kind === 'linkedin') { user = /^in$|^company$/.test(user) ? path.split('/')[2] || '' : user; icon = 'fa-brands fa-linkedin'; text = 'LinkedIn' + (user ? ' · ' + user : ''); }
			else { icon = 'fa-solid fa-globe'; text = path; }
			return '<a class="link-chip link-chip--' + l.kind + '" href="' + esc(l.url) + '" target="_blank" rel="noopener">' +
				'<i class="' + icon + '" aria-hidden="true"></i><span>' + esc(text) + '</span></a>';
		}).join('') + '</span>';
	}
	function emailHtml(mail) {
		var m = String(mail || '').trim().replace(/\s+(at|AT)\s+/, '@').match(/^([^@\s]+)@([^@\s]+)$/);
		if (!m) return mail ? esc(mail) : '';
		return '<span>' + esc(m[1]) + ' AT ' + esc(m[2]) + '</span> <button type="button" class="copy-btn" data-copy-user="' + esc(m[1]) + '" data-copy-domain="' + esc(m[2]) + '"><i class="fa-regular fa-copy"></i>' + ui('copyShort') + '</button>';
	}

	// 共指教授等文字裡的人名不給 Google 翻譯（例如「邱德泉 教授」「Prof. Te-Chuan Chiu」）
	function keepNames(html) {
		return String(html)
			.replace(/([\u4e00-\u9fff]{2,4})(\s*)(教授|老師|博士)/g, '<span class="notranslate" translate="no">$1</span>$2$3')
			.replace(/\b((?:Prof|Dr)\.\s+[A-Z][A-Za-z-]+(?:\s+[A-Z][A-Za-z-]+)+)/g, '<span class="notranslate" translate="no">$1</span>');
	}
	function openPerson(k, i) {
		var list = personList(k), p = list[i];
		if (!p) return;
		dlgList = k; dlgIdx = i;
		var en = lang() === 'en', isAlum = p.kind === 'alumni';
		var pe = enName(p), main = en && pe ? pe : p.zh, sub = en ? (pe ? p.zh : '') : pe;

		var tags = '';
		if (isAlum) {
			if (p.degree) tags += '<span class="pill deg-pill deg--' + p.degree + '"><i class="fa-solid fa-graduation-cap"></i> ' + esc(ui(p.degree === 'phd' ? 'gradPhd' : 'gradMs')) + '</span>';
			if (p.year) tags += '<span class="pill"><i class="fa-regular fa-calendar"></i> ' + esc(ui('alumniYear')(p.year)) + '</span>';
			if (p.era && p.era.zh) tags += '<span class="pill"><i class="fa-solid fa-building-columns"></i> ' + esc(CIS.secName(p.era)) + '</span>';
			if (p.stillHere) tags += '<span class="pill pill--now"><i class="fa-solid fa-circle"></i> ' + esc(ui('stillHere')) + '</span>';
		} else {
			tags += '<span class="pill pill--now"><i class="fa-solid fa-circle"></i> ' + ui('currentMember') + '</span>';
			if (p.group) tags += '<span class="pill">' + esc(CIS.secName(p.group)) + '</span>';
			if (p.msYear) tags += '<span class="pill deg-pill deg--ms"><i class="fa-solid fa-graduation-cap"></i> ' + esc(ui('msGrad')(p.msYear)) + '</span>';
		}

		var h = '<div class="dlg-head">' +
			(p.photo ? '<img class="avatar" src="' + esc(p.photo) + '" alt="">'
				: '<span class="avatar notranslate" translate="no" style="--g:' + (p.grad || ERA_GRADIENTS[0]) + '" aria-hidden="true">' + esc(avatarText(p.zh)) + '</span>') +
			'<div><h2 id="alumDlgName" class="notranslate" translate="no">' + esc(main) + '</h2>' + (sub ? '<p class="dlg-en notranslate" translate="no">' + esc(sub) + '</p>' : '') +
			'<p class="dlg-tags">' + tags + '</p></div></div>';

		// 共同指導（例如清大資工共指的博士生）
		if (p.coadvisor) {
			h += '<div class="co-box"><i class="fa-solid fa-handshake"></i><div>' +
				'<b>' + ui(isAlum ? 'coTitleAlum' : 'coTitle') + '</b>' +
				'<p>' + ui(isAlum ? 'coWith' : 'coMain') + keepNames(mdInline(bi(p.coadvisor))) + '</p>' +
				'<p class="muted">' + ui('coTail') + '</p></div></div>';
		}

		h += '<dl class="info-list">' +
			(isAlum ? infoRow('fa-briefcase', ui('now'), p.now ? mdInline(bi(p.now)) : '') : '') +
			infoRow('fa-link', ui('website'), linksHtml(p.links)) +
			infoRow('fa-envelope', 'Email', emailHtml(p.email)) +
			(p.note ? infoRow('fa-circle-info', ui('note'), mdInline(bi(p.note))) : '') +
			'</dl>';

		// 畢業論文：題目可寫「中文 // English // 日本語」，有連結就可以點
		if (SHOW_THESIS && p.thesis) {
			// 英文、日文頁面都顯示英文題目（沒有英文題目時才顯示中文），下方小字附上中文原題
			var tp = String(p.thesis).split(/\s+\/\/\s+/), zhMode = CIS.lang() === 'zh';
			var shown = zhMode ? tp[0] : (tp[1] || tp[0]);
			var t = esc(shown), alt = zhMode ? '' : tp[0];
			h += '<h3><i class="fa-solid fa-scroll"></i> ' + ui('thesis') + '</h3><div class="thesis-box">' +
				(p.thesisUrl ? '<a href="' + esc(p.thesisUrl) + '" target="_blank" rel="noopener">' + t + ' <i class="fa-solid fa-arrow-up-right-from-square"></i></a>' : '<p class="thesis-title">' + t + '</p>') +
				(alt && alt !== shown ? '<p class="thesis-alt">' + esc(alt) + '</p>' : '') +
				'<p class="thesis-meta">' + esc([p.era && p.era.zh ? CIS.secName(p.era) : '', p.year].filter(Boolean).join(' · ')) + '</p></div>';
		}
		$('alumDlgBody').innerHTML = h;
		$('alumPos').textContent = (i + 1) + ' / ' + list.length;
		$('alumPrev').disabled = i <= 0;
		$('alumNext').disabled = i >= list.length - 1;
		if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
		dlg.querySelector('.dlg-inner').scrollTop = 0;
	}
	function closePerson() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }

	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-person]');
		if (!b) return;
		var v = b.getAttribute('data-person').split(':');
		openPerson(v[0], parseInt(v[1], 10));
	});
	$('alumClose').addEventListener('click', closePerson);
	$('alumPrev').addEventListener('click', function () { openPerson(dlgList, dlgIdx - 1); });
	$('alumNext').addEventListener('click', function () { openPerson(dlgList, dlgIdx + 1); });
	dlg.addEventListener('click', function (e) { if (e.target === dlg) closePerson(); });
	dlg.addEventListener('keydown', function (e) {
		if (e.target.closest('button, a') && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		if (e.key === 'ArrowLeft' && dlgIdx > 0) openPerson(dlgList, dlgIdx - 1);
		if (e.key === 'ArrowRight' && dlgIdx < personList(dlgList).length - 1) openPerson(dlgList, dlgIdx + 1);
	});
	dlg.addEventListener('close', function () {
		var b = document.querySelector('[data-person="' + dlgList + ':' + dlgIdx + '"]');
		if (b) b.focus();
	});

	// Tabs
	var tabs = [$('tab-current'), $('tab-alumni')];
	function selectTab(i, focus) {
		tabs.forEach(function (t, j) {
			var on = i === j;
			t.setAttribute('aria-selected', on ? 'true' : 'false');
			t.tabIndex = on ? 0 : -1;
			$(t.getAttribute('aria-controls')).hidden = !on;
		});
		if (focus) tabs[i].focus();
	}
	tabs.forEach(function (t, i) {
		t.addEventListener('click', function () { selectTab(i); });
		t.addEventListener('keydown', function (e) {
			if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); selectTab((i + 1) % 2, true); }
		});
	});
	function handleAlumniHash() {
		if (location.hash === '#Alumni') {
			selectTab(1);
			$('Members').scrollIntoView();
		}
	}
	window.addEventListener('hashchange', handleAlumniHash);


	/* ---------------- 老大的閃卡：跟著滑鼠或手指傾斜、反光 ---------------- */
	var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
	function attachHolo(card) {
		if (!card) return;
		var MAX = 14;   // 最大傾斜角度
		function set(k, v) { card.style.setProperty(k, v); }
		// 每個畫面只更新一次（手機的 touchmove 很密，每次都重畫反光會卡）
		var pending = null, raf = 0;
		function move(e) {
			pending = { x: e.clientX, y: e.clientY };
			if (!raf) raf = requestAnimationFrame(apply);
		}
		function apply() {
			raf = 0;
			if (!pending) return;
			var e = { clientX: pending.x, clientY: pending.y }; pending = null;
			var r = card.getBoundingClientRect();
			var x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
			var y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
			set('--mx', (x * 100).toFixed(1) + '%');
			set('--my', (y * 100).toFixed(1) + '%');
			set('--hyp', Math.min(1, Math.hypot(x - .5, y - .5) * 2).toFixed(3));
			if (!still) {
				set('--ry', ((x - .5) * 2 * MAX).toFixed(2) + 'deg');
				set('--rx', ((.5 - y) * 2 * MAX).toFixed(2) + 'deg');
			}
			card.classList.add('is-active');
		}
		function reset() {
			pending = null; if (raf) { cancelAnimationFrame(raf); raf = 0; }
			card.classList.remove('is-active');
			set('--rx', '0deg'); set('--ry', '0deg');
			set('--mx', '50%'); set('--my', '50%'); set('--hyp', '0');
		}
		card.addEventListener('pointermove', move);
		card.addEventListener('pointerleave', reset);
		card.addEventListener('pointercancel', reset);
		card.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') reset(); });
		card.resetHolo = reset;
	}
	attachHolo($('bossCard'));
	attachHolo($('bigCard'));

	/* ---------------- 開卡包：點卡片 → 飛到畫面中央、轉三圈、光芒四射；點旁邊或 Esc 收回 ---------------- */
	(function () {
		var src = $('bossCard'), stage = $('cardStage'), fly = $('cardFly');
		if (!src || !stage) return;
		var flip = fly.querySelector('.card-flip'), busy = false;
		var RATIO = 675 / 900;
		var angle = 0;   // 目前翻到的角度：0 正面、180 背面（可以一直往同方向翻，所以會累加）
		function setAngle(a, animate) {
			angle = a;
			flip.style.transition = animate && !still ? 'transform .55s cubic-bezier(.2,.9,.25,1.15)' : 'none';
			flip.style.transform = 'rotateY(' + a.toFixed(1) + 'deg)';
			fly.classList.toggle('is-back', Math.round(a / 180) % 2 !== 0);
		}

		function target() {
			var vw = window.innerWidth, vh = window.innerHeight;
			var h = Math.min(vh * .76, 640), w = h * RATIO;
			if (w > vw * .84) { w = vw * .84; h = w / RATIO; }
			return { left: (vw - w) / 2, top: (vh - h) / 2 - 12, width: w, height: h };
		}
		function place(r) {
			fly.style.left = r.left + 'px'; fly.style.top = r.top + 'px';
			fly.style.width = r.width + 'px'; fly.style.height = r.height + 'px';
		}
		// 原本卡片相對於中央大卡片的位移與縮放（以中心點對齊）
		function delta(from, to) {
			return 'translate(' + ((from.left + from.width / 2) - (to.left + to.width / 2)).toFixed(1) + 'px,' +
				((from.top + from.height / 2) - (to.top + to.height / 2)).toFixed(1) + 'px) scale(' + (from.width / to.width).toFixed(3) + ')';
		}
		function sparks() {
			var box = $('cardSparks'), html = '';
			if (still) { box.innerHTML = ''; return; }
			for (var i = 0; i < 26; i++) {
				html += '<span class="card-spark" style="--a:' + (Math.random() * 360).toFixed(0) + 'deg;--d:' + (140 + Math.random() * 260).toFixed(0) +
					'px;--s:' + (5 + Math.random() * 10).toFixed(0) + 'px;--t:' + (.8 + Math.random() * .7).toFixed(2) + 's;--delay:' + (.25 + Math.random() * .5).toFixed(2) + 's"></span>';
			}
			box.innerHTML = html;
		}
		function open() {
			if (busy || stage.open) return;
			busy = true;
			if (src.resetHolo) src.resetHolo();
			var from = src.getBoundingClientRect(), to = target();
			place(to);
			drag = null;
			setAngle(0, false);
			sparks();
			if (stage.showModal) stage.showModal(); else stage.setAttribute('open', '');
			src.style.visibility = 'hidden';
			if (still || !fly.animate) { busy = false; return; }
			fly.animate([
				{ transform: delta(from, to) },
				{ transform: 'translateY(-36px) scale(1.06)', offset: .62 },
				{ transform: 'none' }
			], { duration: 1150, easing: 'cubic-bezier(.2,.8,.2,1)' });
			flip.animate([
				{ transform: 'rotateY(0deg)' },
				{ transform: 'rotateY(1080deg)' }
			], { duration: 1350, easing: 'cubic-bezier(.12,.72,.22,1)' }).onfinish = function () { busy = false; };
		}
		function close() {
			if (busy || !stage.open) return;
			busy = true;
			if ($('bigCard').resetHolo) $('bigCard').resetHolo();
			var done = function () {
				if (stage.close) stage.close(); else stage.removeAttribute('open');
				src.style.visibility = '';
				busy = false;
				src.focus({ preventScroll: true });
			};
			if (still || !fly.animate) return done();
			var from = src.getBoundingClientRect(), to = fly.getBoundingClientRect();
			flip.animate([{ transform: 'rotateY(' + angle + 'deg)' }, { transform: 'rotateY(' + (angle - 360) + 'deg)' }], { duration: 600, easing: 'ease-in' });
			var fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' });
			fly.animate([{ transform: 'none' }, { transform: delta(from, to) }], { duration: 600, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' })
				.onfinish = function () { done(); fly.getAnimations().forEach(function (a) { a.cancel(); }); fade.cancel(); };
		}

		/* 翻面：點卡片翻一面；左右拖曳時卡片跟著手指轉，放開後停在比較近的那一面（甩快一點就直接翻過去） */
		var drag = null, DEG_PER_PX = .55, dragEndAt = 0;
		function flipBy(dir) { if (!busy && stage.open) setAngle(Math.round(angle / 180) * 180 + 180 * dir, true); }
		fly.addEventListener('pointerdown', function (e) {
			if (busy || e.button > 0) return;
			drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, a0: angle, moved: false, lx: e.clientX, lt: e.timeStamp, v: 0,
				touch: e.pointerType !== 'mouse' };
		});
		fly.addEventListener('pointermove', function (e) {
			if (!drag || e.pointerId !== drag.id) return;
			var dx = e.clientX - drag.x0;
			// 觸控：手指滑動是用來看閃光（交給 attachHolo），快速左右滑一下才翻面（在放開時判斷）
			if (drag.touch) { if (Math.hypot(dx, e.clientY - drag.y0) > 10) drag.moved = true; return; }
			if (!drag.moved && Math.abs(dx) < 6) return;
			if (!drag.moved) {
				drag.moved = true;
				try { fly.setPointerCapture(e.pointerId); } catch (err) {}
				if ($('bigCard').resetHolo) $('bigCard').resetHolo();
				fly.classList.add('is-dragging');
			}
			var dt = e.timeStamp - drag.lt;
			if (dt > 0) drag.v = drag.v * .5 + ((e.clientX - drag.lx) / dt) * .5;   // px/ms，平滑一下
			drag.lx = e.clientX; drag.lt = e.timeStamp;
			setAngle(drag.a0 + dx * DEG_PER_PX, false);
		});
		function endDrag(e) {
			if (!drag || e.pointerId !== drag.id) return;
			var d = drag; drag = null;
			fly.classList.remove('is-dragging');
			if (!d.moved) { if (e.type === 'pointerup') flipBy(1); return; }   // 沒拖動 = 點一下
			if (d.touch) {
				var sx = e.clientX - d.x0, sy = e.clientY - d.y0, st = e.timeStamp - d.t0;
				if (e.type === 'pointerup' && Math.abs(sx) > 50 && Math.abs(sx) > Math.abs(sy) * 1.5 && st < 400) {
					dragEndAt = Date.now();
					if ($('bigCard').resetHolo) $('bigCard').resetHolo();
					flipBy(sx > 0 ? 1 : -1);
				}
				return;
			}
			dragEndAt = Date.now();   // 拖完放開時滑鼠可能在卡片外，接著的 click 不能當成「點旁邊收回」
			var snap = Math.round(angle / 180) * 180;
			if (Math.abs(d.v) > .45 && Math.abs(angle - d.a0) < 270) {             // 甩動：往甩的方向翻到下一面
				snap = (d.v > 0 ? Math.floor(angle / 180) + 1 : Math.ceil(angle / 180) - 1) * 180;
			}
			setAngle(snap, true);
		}
		fly.addEventListener('pointerup', endDrag);
		fly.addEventListener('pointercancel', endDrag);
		fly.addEventListener('keydown', function (e) {
			if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); flipBy(1); }
			else if (e.key === 'ArrowLeft') { e.preventDefault(); flipBy(-1); }
		});

		src.addEventListener('click', open);
		src.addEventListener('keydown', function (e) {
			if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
		});
		$('cardClose').addEventListener('click', close);
		stage.addEventListener('click', function (e) { if (Date.now() - dragEndAt > 400 && !e.target.closest('.card-fly, .card-close')) close(); });
		stage.addEventListener('cancel', function (e) { e.preventDefault(); close(); });   // Esc
		window.addEventListener('resize', function () { if (stage.open && !busy) place(target()); });
	})();

	/* ---------------- 老大標籤：博 N 學長（每年 9 月自動 +1） ---------------- */
	var BOSS_PHD = { year: 2026, n: 17 };   // 2026 年 9 月起為「博17」
	function bossYears() {
		var d = new Date(), academic = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
		return BOSS_PHD.n + (academic - BOSS_PHD.year);
	}
	function drawBossTip() { $('bossTip').textContent = ui('bossTip')(bossYears()); }
	$('bossTag').addEventListener('click', function () { this.classList.toggle('show-tip'); });
	$('bossTag').addEventListener('blur', function () { this.classList.remove('show-tip'); });

	/* ---------------- 載入全部內容 ---------------- */
	function renderAll() {
		drawBossTip();
		renderHomeNews();
		CIS.loadPeople().then(function (d) {
			drawMembers(d.members);
			alumData = d.alumni;
			fillYearSelects();
			drawDegreeFilter();
			drawAlumni();
			return Promise.all([
				// 論文、榮譽在 achievements.html；首頁只取筆數
				getText('content/publications.md').then(function (t) {
					$('pubsTotal').textContent = CIS.countPubs(CIS.parseDoc(t));
				}).catch(function (e) { console.error(e); }),
				getText('content/honors.md').then(function (t) {
					$('honorsTotal').textContent = CIS.countHonors(CIS.parseDoc(t));
				}).catch(function (e) { console.error(e); })
			]);
		}).catch(function (e) { failMsg($('membersList'), e); failMsg($('alumniList'), e); });
	}

	CIS.onLang(renderAll);
	renderAll();
	spy();

	// 動態內容載入後，若網址帶錨點再定位一次
	window.addEventListener('load', function () {
		if (location.hash === '#Alumni') return handleAlumniHash();
		if (location.hash && location.hash.indexOf('#news-') !== 0) setTimeout(function () {
			var el = document.getElementById(location.hash.slice(1));
			if (el) el.scrollIntoView();
		}, 500);
	});
})();
