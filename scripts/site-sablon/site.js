// Namaz Yolu web sitesi: vakit kutuları. Veri /v/<il>.json dosyalarından gelir.
(function () {
  var NAMES = ['İmsak', 'Güneş', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
  function istanbulNow() {
    // Türkiye sabit UTC+3 kullanır
    var d = new Date(Date.now() + 3 * 3600 * 1000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), sec: d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toSec(s) { var p = s.split(':'); return +p[0] * 3600 + +p[1] * 60; }
  function dayRow(data, y, m, d) {
    var key = y + '-' + pad(m);
    var mo = data.months[key];
    return mo ? mo[d - 1] : null;
  }
  function nextDay(y, m, d) {
    var t = new Date(Date.UTC(y, m - 1, d + 1));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  function cache() { return (window.__vk = window.__vk || {}); }
  function load(slug, cb) {
    var c = cache();
    if (c[slug]) return cb(c[slug]);
    fetch('/v/' + slug + '.json').then(function (r) { return r.json(); }).then(function (j) { c[slug] = j; cb(j); }).catch(function () {});
  }
  function fmt(sec) {
    sec = Math.max(0, sec);
    return pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor((sec % 3600) / 60)) + ':' + pad(sec % 60);
  }
  // data-vakit="slug" içeren her kapsayıcıyı doldurur
  function render(box, data) {
    var n = istanbulNow();
    var row = dayRow(data, n.y, n.m, n.d);
    if (!row) return;
    var cur = -1, i;
    for (i = 0; i < 6; i++) if (toSec(row[i]) <= n.sec) cur = i;
    var nextIdx = cur + 1, nextSec, label;
    if (nextIdx > 5) {
      var nd = nextDay(n.y, n.m, n.d), nr = dayRow(data, nd.y, nd.m, nd.d) || row;
      nextSec = 86400 + toSec(nr[0]); label = NAMES[0];
    } else { nextSec = toSec(row[nextIdx]); label = NAMES[nextIdx]; }
    var list = box.querySelector('[data-liste]');
    if (list) {
      list.innerHTML = row.map(function (t, k) {
        return '<li' + (k === nextIdx % 6 ? ' class="on"' : '') + '><span>' + NAMES[k] + '</span><b>' + t + '</b></li>';
      }).join('');
    }
    var grid = box.querySelector('[data-kutu]');
    if (grid) {
      grid.innerHTML = row.map(function (t, k) {
        return '<div' + (k === nextIdx % 6 ? ' class="on"' : '') + '><small>' + NAMES[k] + '</small><b>' + t + '</b></div>';
      }).join('');
    }
    var cd = box.querySelector('[data-sayac]');
    function tick() {
      var s = istanbulNow().sec;
      var left = nextSec - s;
      if (cd) cd.innerHTML = label + ' vaktine <b>' + fmt(left) + '</b>';
      var big = box.querySelector('[data-sayac-b]');
      if (big) big.textContent = fmt(left);
      var lb = box.querySelector('[data-sayac-l]');
      if (lb) lb.textContent = label + ' vaktine kalan süre';
      if (left < 0) location.reload();
    }
    tick();
    if (!box.__t) box.__t = setInterval(tick, 1000);
    // bugünkü satırı ay tablosunda vurgula
    var tr = document.querySelector('tr[data-gun="' + n.y + '-' + pad(n.m) + '-' + pad(n.d) + '"]');
    if (tr) tr.className = 'today';
  }
  document.querySelectorAll('[data-vakit]').forEach(function (box) {
    var slug = box.getAttribute('data-vakit');
    load(slug, function (d) { render(box, d); });
    var sel = box.querySelector('select.il');
    if (sel) {
      sel.addEventListener('change', function () {
        if (sel.dataset.git === '1') { location.href = '/namaz-vakitleri/' + sel.value + '.html'; return; }
        box.setAttribute('data-vakit', sel.value);
        var h = box.querySelector('[data-il-ad]'); if (h) h.textContent = sel.options[sel.selectedIndex].text;
        load(sel.value, function (d) { render(box, d); });
      });
    }
  });
  // ay seçici (şehir sayfası)
  var ms = document.getElementById('ay-sec');
  if (ms) {
    var slug = ms.getAttribute('data-slug');
    ms.addEventListener('change', function () {
      load(slug, function (d) {
        var key = ms.value, rows = d.months[key]; if (!rows) return;
        var tb = document.getElementById('ay-tablo');
        tb.innerHTML = rows.map(function (r, k) {
          var day = key + '-' + pad(k + 1);
          var dt = new Date(Date.UTC(+key.slice(0, 4), +key.slice(5) - 1, k + 1));
          var wd = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'][dt.getUTCDay()];
          return '<tr data-gun="' + day + '"><td class="n">' + (k + 1) + ' ' + wd + '</td>' + r.map(function (t) { return '<td class="t">' + t + '</td>'; }).join('') + '</tr>';
        }).join('');
        var n = istanbulNow(), tr = document.querySelector('tr[data-gun="' + n.y + '-' + pad(n.m) + '-' + pad(n.d) + '"]');
        if (tr) tr.className = 'today';
      });
    });
  }
})();
