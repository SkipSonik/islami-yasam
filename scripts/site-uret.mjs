// namazyolu.com statik sitesini üretir (server/site).
// Uygulamadaki içerik dosyalarını (src/data) okuyup HTML sayfalara çevirir;
// ezan vakitlerini adhan ile hesaplar (Diyanet yöntemi).
//
// Kullanım (depo kökünden):
//   node --experimental-strip-types scripts/site-uret.mjs
// Vakit verisi 13 ay ileriyi kapsar; yılda en az bir kez yeniden çalıştırın.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'server/site');
const SABLON = path.join(ROOT, 'scripts/site-sablon');
const require = createRequire(path.join(ROOT, 'package.json'));
const { CalculationMethod, Coordinates, PrayerTimes, Qibla } = require('adhan');
globalThis.require = (p) => p; // veri dosyalarındaki görsel require()'ları yol olarak kalsın

const imp = (f) => import(path.join(ROOT, 'src/data', f));
const rehber = await imp('rehber.ts');
const duaVeri = await imp('dualar.ts');
const esmaVeri = await imp('esma.ts');
const tesbihatVeri = await imp('tesbihat.ts');
const sehirVeri = await imp('cities.ts');
const hicri = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/hijri-months.json'), 'utf8'));

const SITE = 'https://namazyolu.com';
const PLAY = 'https://play.google.com/store/apps/details?id=com.skipsonik.islamiyasam';
const ADS = 'ca-pub-5704710295015571';
const BUGUN = new Date();
const TARIH_ISO = BUGUN.toISOString().slice(0, 10);

// ---------- yardımcılar ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) =>
  s.toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const p2 = (n) => String(n).padStart(2, '0');
const write = (rel, content) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
};
const pages = []; // sitemap
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const GUN_UZUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const tarihYaz = (d) => `${d.getUTCDate()} ${AY[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const img = (f) => '/img/rehber/' + path.basename(f);

// ---------- şablon ----------
const NAV = [
  ['/namaz-rehberi.html', 'Namaz Rehberi'],
  ['/abdest-rehberi.html', 'Abdest'],
  ['/namaz-vakitleri.html', 'Vakitler'],
  ['/imsakiye.html', 'İmsakiye'],
  ['/dualar.html', 'Dualar'],
  ['/esmaul-husna.html', 'Esmaül Hüsna'],
  ['/tesbihat.html', 'Tesbihat'],
  ['/gorseller.html', 'Görseller'],
];

function layout({ file, title, desc, body, active = '', ld = [], og = '/img/og.jpg', noindex = false, crumbs = [] }) {
  const url = SITE + '/' + (file === 'index.html' ? '' : file);
  const ldAll = [...ld];
  if (crumbs.length) {
    ldAll.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [{ name: 'Ana sayfa', url: SITE + '/' }, ...crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url ?? url })),
    });
  }
  const crumbHtml = crumbs.length
    ? `<nav class="crumbs wrap" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a>${crumbs.map((c, i) => (i < crumbs.length - 1 ? ` › <a href="${c.url.replace(SITE, '')}">${esc(c.name)}</a>` : ` › ${esc(c.name)}`)).join('')}</nav>`
    : '';
  pages.push({ file, url });
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta name="theme-color" content="#0D6463">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Namaz Yolu">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}${og}">
<meta property="og:url" content="${url}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=Noto+Naskh+Arabic:wght@400;600&display=swap">
<link rel="stylesheet" href="/style.css">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS}" crossorigin="anonymous"></script>
${ldAll.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<div class="band"></div>
<header class="wrap">
  <div class="mast"><a href="/"><img src="/img/logo.png" alt="Namaz Yolu" width="48" height="48"><span><b>Namaz Yolu</b><small>ÜCRETSİZ İBADET REHBERİ</small></span></a></div>
  <nav class="nav" aria-label="Ana menü">${NAV.map(([h, t]) => `<a href="${h}"${active === h ? ' class="on"' : ''}>${t}</a>`).join('')}<a class="cta" href="${PLAY}">Uygulamayı indir</a></nav>
</header>
${crumbHtml}
<main>
${body}
</main>
<footer class="ft"><div class="wrap">
<div class="cols">
<div><h4>Namaz Yolu</h4><p>Ezan vakitleri, namaz ve abdest rehberi, dualar, Esmaül Hüsna ve Kur'an. Sitede oku, telefonunda yanında taşı.</p><p><a href="${PLAY}">Google Play'den indir</a></p></div>
<div><h4>Rehber</h4><ul><li><a href="/namaz-rehberi.html">Namaz nasıl kılınır?</a></li><li><a href="/abdest-rehberi.html">Abdest nasıl alınır?</a></li><li><a href="/tesbihat.html">Namaz sonrası tesbihat</a></li><li><a href="/dualar.html">Günlük dualar</a></li><li><a href="/esmaul-husna.html">Esmaül Hüsna</a></li></ul></div>
<div><h4>Vakitler</h4><ul><li><a href="/namaz-vakitleri.html">81 il namaz vakitleri</a></li><li><a href="/namaz-vakitleri/istanbul.html">İstanbul</a></li><li><a href="/namaz-vakitleri/ankara.html">Ankara</a></li><li><a href="/namaz-vakitleri/izmir.html">İzmir</a></li><li><a href="/imsakiye.html">Ramazan imsakiyesi</a></li></ul></div>
<div><h4>Site</h4><ul><li><a href="/hakkimizda.html">Hakkımızda</a></li><li><a href="/iletisim.html">İletişim</a></li><li><a href="/gizlilik.html">Gizlilik politikası</a></li><li><a href="/gorseller.html">Özel gün görselleri</a></li></ul></div>
</div>
<div class="cp">© ${BUGUN.getUTCFullYear()} Namaz Yolu · Google Play'de Göçler Store tarafından yayımlanır · <a href="mailto:akingocler@gmail.com">akingocler@gmail.com</a></div>
</div></footer>
<script src="/site.js" defer></script>
</body>
</html>
`;
}

const uygulamaBandi = (resim = '/img/ekran/t-vakitler.webp', baslik = 'Namaz Yolu cebinde: bildirimli ezan, kıble, hatim') => `
<div class="wrap"><div class="inline-app"><img src="/img/logo.png" alt="" width="56" height="56"><div><b>${esc(baslik)}</b><span class="small">Android telefon, tablet ve TV için ücretsiz. Hesap açmak gerekmez, internetsiz de vakitleri gösterir.</span></div><a class="btn c" href="${PLAY}">▶ Google Play'den indir</a></div></div>`;

function buyukBand() {
  return `<div class="wrap"><div class="band2"><div><span class="kicker" style="color:#f6d58a">Namaz Yolu uygulaması</span><h2>Vakit girince telefonun haber versin</h2><p>Dakikası dakikasına ezan vakitleri ve bildirimler, Medine mushafıyla Kur'an-ı Kerim, kıble pusulası, namaz takibi, hatim, zikirmatik ve dualar. Hepsi tek uygulamada, ücretsiz ve hesap açmadan.</p><a class="btn w" href="${PLAY}">▶ Google Play'den indir</a></div><div class="shots"><img src="/img/ekran/t-rehber.webp" alt="Namaz Yolu abdest ve namaz rehberi ekranı" loading="lazy"><img src="/img/ekran/t-vakitler.webp" alt="Namaz Yolu ezan vakitleri ekranı" loading="lazy"><img src="/img/ekran/t-dualar.webp" alt="Namaz Yolu dualar ekranı" loading="lazy"></div></div></div>`;
}

// ---------- vakit hesabı ----------
const TR81 = ['Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin', 'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale', 'Kırklareli', 'Kırşehir', 'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak'];
// cities.ts'te bulunmayanlar için il merkezi koordinatları
const YEDEK = { 'Hakkâri': [37.5744, 43.7408], 'Iğdır': [39.9237, 44.0450], 'Kilis': [36.7184, 37.1212], 'Şırnak': [37.5164, 42.4611], 'Ardahan': [41.1105, 42.7022], 'Bayburt': [40.2552, 40.2249], 'Bartın': [41.6344, 32.3375], 'Düzce': [40.8438, 31.1565], 'Yalova': [40.6500, 29.2667], 'Osmaniye': [37.0746, 36.2478], 'Karabük': [41.2061, 32.6204], 'Tunceli': [39.1079, 39.5401], 'Gümüşhane': [40.4602, 39.4814] };
const norm = (s) => s.toLocaleLowerCase('tr').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
const iller = TR81.map((ad) => {
  const e = sehirVeri.CITIES.find((c) => c[1] === 'TR' && (norm(c[0]) === norm(ad) || norm(c[0]).startsWith(norm(ad) + ' (')));
  const k = e ? [e[2], e[3]] : YEDEK[ad];
  if (!k) throw new Error('Koordinat bulunamadı: ' + ad);
  return { ad, slug: slug(ad), lat: k[0], lng: k[1] };
});
const yontem = () => CalculationMethod.Turkey();
const hhmm = (d) => {
  const t = new Date(d.getTime() + 3 * 3600 * 1000 + 30 * 1000); // UTC+3, saniyeyi yuvarla
  return `${p2(t.getUTCHours())}:${p2(t.getUTCMinutes())}`;
};
function gunVakit(il, y, m, d) {
  const t = new PrayerTimes(new Coordinates(il.lat, il.lng), new Date(Date.UTC(y, m - 1, d, 9, 0, 0)), yontem());
  return [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map(hhmm);
}
// 13 aylık pencere: bu aydan başlar
const AYLAR = [];
for (let i = 0; i < 13; i++) {
  const dt = new Date(Date.UTC(BUGUN.getUTCFullYear(), BUGUN.getUTCMonth() + i, 1));
  AYLAR.push({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1 });
}
const gunSayisi = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
for (const il of iller) {
  il.aylar = {};
  for (const { y, m } of AYLAR) {
    il.aylar[`${y}-${p2(m)}`] = Array.from({ length: gunSayisi(y, m) }, (_, i) => gunVakit(il, y, m, i + 1));
  }
  il.kible = Qibla(new Coordinates(il.lat, il.lng));
}
const enYakin = (il, n = 8) =>
  iller
    .filter((x) => x !== il)
    .map((x) => [x, (x.lat - il.lat) ** 2 + ((x.lng - il.lng) * Math.cos((il.lat * Math.PI) / 180)) ** 2])
    .sort((a, b) => a[1] - b[1])
    .slice(0, n)
    .map((x) => x[0]);

const VAK_AD = ['İmsak', 'Güneş', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
const kibleYazi = (a) => {
  const yon = a < 22.5 || a >= 337.5 ? 'kuzey' : a < 67.5 ? 'kuzeydoğu' : a < 112.5 ? 'doğu' : a < 157.5 ? 'güneydoğu' : a < 202.5 ? 'güney' : a < 247.5 ? 'güneybatı' : a < 292.5 ? 'batı' : 'kuzeybatı';
  return yon;
};
const ayTablo = (rows, y, m, imsakiyeBaslik) =>
  rows
    .map((r, i) => {
      const dt = new Date(Date.UTC(y, m - 1, i + 1));
      return `<tr data-gun="${y}-${p2(m)}-${p2(i + 1)}"><td class="n">${i + 1} ${GUN[dt.getUTCDay()]}</td>${r.map((t) => `<td class="t">${t}</td>`).join('')}</tr>`;
    })
    .join('');

// ---------- ana sayfa ----------
const sss = [
  ['Namaz Yolu ücretsiz mi?', "Evet. Tüm özellikler ücretsizdir. Ücretsiz sürümde reklam gösterilir; dilersen tek seferlik ödemeyle uygulamadaki reklamları kaldırabilirsin."],
  ['Namaz vakitleri Diyanet ile aynı mı?', "Türkiye'de Diyanet İşleri Başkanlığı'nın kullandığı hesaplama yöntemiyle hazırlanır. Resmî takvimle birkaç dakikalık farklar olabilir; vakit girmeden önce dikkat etmek için bunu bilmekte fayda var. Diğer ülkelerde uygulama, bulunduğun ülkenin yaygın yöntemini otomatik seçer."],
  ['İnternet olmadan çalışır mı?', "Uygulamada namaz vakitleri, kıble ve bildirimler internetsiz çalışır. Kur'an sayfaları ve sureler ilk açılışta indirilip telefona kaydedilir."],
  ['Konum izni vermek zorunda mıyım?', 'Hayır. Konum izni vermeden şehir listesinden kendi şehrini seçerek de doğru vakitleri alabilirsin. Bu sitedeki vakit sayfaları hiç konum istemez.'],
  ['Bu sitedeki rehberler hangi mezhebe göre hazırlandı?', 'Abdest ve namaz rehberi Hanefî mezhebine göre, Diyanet İlmihali esas alınarak hazırlanmıştır. Farklı bir mezhebi izliyorsan ayrıntılar değişebilir.'],
];
{
  const ist = iller.find((x) => x.slug === 'istanbul');
  const sec = iller.map((x) => `<option value="${x.slug}"${x === ist ? ' selected' : ''}>${esc(x.ad)}</option>`).join('');
  const body = `
<div class="wrap">
<div class="lead">
<div>
<span class="kicker">Öne çıkan rehber</span>
<h1>Namaz nasıl kılınır? Resimli, adım adım anlatım</h1>
<p class="big">Niyetten selama, abdestten tesbihata. Yeni başlayanlar ve öğrenmek isteyen herkes için sade, kaynaklı ve tamamen ücretsiz bir rehber. Sitede oku, telefonunda yanında taşı.</p>
<a class="btn c" href="/namaz-rehberi.html">Namaz rehberini oku →</a> <a class="btn o" href="${PLAY}">▶ Google Play'den indir</a>
<div class="pic">
<img src="${img(rehber.namazImage('erkek', 1))}" alt="Namaz kılmaya başlarken kıyam" loading="lazy">
<img src="${img(rehber.namazImage('erkek', 3))}" alt="Namazda rükû hali" loading="lazy">
<img src="${img(rehber.namazImage('erkek', 4))}" alt="Namazda secde hali" loading="lazy">
</div>
</div>
<aside class="side" data-vakit="istanbul">
<h3>Bugün · <span data-il-ad>İstanbul</span></h3>
<select class="il" aria-label="Şehir seç">${sec}</select>
<p class="next" data-sayac>Vakitler yükleniyor…</p>
<ul class="vk" data-liste><li><span>Vakitler yükleniyor</span><b>--:--</b></li></ul>
<p class="small">Diyanet yöntemiyle hesaplanır. <a href="/namaz-vakitleri.html">81 ilin vakitleri ve aylık takvimi →</a></p>
<div class="appcard"><img src="/img/logo.png" alt="Namaz Yolu uygulaması" width="64" height="64"><div><b>Namaz Yolu uygulaması</b><small>Bildirimli ezan, kıble ve hatim. Ücretsiz.</small><a class="btn c" href="${PLAY}">▶ İndir</a></div></div>
</aside>
</div>

<section class="s">
<span class="kicker">Rehberler</span>
<h2>Önce temel, sonra ayrıntı</h2>
<p class="sub">Her rehber resimlidir ve kaynakları belirtilmiştir.</p>
<div class="cols">
<div class="art"><h3>Namaz nasıl kılınır?</h3><p>Niyet, kıyam, kıraat, rükû, secde ve selam; her vaktin rekât sayısı ve okunan dualar. Erkekler ve kadınlar için ayrı anlatım.</p><a class="more" href="/namaz-rehberi.html">Rehberi oku →</a></div>
<div class="art"><h3>Abdest nasıl alınır?</h3><p>Abdestin farzları, sünnetleri ve abdesti bozan durumlar, resimli ve adım adım.</p><a class="more" href="/abdest-rehberi.html">Rehberi oku →</a></div>
<div class="art"><h3>Namaz sonrası tesbihat</h3><p>Âyete'l-Kürsî, 33'er tesbih ve tehlil: Diyanet sırasıyla Arapça, okunuş ve anlam.</p><a class="more" href="/tesbihat.html">Tesbihatı oku →</a></div>
</div>
</section>

<section class="s">
<span class="kicker">Vakitler</span>
<h2>81 il için namaz vakitleri ve imsakiye</h2>
<p class="sub">Her ilin bugünkü ezan vakitleri, aylık takvimi ve kıble yönü. Konum izni gerekmez.</p>
<div class="cols four">
<a class="tile" href="/namaz-vakitleri/istanbul.html"><h3>İstanbul</h3><p>Namaz vakitleri</p></a>
<a class="tile" href="/namaz-vakitleri/ankara.html"><h3>Ankara</h3><p>Namaz vakitleri</p></a>
<a class="tile" href="/namaz-vakitleri/izmir.html"><h3>İzmir</h3><p>Namaz vakitleri</p></a>
<a class="tile" href="/namaz-vakitleri.html"><h3>Tüm iller →</h3><p>81 il listesi</p></a>
</div>
</section>
</div>

${buyukBand()}

<div class="wrap">
<section class="s" style="border-top:0;padding-top:0">
<span class="kicker">Dua ve zikir</span>
<h2>Dualar, Esmaül Hüsna ve özel gün mesajları</h2>
<p class="sub">Günün her anı için kaynaklı dualar ve paylaşmaya hazır görseller.</p>
<div class="cols four">
<a class="tile" href="/dualar.html"><h3>Günlük dualar</h3><p>Sabah-akşam, yemek, uyku, yolculuk, şifa ve daha fazlası; Arapça, okunuş ve anlam.</p></a>
<a class="tile" href="/esmaul-husna.html"><h3>Esmaül Hüsna</h3><p>99 ismin okunuşu ve anlamı.</p></a>
<a class="tile" href="/gorseller.html"><h3>Özel gün görselleri</h3><p>Cuma, kandil, Ramazan ve bayram mesajları, ücretsiz.</p></a>
<a class="tile" href="/imsakiye.html"><h3>Ramazan imsakiyesi</h3><p>30 günlük sahur ve iftar vakitleri, il il.</p></a>
</div>
</section>

<section class="s faq" id="sss">
<span class="kicker">Sık sorulanlar</span>
<h2>Aklına takılanlar</h2>
<p class="sub">Başka bir sorun olursa <a href="/iletisim.html">bize yaz</a>.</p>
${sss.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>
</div>`;
  write(
    'index.html',
    layout({
      file: 'index.html',
      title: 'Namaz Yolu · Namaz ve Abdest Rehberi, Ezan Vakitleri, Dualar',
      desc: "Namaz nasıl kılınır, abdest nasıl alınır? Resimli rehberler, 81 il namaz vakitleri, Ramazan imsakiyesi, günlük dualar, Esmaül Hüsna ve Namaz Yolu uygulaması. Ücretsiz.",
      body,
      active: '',
      ld: [
        { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Namaz Yolu', url: SITE + '/', inLanguage: 'tr' },
        { '@context': 'https://schema.org', '@type': 'MobileApplication', name: 'Namaz Yolu', operatingSystem: 'ANDROID', applicationCategory: 'LifestyleApplication', offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' }, url: PLAY },
        { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: sss.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      ],
    }),
  );
}

// ---------- namaz ve abdest rehberi ----------
const REKAT_AD = { sabah: 'Sabah', ogle: 'Öğle', ikindi: 'İkindi', aksam: 'Akşam', yatsi: 'Yatsı' };
const KIND = { sunnet: 'sünnet', farz: 'farz', vitir: 'vitir (vâcip)' };
const DUA_ANKER = (k) => `dua-${k}`;

function stepHtml(s, i, imgFn) {
  const resim = s.image ? `<img src="${img(imgFn(s.image))}" alt="${esc(s.title)}" loading="lazy" width="200">` : '';
  const oku = (s.read || [])
    .map((r) => (typeof r === 'string' ? `<a href="#${DUA_ANKER(r)}">${esc(rehber.DUALAR[r].nameTr)}</a>` : esc(r.label)))
    .join(', ');
  return `<article class="step${resim ? '' : ' noimg'}">${resim}<div><h3><span class="no">${i + 1}</span>${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}${oku ? `<p class="read"><b>Okunanlar:</b> ${oku}</p>` : ''}</div></article>`;
}
function duaKutu(k) {
  const d = rehber.DUALAR[k];
  return `<div class="dua" id="${DUA_ANKER(k)}"><h3>${esc(d.nameTr)}</h3><p class="ar" lang="ar" dir="rtl">${esc(d.ar)}</p><p class="tr"><b>Okunuşu:</b> ${esc(d.tr)}</p><p class="mn"><b>Anlamı:</b> ${esc(d.mTr)}</p></div>`;
}

function namazSayfasi(persona) {
  const kadin = persona === 'kadin';
  const file = kadin ? 'namaz-rehberi-kadin.html' : 'namaz-rehberi.html';
  const steps = rehber.namazSteps(persona, 'tr');
  const rek = rehber.REKATLAR;
  const farzToplam = rek.map((r) => r.parts.filter((p) => p.kind === 'farz').reduce((a, p) => a + p.n, 0));
  const body = `
<div class="narrow page">
<span class="kicker">Rehber</span>
<h1>${kadin ? 'Kadınlar için namaz nasıl kılınır? Resimli anlatım' : 'Namaz nasıl kılınır? Resimli ve adım adım anlatım'}</h1>
<p class="intro">${esc(rehber.namazIntro(persona, 'tr'))}</p>
<div class="persona"><a href="/namaz-rehberi.html"${kadin ? '' : ' class="on"'}>Erkekler için</a><a href="/namaz-rehberi-kadin.html"${kadin ? ' class="on"' : ''}>Kadınlar için</a></div>
<div class="toc"><b>Bu sayfada</b><ol><li><a href="#baslamadan">Namaza başlamadan önce</a></li><li><a href="#rekat">Vakitlere göre rekât sayıları</a></li><li><a href="#adimlar">Namaz adım adım</a></li><li><a href="#dualar">Namazda okunan dualar</a></li><li><a href="#notlar">Önemli notlar</a></li></ol></div>

<h2 id="baslamadan">Namaza başlamadan önce</h2>
<p>Namaza durmadan önce şu hazırlıkların tamam olması gerekir: <a href="/abdest-rehberi.html">abdestli olmak</a>, beden, elbise ve namaz kılınacak yerin temiz olması, örtülmesi gereken yerlerin örtülü olması, kıbleye dönmek, namaz vaktinin girmiş olması ve kılınacak namaza niyet etmek. Vaktin girip girmediğini <a href="/namaz-vakitleri.html">il il namaz vakitleri</a> sayfasından görebilirsin.</p>

<h2 id="rekat">Vakitlere göre rekât sayıları</h2>
<p>Günde beş vakit namaz farzdır. Her vaktin farzı ile birlikte kılınan sünnetler ve yatsıdaki vitir namazı aşağıda Hanefî mezhebine göre gösterilmiştir.</p>
<div class="scroll"><table class="tbl"><thead><tr><th>Vakit</th><th>Kılınış sırası</th><th>Farz rekât</th></tr></thead><tbody>
${rek.map((r, i) => `<tr><td><b>${REKAT_AD[r.key]}</b></td><td>${r.parts.map((p) => `${p.n} rekât ${KIND[p.kind]}`).join(' + ')}</td><td class="n">${farzToplam[i]}</td></tr>`).join('\n')}
</tbody></table></div>
<p class="small">Toplam günde ${farzToplam.reduce((a, b) => a + b, 0)} rekât farz kılınır. Cuma günü öğle vaktinde cuma namazı kılınır.</p>

<h2 id="adimlar">Namaz adım adım${kadin ? ' (kadınlar için)' : ''}</h2>
<p>Aşağıdaki anlatım iki rekâtlık bir sabah namazı farzı örnek alınarak hazırlanmıştır. Diğer namazlarda rekât sayısına göre bu adımlar tekrarlanır.</p>
${steps.map((s, i) => stepHtml(s, i, (n) => rehber.namazImage(persona, n))).join('\n')}

${uygulamaBandi('/img/ekran/t-rehber.webp', 'Namaz rehberi telefonunda: adım adım, resimli')}

<h2 id="dualar">Namazda okunan dualar</h2>
<p>Namazda okunan dualar Arapça metni, okunuşu ve anlamıyla aşağıdadır. Arapça okuyamayanlar için Latin harfli okunuş verilmiştir.</p>
${rehber.DUA_ORDER.map(duaKutu).join('\n')}

<h2 id="notlar">Önemli notlar</h2>
<ul>${rehber.namazExtraNotes('tr').map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
<p>Namazdan sonra <a href="/tesbihat.html">tesbihat</a> okuyabilir, <a href="/dualar.html">günlük dualara</a> bakabilirsin. ${kadin ? '' : 'Kadınlar için anlatımda bazı duruşlar farklıdır: <a href="/namaz-rehberi-kadin.html">kadınlar için namaz rehberi</a>.'}</p>
</div>
${uygulamaBandi()}`;
  write(
    file,
    layout({
      file,
      title: kadin ? 'Kadınlar İçin Namaz Nasıl Kılınır? Resimli Anlatım · Namaz Yolu' : 'Namaz Nasıl Kılınır? Resimli ve Adım Adım Anlatım · Namaz Yolu',
      desc: 'Namaz nasıl kılınır: niyet, kıyam, kıraat, rükû, secde ve selam adım adım, resimli. Vakitlere göre rekât sayıları ve namazda okunan dualar. Hanefî mezhebine göre.',
      body,
      active: '/namaz-rehberi.html',
      og: img(rehber.namazImage(persona, 1)),
      crumbs: [{ name: 'Namaz rehberi', url: SITE + '/namaz-rehberi.html' }, ...(kadin ? [{ name: 'Kadınlar için', url: SITE + '/' + file }] : [])],
      ld: [{ '@context': 'https://schema.org', '@type': 'HowTo', name: 'Namaz nasıl kılınır?', inLanguage: 'tr', step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.text })) }],
    }),
  );
}
function abdestSayfasi(persona) {
  const kadin = persona === 'kadin';
  const file = kadin ? 'abdest-rehberi-kadin.html' : 'abdest-rehberi.html';
  const steps = rehber.abdestSteps(persona, 'tr');
  const body = `
<div class="narrow page">
<span class="kicker">Rehber</span>
<h1>${kadin ? 'Kadınlar için abdest nasıl alınır? Resimli anlatım' : 'Abdest nasıl alınır? Resimli ve adım adım anlatım'}</h1>
<p class="intro">${esc(rehber.abdestIntro(persona, 'tr'))}</p>
<div class="persona"><a href="/abdest-rehberi.html"${kadin ? '' : ' class="on"'}>Erkekler için</a><a href="/abdest-rehberi-kadin.html"${kadin ? ' class="on"' : ''}>Kadınlar için</a></div>
<h2 id="adimlar">Abdest adım adım</h2>
${steps.map((s, i) => stepHtml(s, i, (n) => rehber.abdestImage(persona, n))).join('\n')}
${uygulamaBandi('/img/ekran/t-rehber.webp', 'Abdest rehberi telefonunda: resimli anlatım')}
<h2 id="bozanlar">Abdesti bozan durumlar</h2>
<ul>${rehber.abdestBreakers('tr').map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
<p>Abdest aldıktan sonra <a href="/namaz-rehberi.html">namaz nasıl kılınır</a> sayfasından namazın adımlarına geçebilirsin.</p>
<p class="small">Bu rehber Hanefî mezhebine göre, Diyanet İlmihali esas alınarak hazırlanmıştır.</p>
</div>
${uygulamaBandi()}`;
  write(
    file,
    layout({
      file,
      title: kadin ? 'Kadınlar İçin Abdest Nasıl Alınır? Resimli Anlatım · Namaz Yolu' : 'Abdest Nasıl Alınır? Resimli ve Adım Adım Anlatım · Namaz Yolu',
      desc: 'Abdest nasıl alınır: niyet, elleri yıkama, mazmaza, istinşak, yüz, kollar, başı ve kulakları mesh, ayakları yıkama. Resimli anlatım ve abdesti bozan durumlar.',
      body,
      active: '/abdest-rehberi.html',
      og: img(rehber.abdestImage(persona, 1)),
      crumbs: [{ name: 'Abdest rehberi', url: SITE + '/abdest-rehberi.html' }, ...(kadin ? [{ name: 'Kadınlar için', url: SITE + '/' + file }] : [])],
      ld: [{ '@context': 'https://schema.org', '@type': 'HowTo', name: 'Abdest nasıl alınır?', inLanguage: 'tr', step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.text })) }],
    }),
  );
}
namazSayfasi('erkek');
namazSayfasi('kadin');
abdestSayfasi('erkek');
abdestSayfasi('kadin');

// ---------- vakit sayfaları ----------
{
  const hubBody = `
<div class="narrow page">
<span class="kicker">Vakitler</span>
<h1>81 il için namaz vakitleri</h1>
<p class="intro">İlini seç, bugünkü ezan vakitlerini, sıradaki vakte kalan süreyi, aylık takvimi ve kıble yönünü gör. Vakitler Diyanet İşleri Başkanlığı'nın hesaplama yöntemiyle hazırlanır ve konum izni gerektirmez.</p>
<h2 id="iller">İller</h2>
<ul class="citygrid">${[...iller].sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map((x) => `<li><a href="/namaz-vakitleri/${x.slug}.html">${esc(x.ad)}</a></li>`).join('')}</ul>
<h2>Namaz vakitleri nasıl belirlenir?</h2>
<p>Beş vaktin her biri güneşin gökyüzündeki konumuna bağlıdır. İmsak, tan yerinin ağarmaya başladığı andır ve sabah namazı vaktini başlatır. Güneş doğunca sabah vakti çıkar. Öğle, güneşin tepe noktasını geçtiği an girer. İkindi, cismin gölgesinin belirli bir uzunluğa ulaşmasıyla başlar. Akşam, güneşin battığı anda, yatsı ise gece karanlığının tamamen çöktüğü zamanda girer.</p>
<p>Bu hesaplar bulunulan yerin enlem ve boylamına ve yılın gününe göre değişir. Bu yüzden aynı gün İstanbul'da ve Kars'ta vakitler farklıdır; yaz aylarında kuzeydeki şehirlerde gün daha uzundur. Siteyi kullanırken vaktin girip girmediğinden emin olamadığın durumlarda, resmî takvim ve bulunduğun yerin müftülüğünün duyurularını esas almak en doğrusudur.</p>
<p>Namaz Yolu, Türkiye'de Diyanet yöntemini, yurt dışında bulunduğun ülkenin yaygın yöntemini uygulamada otomatik seçer. Vakit girince bildirim alması için <a href="${PLAY}">uygulamayı indirebilirsin</a>.</p>
<p>Sıradaki adım: <a href="/namaz-rehberi.html">namaz nasıl kılınır</a>, <a href="/abdest-rehberi.html">abdest nasıl alınır</a>.</p>
</div>
${uygulamaBandi()}`;
  write(
    'namaz-vakitleri.html',
    layout({ file: 'namaz-vakitleri.html', title: '81 İl Namaz Vakitleri · Ezan Vakti · Namaz Yolu', desc: "İstanbul, Ankara, İzmir ve 81 ilin bugünkü namaz vakitleri, aylık ezan vakti takvimi ve kıble yönü. Diyanet yöntemiyle hesaplanır, konum izni gerekmez.", body: hubBody, active: '/namaz-vakitleri.html', crumbs: [{ name: 'Namaz vakitleri', url: SITE + '/namaz-vakitleri.html' }] }),
  );

  for (const il of iller) {
    const ilk = AYLAR[0];
    const ilkKey = `${ilk.y}-${p2(ilk.m)}`;
    // yıl istatistikleri (pencere boyunca)
    let enErkekGunes = null, enGecGunes = null, enGecAksam = null;
    for (const [key, rows] of Object.entries(il.aylar)) {
      rows.forEach((r, i) => {
        const g = `${i + 1} ${AY[+key.slice(5) - 1]} ${key.slice(0, 4)}`;
        if (!enErkekGunes || r[1] < enErkekGunes[0]) enErkekGunes = [r[1], g];
        if (!enGecGunes || r[1] > enGecGunes[0]) enGecGunes = [r[1], g];
        if (!enGecAksam || r[4] > enGecAksam[0]) enGecAksam = [r[4], g];
      });
    }
    const komsu = enYakin(il);
    const ayOpt = AYLAR.map(({ y, m }) => `<option value="${y}-${p2(m)}">${AY[m - 1]} ${y}</option>`).join('');
    const kib = il.kible;
    const body = `
<div class="narrow page" data-vakit="${il.slug}">
<span class="kicker">${esc(il.ad)}</span>
<h1>${esc(il.ad)} namaz vakitleri</h1>
<p class="intro">${esc(il.ad)} için bugünkü ezan vakitleri, sıradaki vakte kalan süre ve aylık namaz vakti takvimi. Vakitler Diyanet İşleri Başkanlığı'nın yöntemiyle hesaplanır.</p>
<div class="countdown"><span data-sayac>Vakitler yükleniyor…</span><span class="small" style="color:#cfe0de">${esc(il.ad)} yerel saati</span></div>
<div class="today-box" data-kutu>${VAK_AD.map((n) => `<div><small>${n}</small><b>--:--</b></div>`).join('')}</div>

<h2 id="takvim">${esc(il.ad)} aylık namaz vakitleri</h2>
<div class="monthsel"><label for="ay-sec"><b>Ay:</b></label><select id="ay-sec" data-slug="${il.slug}">${ayOpt}</select></div>
<div class="scroll"><table class="tbl"><thead><tr><th>Gün</th>${VAK_AD.map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody id="ay-tablo">${ayTablo(il.aylar[ilkKey], ilk.y, ilk.m)}</tbody></table></div>
<p class="small">Tabloda ${AY[ilk.m - 1]} ${ilk.y} ayı gösterilmektedir; üstteki listeden diğer aylara geçebilirsin. Saatler Türkiye saatiyle (UTC+3) verilmiştir.</p>

${uygulamaBandi('/img/ekran/t-vakitler.webp', `${il.ad} ezan vakitleri telefonunda: bildirimli`)}

<h2 id="bilgi">${esc(il.ad)} için vakit ve kıble bilgisi</h2>
<ul>
<li><b>Kıble yönü:</b> ${esc(il.ad)}'den kıble, kuzeyden saat yönünde yaklaşık ${Math.round(kib)}° ile ${kibleYazi(kib)} yönündedir.</li>
<li><b>Güneşin en erken doğduğu gün:</b> ${enErkekGunes[1]}, saat ${enErkekGunes[0]}. <b>En geç doğduğu gün:</b> ${enGecGunes[1]}, saat ${enGecGunes[0]}.</li>
<li><b>Akşam ezanının en geç okunduğu gün:</b> ${enGecAksam[1]}, saat ${enGecAksam[0]}.</li>
<li><b>Konum:</b> Hesap, ${esc(il.ad)} il merkezinin koordinatlarına (${il.lat.toFixed(2)}° K, ${il.lng.toFixed(2)}° D) göre yapılır. İlçelerde vakitler birkaç dakika farklı olabilir.</li>
</ul>
<p>Namaza hazırlanırken <a href="/abdest-rehberi.html">abdest nasıl alınır</a> ve <a href="/namaz-rehberi.html">namaz nasıl kılınır</a> rehberlerine bakabilir, Ramazan'da <a href="/imsakiye/${il.slug}.html">${esc(il.ad)} imsakiyesini</a> görebilirsin.</p>

<h2>Yakın iller</h2>
<ul class="citygrid">${komsu.map((x) => `<li><a href="/namaz-vakitleri/${x.slug}.html">${esc(x.ad)}</a></li>`).join('')}</ul>
<p class="small">Resmî takvimden birkaç dakika sapma olabilir. Vaktin girişinden emin olamıyorsan bulunduğun yerdeki müftülüğün duyurularını esas al.</p>
</div>`;
    write(
      `namaz-vakitleri/${il.slug}.html`,
      layout({
        file: `namaz-vakitleri/${il.slug}.html`,
        title: `${il.ad} Namaz Vakitleri · ${il.ad} Ezan Vakti · Namaz Yolu`,
        desc: `${il.ad} bugünkü namaz vakitleri, ezan vakti, sıradaki vakte kalan süre, aylık namaz vakti takvimi ve kıble yönü. Diyanet yöntemiyle hesaplanır.`,
        body,
        active: '/namaz-vakitleri.html',
        crumbs: [{ name: 'Namaz vakitleri', url: SITE + '/namaz-vakitleri.html' }, { name: il.ad, url: SITE + `/namaz-vakitleri/${il.slug}.html` }],
      }),
    );
    write(`v/${il.slug}.json`, JSON.stringify({ il: il.ad, months: il.aylar }));
  }
}

// ---------- imsakiye ----------
function ramazanBaslangic(hicriYil) {
  const jd = hicri.starts[(hicriYil - 1440) * 12 + 8]; // 9. ay: Ramazan
  const ord = jd - 1721425; // Julian Day -> proleptik Gregoryen ordinal (1 Ocak 0001 = 1)
  return new Date(Date.UTC(1970, 0, 1) + (ord - 719163) * 86400000);
}
{
  // bugünden sonraki ilk Ramazan
  let hy = 1447;
  while (ramazanBaslangic(hy).getTime() + 30 * 86400000 < BUGUN.getTime()) hy++;
  const bas = ramazanBaslangic(hy);
  const yil = bas.getUTCFullYear();
  const gunler = Array.from({ length: 30 }, (_, i) => new Date(bas.getTime() + i * 86400000));
  const bayram = new Date(bas.getTime() + 30 * 86400000);
  const hubBody = `
<div class="narrow page">
<span class="kicker">Ramazan ${yil}</span>
<h1>Ramazan ${yil} imsakiyesi: 81 il sahur ve iftar vakitleri</h1>
<p class="intro">Ramazan ${hy} (${yil}), takvim hesabına göre ${tarihYaz(bas)} ${GUN_UZUN[bas.getUTCDay()]} günü başlıyor. İlini seç, 30 günlük sahur ve iftar saatlerini gör.</p>
<p class="note">Ramazan'ın başlangıcı hilalin görülmesine göre Diyanet İşleri Başkanlığı tarafından ilan edilir; ilan edilen tarih bu hesaptan bir gün farklı olabilir. Kesin tarih açıklandığında imsakiyeler buna göre güncellenir.</p>
<h2>İller</h2>
<ul class="citygrid">${[...iller].sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map((x) => `<li><a href="/imsakiye/${x.slug}.html">${esc(x.ad)}</a></li>`).join('')}</ul>
<h2>İmsakiye nedir?</h2>
<p>İmsakiye, Ramazan ayı boyunca her gün için sahur (imsak) ve iftar (akşam ezanı) saatlerini gösteren takvimdir. Oruç, imsak vaktinden akşam ezanına kadar tutulur. Sahur, imsaktan önce yenen yemektir ve sünnettir; imsak girince yeme içme sona erer.</p>
<p>Namaz Yolu uygulamasında sahur hatırlatması, iftara geri sayım ve oruç takvimi de vardır: <a href="${PLAY}">uygulamayı indir</a>.</p>
<p>İlgili sayfalar: <a href="/namaz-vakitleri.html">il il namaz vakitleri</a>, <a href="/dualar/ramazan.html">Ramazan duaları</a>.</p>
</div>
${uygulamaBandi('/img/ekran/t-imsakiye.webp', 'Ramazan imsakiyesi ve sahur hatırlatması telefonunda')}`;
  write(
    'imsakiye.html',
    layout({ file: 'imsakiye.html', title: `Ramazan ${yil} İmsakiyesi · 81 İl Sahur ve İftar Vakitleri · Namaz Yolu`, desc: `Ramazan ${yil} imsakiyesi: ${tarihYaz(bas)} tarihinde başlayan Ramazan için 81 ilin 30 günlük sahur, iftar ve namaz vakitleri.`, body: hubBody, active: '/imsakiye.html', crumbs: [{ name: 'İmsakiye', url: SITE + '/imsakiye.html' }] }),
  );
  for (const il of iller) {
    const satir = gunler.map((d, i) => {
      const t = gunVakit(il, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      return { i: i + 1, d, t };
    });
    const ilk = satir[0], son = satir[29];
    const body = `
<div class="narrow page">
<span class="kicker">${esc(il.ad)} · Ramazan ${yil}</span>
<h1>${esc(il.ad)} Ramazan ${yil} imsakiyesi</h1>
<p class="intro">${esc(il.ad)} için Ramazan ${hy} (${yil}) boyunca günlük sahur (imsak) ve iftar (akşam) vakitleri. İlk oruç ${tarihYaz(ilk.d)}, sahur ${ilk.t[0]}, iftar ${ilk.t[4]}.</p>
<div class="scroll"><table class="tbl"><thead><tr><th>Gün</th><th>Tarih</th><th>İmsak (sahur)</th><th>Güneş</th><th>Öğle</th><th>İkindi</th><th>Akşam (iftar)</th><th>Yatsı</th></tr></thead><tbody>
${satir.map((s) => `<tr><td class="n">${s.i}</td><td>${s.d.getUTCDate()} ${AY[s.d.getUTCMonth()]} ${GUN[s.d.getUTCDay()]}</td>${s.t.map((t, k) => `<td class="t"${k === 0 || k === 4 ? ' style="font-weight:700"' : ''}>${t}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p class="small">Ramazan başlangıcı takvim hesabına göredir; Diyanet'in ilan ettiği tarih bir gün farklı olabilir. Vakitler Diyanet yöntemiyle hesaplanmıştır, saatler Türkiye saatiyledir (UTC+3). Ramazan'ın sonunda bayram ${tarihYaz(bayram)} civarındadır.</p>
<p>Orucun ilk günü ${esc(il.ad)}'de sahur ${ilk.t[0]}'da biter, iftar ${ilk.t[4]}'te açılır. Ramazan'ın son günü sahur ${son.t[0]}, iftar ${son.t[4]}'tür; bu aralıkta gün uzunluğu değişir.</p>
<p>${esc(il.ad)} için diğer sayfalar: <a href="/namaz-vakitleri/${il.slug}.html">${esc(il.ad)} namaz vakitleri</a>, <a href="/dualar/ramazan.html">Ramazan duaları</a>, <a href="/imsakiye.html">tüm iller</a>.</p>
</div>
${uygulamaBandi('/img/ekran/t-imsakiye.webp', 'Sahur hatırlatması ve iftar geri sayımı telefonunda')}`;
    write(
      `imsakiye/${il.slug}.html`,
      layout({ file: `imsakiye/${il.slug}.html`, title: `${il.ad} Ramazan ${yil} İmsakiyesi · Sahur ve İftar Vakitleri · Namaz Yolu`, desc: `${il.ad} Ramazan ${yil} imsakiyesi: 30 günlük sahur, iftar ve namaz vakitleri. İlk oruç ${tarihYaz(ilk.d)}.`, body, active: '/imsakiye.html', crumbs: [{ name: 'İmsakiye', url: SITE + '/imsakiye.html' }, { name: il.ad, url: SITE + `/imsakiye/${il.slug}.html` }] }),
    );
  }
}

// ---------- dualar ----------
const dslug = (c) => c.replace(/([A-Z])/g, '-$1').toLowerCase();
const KAT = {
  sabahAksam: ['Sabah ve akşam duaları', 'Güne başlarken ve günü bitirirken okunan, korunma ve şükür içeren dualar.'],
  gunluk: ['Günlük hayat duaları', 'Evden çıkarken, eve girerken ve günün çeşitli anlarında okunan dualar.'],
  yemek: ['Yemek duaları', 'Yemeğe başlarken ve yemekten sonra okunan dualar.'],
  uyku: ['Uyku duaları', 'Yatarken ve uyanınca okunan dualar.'],
  yolculuk: ['Yolculuk duası', 'Bir vasıtaya binerken ve yola çıkarken okunan dua.'],
  sifa: ['Şifa duası', 'Hasta ziyaretinde ve hastalıkta okunan dua.'],
  aile: ['Aile ve çocuk duaları', 'Eş, çocuk ve aile için Kur\'an ve sünnetten dualar.'],
  kuran: ["Kur'an'dan dualar", "Kur'an-ı Kerim'de geçen, peygamberlerin ve müminlerin dualarından seçmeler."],
  istigfar: ['İstiğfar duaları', 'Bağışlanma dilemek için okunan dualar.'],
  ramazan: ['Ramazan duaları', 'Oruç açarken ve Ramazan gecelerinde okunan dualar.'],
};
{
  const sayim = {};
  duaVeri.LIFE_DUAS.forEach((d) => (sayim[d.cat] = (sayim[d.cat] || 0) + 1));
  const kutu = (d) => `<div class="dua" id="${d.id}"><h3>${esc(d.titleTr)}</h3><p class="ar" lang="ar" dir="rtl">${esc(d.ar)}</p><p class="tr"><b>Okunuşu:</b> ${esc(d.tr)}</p><p class="mn"><b>Anlamı:</b> ${esc(d.mTr)}</p><p class="meta">Kaynak: ${esc(d.src)}${d.times ? ` · <span class="badge">${d.times} kez okunur</span>` : ''}</p></div>`;
  const hub = `
<div class="narrow page">
<span class="kicker">Dualar</span>
<h1>Günlük dualar: Arapça, okunuş ve anlamıyla</h1>
<p class="intro">Kur'an-ı Kerim ve sahih hadis kitaplarından derlenen ${duaVeri.LIFE_DUAS.length} dua; her birinin Arapçası, Latin harfli okunuşu, Türkçe anlamı ve kaynağı verilmiştir.</p>
<h2>Konular</h2>
<div class="cols">${duaVeri.DUA_CATS.map((c) => `<a class="tile" href="/dualar/${dslug(c)}.html"><h3>${esc(KAT[c][0])}</h3><p>${esc(KAT[c][1])} (${sayim[c]} dua)</p></a>`).join('')}</div>
<h2>Namazda okunan dualar</h2>
<p>Sübhâneke, Ettehiyyâtü, Salli-Bârik, Rabbenâ ve Kunut duaları <a href="/namaz-rehberi.html#dualar">namaz rehberinde</a>, namaz sonrası okunanlar ise <a href="/tesbihat.html">tesbihat sayfasında</a> yer alır.</p>
<h2>Dua nasıl edilir?</h2>
<p>Dua, kulun Rabbine yönelişidir ve belirli bir kalıba bağlı değildir; kendi dilinle, içinden geldiği gibi de dua edebilirsin. Bu sayfalardaki duaların çoğu Peygamber Efendimiz'in öğrettiği dualardır. Arapçasını okuyamayanlar okunuşundan okuyabilir ya da anlamını içinden tekrar edebilir.</p>
</div>
${uygulamaBandi('/img/ekran/t-dualar.webp', 'Dualar telefonunda: kaynaklı ve sesli')}`;
  write('dualar.html', layout({ file: 'dualar.html', title: 'Günlük Dualar: Arapça, Okunuş ve Anlamı · Namaz Yolu', desc: 'Sabah-akşam, yemek, uyku, yolculuk, şifa ve Ramazan duaları: Arapça metni, Latin harfli okunuşu, Türkçe anlamı ve kaynağıyla.', body: hub, active: '/dualar.html', crumbs: [{ name: 'Dualar', url: SITE + '/dualar.html' }] }));
  for (const c of duaVeri.DUA_CATS) {
    const list = duaVeri.LIFE_DUAS.filter((d) => d.cat === c);
    const body = `
<div class="narrow page">
<span class="kicker">Dualar</span>
<h1>${esc(KAT[c][0])}</h1>
<p class="intro">${esc(KAT[c][1])}</p>
${list.map(kutu).join('\n')}
${uygulamaBandi('/img/ekran/t-dualar.webp', 'Dualar telefonunda: kaynaklı ve sesli')}
<p>Diğer dualar: ${duaVeri.DUA_CATS.filter((x) => x !== c).map((x) => `<a href="/dualar/${dslug(x)}.html">${esc(KAT[x][0])}</a>`).join(' · ')}</p>
</div>`;
    write(`dualar/${dslug(c)}.html`, layout({ file: `dualar/${dslug(c)}.html`, title: `${KAT[c][0]}: Arapça, Okunuş ve Anlamı · Namaz Yolu`, desc: `${KAT[c][1]} Arapça metni, okunuşu, Türkçe anlamı ve kaynağıyla.`, body, active: '/dualar.html', crumbs: [{ name: 'Dualar', url: SITE + '/dualar.html' }, { name: KAT[c][0], url: SITE + `/dualar/${dslug(c)}.html` }] }));
  }
}

// ---------- Esmaül Hüsna ----------
{
  const body = `
<div class="narrow page">
<span class="kicker">Esmaül Hüsna</span>
<h1>Esmaül Hüsna: Allah'ın 99 ismi, okunuşu ve anlamı</h1>
<p class="intro">Esmaül Hüsna, "en güzel isimler" demektir. Tirmizî'de geçen rivayete dayanan 99 ismin Arapçası, okunuşu ve Türkçe anlamı aşağıdadır.</p>
<p>Kur'an-ı Kerim'de Allah Teâlâ şöyle buyurur: "En güzel isimler Allah'ındır; O'na o isimlerle dua edin." (A'râf, 180). Peygamber Efendimiz de doksan dokuz ismi sayıp ezberleyenin cennete gireceğini müjdelemiştir (Buhârî, Müslim).</p>
<div class="scroll"><table class="tbl"><thead><tr><th>#</th><th>Arapça</th><th>Okunuşu</th><th>Anlamı</th></tr></thead><tbody>
${esmaVeri.ESMA.map((e, i) => `<tr id="esma-${i + 1}"><td class="n">${i + 1}</td><td lang="ar" dir="rtl" style="font:400 24px 'Noto Naskh Arabic',serif;color:var(--teal2)">${esc(e[0])}</td><td><b>${esc(e[1])}</b></td><td>${esc(e[2])}</td></tr>`).join('\n')}
</tbody></table></div>
<h2>Esmaül Hüsna nasıl okunur?</h2>
<p>İsimleri ezberlemek, anlamlarını düşünmek ve dua ederken bu isimlerle Allah'a yönelmek tavsiye edilir. Dua ederken duanın konusuna uygun isimle yönelmek güzel bir edeptir; örneğin rızık dilerken "Yâ Rezzâk", bağışlanma dilerken "Yâ Gaffâr" demek gibi.</p>
<p>Zikirmatik ve Esmaül Hüsna ekranı Namaz Yolu uygulamasında da vardır. Diğer sayfalar: <a href="/dualar.html">günlük dualar</a>, <a href="/tesbihat.html">namaz sonrası tesbihat</a>.</p>
</div>
${uygulamaBandi('/img/ekran/t-esma.webp', 'Esmaül Hüsna telefonunda: 99 isim ve anlamları')}`;
  write('esmaul-husna.html', layout({ file: 'esmaul-husna.html', title: "Esmaül Hüsna: Allah'ın 99 İsmi, Okunuşu ve Anlamı · Namaz Yolu", desc: "Esmaül Hüsna 99 ismin Arapça yazılışı, okunuşu ve Türkçe anlamı. Tirmizî rivayetindeki sıraya göre.", body, active: '/esmaul-husna.html', crumbs: [{ name: 'Esmaül Hüsna', url: SITE + '/esmaul-husna.html' }] }));
}

// ---------- tesbihat ----------
{
  const AD = { selam: 'Selam duası', salavat: 'Salavat', kursi: "Âyete'l-Kürsî", subhanallah: 'Sübhânallâh', elhamdulillah: 'Elhamdülillâh', allahuekber: 'Allâhü Ekber', tehlil: 'Tehlil' };
  const body = `
<div class="narrow page">
<span class="kicker">Tesbihat</span>
<h1>Namaz sonrası tesbihat: Arapça, okunuş ve anlamı</h1>
<p class="intro">Farz namazlardan sonra okunan tesbihat, Diyanet'in belirlediği sırayla aşağıdadır. Her adımın Arapçası, okunuşu ve anlamı verilmiştir.</p>
${tesbihatVeri.TESBIHAT.map((s, i) => `<div class="dua"><h3>${i + 1}. ${esc(AD[s.key] || s.key)}${s.count ? ` <span class="badge">${s.count} kez</span>` : ''}</h3>${s.ar ? `<p class="ar" lang="ar" dir="rtl">${esc(s.ar)}</p>` : ''}<p class="tr"><b>Okunuşu:</b> ${esc(s.tr)}</p><p class="mn"><b>Anlamı:</b> ${esc(s.mTr)}</p></div>`).join('\n')}
<h2>Tesbihat nasıl yapılır?</h2>
<p>Farz namazın selamından sonra sırayla okunur: önce selam duası, sonra salavat ve Âyete'l-Kürsî, ardından 33'er kez Sübhânallâh, Elhamdülillâh ve Allâhü Ekber, en sonda tehlil. Sayıyı takip etmek için tesbih ya da uygulamadaki sayaç kullanılabilir.</p>
<p>Sıradaki sayfalar: <a href="/dualar.html">günlük dualar</a>, <a href="/esmaul-husna.html">Esmaül Hüsna</a>, <a href="/namaz-rehberi.html">namaz rehberi</a>.</p>
</div>
${uygulamaBandi('/img/ekran/t-dualar.webp', 'Tesbihat sayacı telefonunda: dokun, say')}`;
  write('tesbihat.html', layout({ file: 'tesbihat.html', title: 'Namaz Sonrası Tesbihat: Arapça, Okunuş ve Anlamı · Namaz Yolu', desc: "Farz namazlardan sonra okunan tesbihat: selam duası, salavat, Âyete'l-Kürsî, 33'er tesbih ve tehlil. Arapça, okunuş ve anlamıyla.", body, active: '/tesbihat.html', crumbs: [{ name: 'Tesbihat', url: SITE + '/tesbihat.html' }] }));
}

// ---------- görseller ----------
{
  const tanim = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/mesajlar/tanim.json'), 'utf8'));
  const liste = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/mesajlar/liste.json'), 'utf8'));
  const ucretsiz = liste.items.filter((i) => i.free).map((i) => ({ ...i, ...tanim.find((t) => t.id === i.id) }));
  const catAd = { cuma: 'Cuma mesajı', kandil: 'Kandil mesajı', ramazan: 'Ramazan mesajı', bayram: 'Bayram mesajı', ozel: 'Özel gün mesajı' };
  fs.mkdirSync(path.join(OUT, 'img/gorsel'), { recursive: true });
  const body = `
<div class="narrow page" style="max-width:1000px">
<span class="kicker">Görseller</span>
<h1>Özel gün görselleri: Cuma, kandil, Ramazan ve bayram mesajları</h1>
<p class="intro">Sevdiklerine göndermek için hazır, ücretsiz mesaj görselleri. Görsele dokunarak açabilir, kaydedip WhatsApp veya Instagram'da paylaşabilirsin.</p>
<div class="gal">${ucretsiz.map((i) => `<figure><a href="/img/gorsel/${i.id}.jpg"><img src="/img/gorsel/${i.id}.jpg" alt="${esc(i.title)}: ${esc(i.sub)}" loading="lazy" width="360" height="480"></a><figcaption><b>${esc(i.title)}</b><br>${esc(catAd[i.cat] || 'Mesaj')} · <a href="/img/gorsel/${i.id}.jpg" download>İndir</a></figcaption></figure>`).join('\n')}</div>
<h2>Daha fazlası uygulamada</h2>
<p>Namaz Yolu uygulamasında Cuma, kandil, Ramazan ve bayramlar için çok daha fazla resimli mesaj ve günün ayeti tek dokunuşla paylaşılabilir. Görseller kişisel paylaşım için ücretsizdir.</p>
</div>
${buyukBand()}`;
  write('gorseller.html', layout({ file: 'gorseller.html', title: 'Cuma, Kandil, Ramazan ve Bayram Mesajları: Ücretsiz Görseller · Namaz Yolu', desc: 'Hayırlı Cumalar, Kandiliniz Mübarek Olsun, Ramazan ve bayram mesajı görselleri. Ücretsiz indir, WhatsApp ve Instagram\'da paylaş.', body, active: '/gorseller.html', og: `/img/gorsel/${ucretsiz[0].id}.jpg`, crumbs: [{ name: 'Görseller', url: SITE + '/gorseller.html' }] }));
  // görselleri 720x960'a küçült (Pillow gerekir)
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
for i in sys.argv[3:]:
    im = Image.open(sys.argv[1] + '/' + i + '.jpg').convert('RGB')
    im.thumbnail((720, 960))
    im.save(sys.argv[2] + '/' + i + '.jpg', quality=82, optimize=True, progressive=True)
`, path.join(ROOT, 'server/mesajlar/img'), path.join(OUT, 'img/gorsel'), ...ucretsiz.map((i) => i.id)]);
}

// ---------- hakkımızda / iletişim ----------
write(
  'hakkimizda.html',
  layout({
    file: 'hakkimizda.html',
    title: 'Hakkımızda · Namaz Yolu',
    desc: 'Namaz Yolu kimdir, içerikler nasıl hazırlanır, vakitler nasıl hesaplanır? Kaynaklarımız ve editoryal ilkelerimiz.',
    crumbs: [{ name: 'Hakkımızda', url: SITE + '/hakkimizda.html' }],
    body: `
<div class="narrow page">
<span class="kicker">Hakkımızda</span>
<h1>Namaz Yolu hakkında</h1>
<p class="intro">Namaz Yolu, günlük ibadeti kolaylaştırmak için hazırlanmış ücretsiz bir Android uygulaması ve bu uygulamanın rehber sitesidir. Uygulama Google Play'de "Göçler Store" tarafından yayımlanır.</p>
<h2>Neden bu site?</h2>
<p>Uygulamada bulunan rehberler, dualar ve vakit bilgileri herkesin okuyabilmesi için bu sitede de yayımlanır. Namaz ve abdest rehberi resimlerle anlatılır; vakitler il il verilir; dualar Arapça, okunuş ve anlamıyla sunulur.</p>
<h2>İçerikler nasıl hazırlanır?</h2>
<ul>
<li><b>Namaz ve abdest rehberi:</b> Hanefî mezhebine göre, Diyanet İşleri Başkanlığı'nın İlmihal'i esas alınarak hazırlanmıştır.</li>
<li><b>Dualar ve Esmaül Hüsna:</b> Kur'an-ı Kerim ve sahih hadis kitaplarından derlenmiştir; her dualın kaynağı belirtilir.</li>
<li><b>Namaz vakitleri:</b> Konum ve tarihe göre astronomik olarak hesaplanır. Türkiye'de Diyanet yöntemi kullanılır. Resmî takvimle birkaç dakikalık farklar olabilir.</li>
<li><b>Ramazan imsakiyesi:</b> Ramazan'ın başlangıç tarihi hilal gözlemine göre Diyanet tarafından ilan edilir; ilan edilen tarih hesaptan bir gün farklı olabilir.</li>
</ul>
<h2>Hata görürsen</h2>
<p>İçeriklerde bir yanlış, eksik veya yazım hatası fark edersen <a href="/iletisim.html">bize yaz</a>; kaynağıyla birlikte düzeltiriz. Dinî konularda kesin hüküm için bulunduğun yerdeki müftülüğe veya bir ilim ehline danışman gerekir.</p>
<h2>Reklamlar</h2>
<p>Siteyi ücretsiz sunabilmek için sayfalarda Google AdSense reklamları gösterilir. Ayrıntılar için <a href="/gizlilik.html">gizlilik politikasına</a> bakabilirsin.</p>
</div>`,
  }),
);
write(
  'iletisim.html',
  layout({
    file: 'iletisim.html',
    title: 'İletişim · Namaz Yolu',
    desc: 'Namaz Yolu ile iletişime geçin: öneri, hata bildirimi ve destek için e-posta adresimiz.',
    crumbs: [{ name: 'İletişim', url: SITE + '/iletisim.html' }],
    body: `
<div class="narrow page">
<span class="kicker">İletişim</span>
<h1>Bize ulaş</h1>
<p class="intro">Öneri, hata bildirimi, destek veya gizlilikle ilgili talepler için e-posta ile yazabilirsin.</p>
<p><b>E-posta:</b> <a href="mailto:akingocler@gmail.com">akingocler@gmail.com</a></p>
<p><b>Yayımlayan:</b> Göçler Store (Google Play geliştirici hesabı)</p>
<h2>Sık yazılan konular</h2>
<ul>
<li><b>Bildirimler geç geliyor:</b> Telefonun pil tasarrufu uygulamayı kısıtlıyor olabilir. Uygulamadaki "bildirim güvenilirliği" kartından izinleri açabilirsin.</li>
<li><b>Vakitlerde fark var:</b> Şehrini ve hesaplama yöntemini uygulama ayarlarından kontrol et. Resmî takvimle birkaç dakikalık fark olabilir.</li>
<li><b>İçerikte hata:</b> Sayfanın adresini ve düzeltilmesi gereken yeri yazman yeterli.</li>
</ul>
<p>Uygulamayı <a href="${PLAY}">Google Play'den</a> indirebilirsin.</p>
</div>`,
  }),
);
write(
  '404.html',
  layout({
    file: '404.html',
    title: 'Sayfa bulunamadı · Namaz Yolu',
    desc: 'Aradığın sayfa bulunamadı.',
    noindex: true,
    body: `
<div class="narrow page">
<span class="kicker">404</span>
<h1>Sayfa bulunamadı</h1>
<p class="intro">Aradığın sayfa taşınmış ya da hiç var olmamış olabilir. Aşağıdaki sayfalardan devam edebilirsin.</p>
<ul><li><a href="/">Ana sayfa</a></li><li><a href="/namaz-rehberi.html">Namaz nasıl kılınır?</a></li><li><a href="/namaz-vakitleri.html">Namaz vakitleri</a></li><li><a href="/dualar.html">Dualar</a></li></ul>
</div>`,
  }),
);
pages.pop(); // 404 sayfası site haritasına girmez
// gizlilik sayfası var olan dosyadır; yalnızca site haritasına eklenir
pages.push({ file: 'gizlilik.html', url: SITE + '/gizlilik.html' });

// ---------- kopya dosyalar, site haritası ----------
fs.copyFileSync(path.join(SABLON, 'style.css'), path.join(OUT, 'style.css'));
fs.copyFileSync(path.join(SABLON, 'site.js'), path.join(OUT, 'site.js'));
fs.mkdirSync(path.join(OUT, 'img/rehber'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'assets/rehber'))) fs.copyFileSync(path.join(ROOT, 'assets/rehber', f), path.join(OUT, 'img/rehber', f));

const oncelik = (f) => (f === 'index.html' ? '1.0' : f.includes('/') ? '0.6' : '0.8');
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((p) => `<url><loc>${p.url === SITE + '/index.html' ? SITE + '/' : p.url}</loc><lastmod>${TARIH_ISO}</lastmod><priority>${oncelik(p.file)}</priority></url>`)
    .join('\n')}\n</urlset>\n`,
);
console.log(`Tamam: ${pages.length} sayfa, ${iller.length} il, ${Object.keys(iller[0].aylar).length} ay.`);
