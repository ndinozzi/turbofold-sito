/* Trasforma sorgenti/home.dc.html (il disegno fatto in Design) e sorgenti/lingue/*.txt
   nelle pagine statiche della cartella pubblica/. Uso: node sorgenti/costruisci.mjs */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const QUI = path.dirname(new URL(import.meta.url).pathname), OUT = path.join(QUI, '..', 'pubblica'), SITO = 'https://turbofold.com';
const leggi = (f) => fs.readFileSync(path.join(QUI, f), 'utf8');
const scrivi = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
fs.rmSync(OUT, { recursive: true, force: true });

/* Lingue: ogni blocco «## codice|Nome» ha una riga per ogni chiave, nello stesso ordine.
   Italiano e inglese devono essere completi. Nelle altre lingue le righe in fondo possono mancare: al loro posto va l'inglese. */
const CHIAVI = 'navF navS support download coffee h1 sub req demo prT prB macL tfL panT panB copy move keyT keyB k1 k2 k3 k4 toolT t1 b1 t2 b2 t3 b3 t4 b4 t5 b5 styT styB safT s1 s2 s3 s4 dlT d1 d2 d3 dlN langN supT supB supN lang legal ph pri ter not dir t6 b6 ass cs demo2 k5 shT shB shGo shN s1b hubT hubB hubA lgA'.split(' ');
const DESTRA = ['ar', 'he', 'fa', 'ur'];
const LINGUE = fs.readdirSync(path.join(QUI, 'lingue')).sort().flatMap((f) => leggi('lingue/' + f).split(/^## /m).slice(1)).map((b) => {
  const [testa, ...righe] = b.trimEnd().split('\n'), [code, name] = testa.split('|'), rtl = DESTRA.includes(code);
  if (righe.length > CHIAVI.length || (['it', 'en'].includes(code) && righe.length < CHIAVI.length) || righe.some((r) => !r.trim())) throw new Error(`${code}: ${righe.length} righe invece di ${CHIAVI.length}`);
  const t = {};
  CHIAVI.slice(0, righe.length).forEach((k, i) => { t[k] = rtl ? righe[i].replace(/(\*\.pdf|[CDE]:\\?|(?<![\w.])[*?](?=\s))/g, '\u2066$1\u2069') : righe[i]; });
  return { code, name, rtl, t };
});

const INGLESE = LINGUE.find((l) => l.code === 'en').t;
const mancanti = (l) => Object.fromEntries(CHIAVI.filter((k) => !(k in l.t)).map((k) => [k, INGLESE[k]]));
for (const l of LINGUE) { const n = Object.keys(mancanti(l)).length; if (n) console.log(`${l.code}: ${n} frasi in inglese`); }

/* Modello: lettura del disegno */
const dc = leggi('home.dc.html');
const css = dc.match(/<style>([\s\S]*?)<\/style>/)[1];
const logica = dc.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
const corpo = dc.slice(dc.indexOf('</helmet>') + 9, dc.indexOf('</x-dc>'));
function albero(html) {
  const radice = [], pila = [['', {}, radice]];
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const qui = pila[pila.length - 1];
    if (m[5] !== undefined) { if (m[5].trim() || !m[5].includes('\n')) qui[2].push(m[5]); continue; }
    if (m[1]) { if (qui[0] !== m[2]) throw new Error(`chiusura inattesa </${m[2]}> dentro <${qui[0]}>`); pila.pop(); continue; }
    const attr = {};
    for (const a of m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) if (!a[1].startsWith('hint-')) attr[a[1]] = a[2] ?? '';
    const n = [m[2], attr, []];
    qui[2].push(n);
    if (!m[4] && !['input', 'img', 'br', 'hr'].includes(m[2])) pila.push(n);
  }
  if (pila.length !== 1) throw new Error('elementi non chiusi');
  return radice;
}
const modello = albero(corpo);
const runtime = leggi('runtime.js');
const BASE = 'class DCLogic { constructor(p) { this.props = p || {}; } }\n';
const { Component, disegna, esc } = new Function('window', 'navigator', `${BASE}${logica}\n${runtime}\nreturn { Component, disegna, esc };`)({ TF_LANGS: LINGUE }, { languages: ['en'] });

const app = `(() => {\n${BASE}${logica}\n${runtime}\nconst MODELLO = ${JSON.stringify(modello)};\navvia(Component, MODELLO, document.getElementById('pagina'), document.documentElement.lang);\n})();\n`;
const FONT = [['Manrope', 'manrope', '200 800'], ['JetBrains Mono', 'jetbrains-mono', '100 800']];
let carattere = '';
for (const [nome, id, pesi] of FONT) {
  const base = path.join(QUI, '..', 'node_modules', '@fontsource-variable', id);
  const regole = fs.readFileSync(path.join(base, 'index.css'), 'utf8');
  for (const m of regole.matchAll(/url\(\.\/files\/([^)]+-wght-normal\.woff2)\)[\s\S]*?unicode-range:\s*([^;]+);/g)) {
    fs.mkdirSync(path.join(OUT, 'caratteri'), { recursive: true });
    fs.copyFileSync(path.join(base, 'files', m[1]), path.join(OUT, 'caratteri', m[1]));
    carattere += `@font-face{font-family:'${nome}';font-style:normal;font-display:swap;font-weight:${pesi};src:url(/caratteri/${m[1]}) format('woff2');unicode-range:${m[2]}}\n`;
  }
}
if (carattere.split('@font-face').length < 9) throw new Error('caratteri mancanti: esegui prima npm install');
const v = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
const stile = carattere + css + '\nhtml{scroll-behavior:smooth;-webkit-text-size-adjust:100%}@media (prefers-reduced-motion: reduce){html{scroll-behavior:auto}}\n';
scrivi('app.js', app); scrivi('stile.css', stile);

const pulisci = (s) => s.replace(/[\u2066\u2069]/g, '');
const alterne = LINGUE.map((l) => `<link rel="alternate" hreflang="${l.code}" href="${SITO}/${l.code}/">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${SITO}/">`;
const SCEGLI = `<script>(function(){var L=${JSON.stringify(LINGUE.map((l) => l.code))},A={no:'nb',nn:'nb',tl:'fil','in':'id',iw:'he',bs:'hr',sh:'hr',gl:'es'},c='',i,p,n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'en'];try{c=localStorage.getItem('turbofold.lingua')||''}catch(e){}if(L.indexOf(c)<0){c='';for(i=0;i<n.length&&!c;i++){p=n[i].toLowerCase().split('-');if(p[0]==='zh'||p[0]==='yue')c=/hant|tw|hk|mo/.test(n[i].toLowerCase())?'zh-Hant':'zh-Hans';else{p=A[p[0]]||p[0];if(L.indexOf(p)>=0)c=p}}}location.replace('/'+(c||'en')+'/'+location.hash)})()</script>\n`;
/* Titolo e descrizione per i motori di ricerca; le altre lingue usano i testi della pagina */
const GOOGLE = {
  it: ['TurboFold: file manager gratuito per Mac a due pannelli', 'Il file manager gratuito per Mac in stile Esplora file di Windows: lettere ai dischi, due pannelli, schede, sincronizzazione cartelle, FTP e SFTP.'],
  en: ['TurboFold: free dual-pane file manager for Mac', 'A free file manager for Mac in the style of Windows File Explorer: drive letters, two panes, tabs, folder sync, batch rename, FTP and SFTP.'],
};
function pagina(l, radice) {
  const elenco = LINGUE.map((x) => (x.code === l.code ? x : { code: x.code, name: x.name, rtl: x.rtl, ...(x.code === 'en' ? { t: mancanti(l) } : {}) }));
  const p = new Component({ startLang: l.code });
  p.setState = () => {};
  const html = disegna(modello, p.renderVals(), []);
  const [titolo, descr] = GOOGLE[l.code] || ['TurboFold · ' + pulisci(l.t.h1), pulisci(l.t.sub)], url = `${SITO}/${l.code}/`;
  return `<!doctype html>
<html lang="${l.code}" dir="${l.rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
${radice ? SCEGLI : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descr)}">
<link rel="canonical" href="${url}">
${alterne}
<meta property="og:type" content="website">
<meta property="og:site_name" content="TurboFold">
<meta property="og:title" content="${esc(titolo)}">
<meta property="og:description" content="${esc(descr)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITO}/anteprima.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#011638">
<link rel="icon" href="/icona.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icona.png">
<link rel="preload" href="/caratteri/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/stile.css?v=${v(stile)}">
</head>
<body>
<div id="pagina">${html}</div>
<script>window.TF_LANGS=${JSON.stringify(elenco).replace(/</g, '\\u003c')}</script>
<script src="/app.js?v=${v(app)}"></script>
</body>
</html>
`;
}
for (const l of LINGUE) scrivi(`${l.code}/index.html`, pagina(l, false));
scrivi('index.html', pagina(LINGUE.find((l) => l.code === 'en'), true));

/* Pagina di TurboShot, in italiano e in inglese: sorgenti/turboshot.dc.html */
const indirizzi = [];
const GOOGLE_SHOT = {
  it: ['TurboShot: cattura schermo e video per Mac, gratis con TurboFold', 'Cattura aree, finestre e pagine lunghe sul Mac, aggiungi frecce, passi numerati e coperture, copia il testo dalle immagini e registra video. È dentro TurboFold.'],
  en: ['TurboShot: screen capture and recording for Mac, free with TurboFold', 'Capture areas, windows and long pages on your Mac, add arrows, numbered steps and covers, copy text from images and record video. It\'s inside TurboFold.'],
};
{
  const ds = leggi('turboshot.dc.html'), lg = ds.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
  const cs = carattere + ds.match(/<style>([\s\S]*?)<\/style>/)[1], md = albero(ds.slice(ds.indexOf('</helmet>') + 9, ds.indexOf('</x-dc>')));
  const S = new Function('window', 'navigator', `${BASE}${lg}\n${runtime}\nreturn { Component, disegna };`)({}, { languages: ['en'] });
  const aj = `(() => {\n${BASE}${lg}\n${runtime}\nconst MODELLO = ${JSON.stringify(md)};\navvia(Component, MODELLO, document.getElementById('pagina'), document.documentElement.lang, 'turboshot/');\n})();\n`;
  scrivi('turboshot.js', aj); scrivi('turboshot.css', cs);
  for (const l of ['it', 'en']) {
    const p = new S.Component({ startLang: l }), url = `${SITO}/${l}/turboshot/`, [titolo, descr] = GOOGLE_SHOT[l];
    p.setState = () => {};
    indirizzi.push(url);
    scrivi(`${l}/turboshot/index.html`, `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descr)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="it" href="${SITO}/it/turboshot/">
<link rel="alternate" hreflang="en" href="${SITO}/en/turboshot/">
<link rel="alternate" hreflang="x-default" href="${SITO}/en/turboshot/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TurboFold">
<meta property="og:title" content="${esc(titolo)}">
<meta property="og:description" content="${esc(descr)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITO}/anteprima.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#011638">
<link rel="icon" href="/icona.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icona.png">
<link rel="stylesheet" href="/turboshot.css?v=${v(cs)}">
</head>
<body>
<div id="pagina">${S.disegna(md, p.renderVals(), [])}</div>
<script src="/turboshot.js?v=${v(aj)}"></script>
</body>
</html>
`);
  }
}

/* Pagine delle funzioni, in italiano e in inglese: sorgenti/funzioni.dc.html */
{
  const ds = leggi('funzioni.dc.html'), lg = ds.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
  const riga = (x) => x.match(/^const MENU = .*$/m)[0];
  if (riga(ds) !== riga(dc) || riga(ds) !== riga(leggi('turboshot.dc.html'))) throw new Error('il menu delle funzioni non e\' uguale in home, turboshot e funzioni');
  const cs = carattere + ds.match(/<style>([\s\S]*?)<\/style>/)[1], md = albero(ds.slice(ds.indexOf('</helmet>') + 9, ds.indexOf('</x-dc>')));
  const S = new Function('window', 'navigator', `${BASE}${lg}\n${runtime}\nreturn { Component, disegna, PAGINE, MENU };`)({ TF_SITO: true }, { languages: ['en'] });
  const aj = `(() => {\nwindow.TF_SITO = true;\n${BASE}${lg}\n${runtime}\nconst MODELLO = ${JSON.stringify(md)};\navvia(Component, MODELLO, document.getElementById('pagina'), document.documentElement.lang, '', { startPage: document.documentElement.dataset.pagina });\n})();\n`;
  scrivi('pagine-funzioni.js', aj); scrivi('pagine-funzioni.css', cs);
  const via = (id, l) => { const v = S.MENU.flatMap((m) => m.v).find((x) => x[1] === id); return `/${l}/${l === 'it' ? 'funzioni' : 'features'}/${v && id ? v[l === 'it' ? 0 : 1] + '/' : ''}`; };
  for (const id of ['', ...S.PAGINE.map((x) => x.id)]) for (const l of ['it', 'en']) {
    const p = new S.Component({ startLang: l, startPage: id || 'indice' }), q = S.PAGINE.find((x) => x.id === id), url = SITO + via(id, l), k = l === 'it' ? 0 : 1;
    p.setState = () => {};
    const titolo = q ? `${q.n[k]} · TurboFold ${k ? 'for Mac' : 'per Mac'}` : k ? 'Features · TurboFold for Mac' : 'Funzioni · TurboFold per Mac', descr = q ? q.p[k] : k ? 'Everything TurboFold can do on your Mac, and what it doesn\'t: panes, search, ZIP, FTP, batch rename, TurboShot and more.' : 'Tutto quello che TurboFold sa fare sul Mac, e quello che non fa: pannelli, ricerca, ZIP, FTP, rinomina multipla, TurboShot e altro.';
    indirizzi.push(url);
    scrivi(via(id, l).slice(1) + 'index.html', `<!doctype html>
<html lang="${l}" data-pagina="${id || 'indice'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descr)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="it" href="${SITO}${via(id, 'it')}">
<link rel="alternate" hreflang="en" href="${SITO}${via(id, 'en')}">
<link rel="alternate" hreflang="x-default" href="${SITO}${via(id, 'en')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TurboFold">
<meta property="og:title" content="${esc(titolo)}">
<meta property="og:description" content="${esc(descr)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITO}/anteprima.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#011638">
<link rel="icon" href="/icona.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icona.png">
<link rel="stylesheet" href="/pagine-funzioni.css?v=${v(cs)}">
</head>
<body>
<div id="pagina">${S.disegna(md, p.renderVals(), [])}</div>
<script src="/pagine-funzioni.js?v=${v(aj)}"></script>
</body>
</html>
`);
  }
}

/* Documenti: sorgenti/documenti/*.md, in italiano e in inglese. Dati del titolare in titolare.json */
const TIT = JSON.parse(leggi('documenti/titolare.json'));
if (!/^[^@\s]+@[^@\s]+\.\w+$/.test(TIT.email)) {
  if (!process.env.BOZZA) throw new Error('manca l\'email di contatto in sorgenti/documenti/titolare.json');
  TIT.email = '';
}
const DOC = [['privacy', 'privacy', 'privacy', 'pri'], ['condizioni', 'condizioni', 'terms', 'ter'], ['note', 'note-legali', 'legal', 'not'], ['assistenza', 'assistenza', 'support', '']];
const inLinea = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>');
const daMd = (s) => s.trim().split(/\n\s*\n|\n(?=- )|(?<=^#.*)\n/m).map((b) => b.trim()).filter(Boolean).reduce((o, b) => {
  const m = b.match(/^(#{1,2}|-) ([\s\S]*)$/);
  if (m && m[1] === '-') { const u = o[o.length - 1]; if (u && u[0] === 'ul') u[1].push(m[2]); else o.push(['ul', [m[2]]]); } else o.push(m ? ['h' + m[1].length, m[2]] : ['p', b]);
  return o;
}, []).map(([t, x]) => (t === 'ul' ? `<ul>${x.map((y) => `<li>${inLinea(y)}</li>`).join('')}</ul>` : `<${t}>${inLinea(x)}</${t}>`)).join('\n');
const pezzo = (re) => corpo.match(re)[0].replace(/\{\{ logoEdge \}\}/g, 'rgba(255,255,255,.22)');
const MARCHIO = pezzo(/<svg viewBox="-12 -12 364 310"[\s\S]*?<\/svg>/) + pezzo(/<svg class="tf-wd"[\s\S]*?<\/svg>/).replace(/fill="#011638"/g, 'fill="#FFFFFF"');
const stileDoc = `${carattere}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
.doc-body{margin:0;background:#F4F9FD;color:#011638;font:400 18px/1.7 Manrope,system-ui,sans-serif}
.doc-t{background:#011638;color:#fff}.doc-w{max-width:1240px;margin:0 auto;padding:0 clamp(20px,4vw,48px)}
.doc-n{display:flex;flex-wrap:wrap;align-items:center;gap:8px 28px;min-height:76px}.doc-n a,.doc-f a{display:inline-flex;align-items:center;gap:12px;min-height:44px;color:#DCE8F5;font-size:16px;text-decoration:none}
.doc-n a:hover,.doc-f a:hover{color:#fff;text-decoration:underline;text-underline-offset:5px}.doc-n .doc-s{flex:1}.doc-f [aria-current]{color:#18CBFC;font-weight:700}
.doc-a{max-width:816px;padding-top:clamp(40px,6vw,80px);padding-bottom:clamp(56px,7vw,96px)}
.doc-a h1{margin:0 0 20px;font-size:clamp(36px,5vw,60px);line-height:1.12;font-weight:800;letter-spacing:-.03em}
.doc-a h2{margin:52px 0 14px;font-size:clamp(23px,2.4vw,28px);line-height:1.3;font-weight:800;letter-spacing:-.015em}
.doc-a p{margin:0 0 16px;text-wrap:pretty;overflow-wrap:anywhere}.doc-a ul{margin:0 0 16px;padding-left:22px}.doc-a li{margin:0 0 8px;padding-left:4px}.doc-a li::marker{color:#0B4FB3}
.doc-a a{color:#0B4FB3;text-underline-offset:4px}.doc-a a:hover{color:#011638}.doc-a mark{background:#FFD84D;color:#011638;padding:0 6px;border-radius:4px;font-weight:700}
.doc-f{background:#011638;color:#B4C6DC;padding:32px 0 40px;font-size:14px}.doc-f nav{display:flex;flex-wrap:wrap;gap:4px 28px;margin-bottom:12px}.doc-f p{margin:0}
a:focus-visible{outline:3px solid #18CBFC;outline-offset:3px;border-radius:4px}
`;
scrivi('documenti.css', stileDoc);
for (const lg of ['it', 'en']) {
  const it = lg === 'it', via = (x, y) => `/${y}/${y === 'it' ? x[1] : x[2]}/`, T = LINGUE.find((l) => l.code === lg).t;
  for (const d of DOC) {
    const mail = TIT.email ? `<a href="mailto:${TIT.email}">${TIT.email}</a>` : `<mark>${it ? 'email da indicare' : 'email to be added'}</mark>`;
    const testo = daMd(leggi(`documenti/${d[0]}.${lg}.md`).replace(/\{nome\}/g, TIT.nome).replace(/\{luogo\}/g, TIT['luogo_' + lg]).replace(/\{data\}/g, TIT[d[0] + '_' + lg] || TIT['data_' + lg])).replace(/\{email\}/g, mail);
    const titolo = testo.match(/<h1>(.*?)<\/h1>/)[1], descr = testo.match(/<p>(.*?)<\/p>/)[1].replace(/<[^>]+>/g, '');
    const altra = it ? 'en' : 'it', url = SITO + via(d, lg);
    indirizzi.push(url);
    scrivi(via(d, lg).slice(1) + 'index.html', `<!doctype html>
<html lang="${lg}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titolo} · TurboFold</title>
<meta name="description" content="${descr}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="it" href="${SITO}${via(d, 'it')}">
<link rel="alternate" hreflang="en" href="${SITO}${via(d, 'en')}">
<link rel="alternate" hreflang="x-default" href="${SITO}${via(d, 'en')}">
<meta name="theme-color" content="#011638">
<link rel="icon" href="/icona.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icona.png">
<link rel="stylesheet" href="/documenti.css?v=${v(stileDoc)}">
</head>
<body class="doc-body">
<header class="doc-t"><div class="doc-w doc-n"><a href="/${lg}/" aria-label="TurboFold">${MARCHIO}</a><span class="doc-s"></span><a href="${via(d, altra)}" hreflang="${altra}" lang="${altra}">${it ? 'English' : 'Italiano'}</a></div></header>
<main class="doc-w doc-a">
${testo}
</main>
<footer class="doc-f"><div class="doc-w"><nav aria-label="${T.not}">${DOC.map((x) => `<a href="${via(x, lg)}"${x === d ? ' aria-current="page"' : ''}>${esc(x[3] ? T[x[3]] : it ? 'Assistenza' : 'Support')}</a>`).join('')}</nav><p>© 2026 ${TIT.nome}. ${T.dir}</p></div></footer>
</body>
</html>
`);
  }
}

const grad = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="69" y1="115" x2="248" y2="204"><stop stop-color="#00F3EC"/><stop offset=".34" stop-color="#18CBFC"/><stop offset=".69" stop-color="#509CFF"/><stop offset="1" stop-color="#8989FF"/></linearGradient>';
const T = '<path fill="url(#g)" d="M56 157L86 115Q91 108 102 108H278L248 151Q243 158 233 158H205L183 272Q180 286 166 286H116L141 158H56Z"/>';
const cartella = '<path fill="#011638" d="M0 56C0 25 25 0 56 0H128Q140 0 148 9L165 28Q172 36 183 36H309C326 36 340 50 340 67V248C340 269 323 286 302 286H38C17 286 0 269 0 248Z"/>';
const scritta = dc.match(/<g transform="translate\(8 310\) scale\(\.73\)"[^>]*>([\s\S]*?<\/g>)<\/g>/)[1];
scrivi('icona.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -39 364 364"><defs>${grad}</defs>${cartella}${T}</svg>\n`);
fs.writeFileSync(path.join(QUI, '..', 'icona-touch.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="7 37 320 320"><defs>${grad}</defs><rect x="7" y="37" width="320" height="320" fill="#011638"/>${T}</svg>`);
fs.writeFileSync(path.join(QUI, '..', 'anteprima.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs>${grad}</defs><rect width="1200" height="630" fill="#011638"/><g transform="translate(430 -270) scale(2.9)">${T}</g><g transform="translate(80 285) scale(1.48)" fill="#fff" fill-rule="evenodd">${scritta}</g></svg>`);
scrivi('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITO}/sitemap.xml\n`);
scrivi('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...LINGUE.map((l) => `${SITO}/${l.code}/`), ...indirizzi].map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
/* Download diretto: turbofold.com/scarica rinvia al .dmg dell'ultima versione pubblicata */
const RILASCI = 'https://api.github.com/repos/ndinozzi/TurboFold-aggiornamenti/releases/latest';
const risposta = await fetch(RILASCI, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'turbofold-sito', ...(process.env.GITHUB_TOKEN ? { authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) } });
if (!risposta.ok) throw new Error('GitHub non risponde: ' + risposta.status);
const dmg = ((await risposta.json()).assets || []).map((a) => a.browser_download_url).find((u) => u.endsWith('.dmg'));
if (!/^https:\/\/github\.com\/ndinozzi\/TurboFold-aggiornamenti\/releases\/download\/[\w./-]+\.dmg$/.test(dmg || '')) throw new Error('nessun .dmg nell\'ultima versione');
fs.writeFileSync(path.join(QUI, '..', 'ultima-versione.txt'), dmg);
console.log('Download: ' + dmg);
scrivi('.htaccess', `<IfModule mod_negotiation.c>\nOptions -MultiViews\n</IfModule>\nDirectoryIndex index.html
ErrorDocument 404 /index.html
AddDefaultCharset utf-8
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^scarica/?$ ${dmg} [R=302,L]
RewriteCond %{HTTP:Accept-Language} ^it [NC]
RewriteRule ^(privacy|turboshot)/?$ /it/$1/ [R=302,L]
RewriteRule ^(privacy|turboshot)/?$ /en/$1/ [R=302,L]
RewriteCond %{SERVER_PORT} =80
RewriteRule ^ https://turbofold.com%{REQUEST_URI} [R=301,L]
RewriteCond %{HTTP_HOST} ^www\\. [NC]
RewriteRule ^ https://turbofold.com%{REQUEST_URI} [R=301,L]
</IfModule>
<IfModule mod_deflate.c>
AddOutputFilterByType DEFLATE text/html text/css application/javascript text/javascript image/svg+xml
</IfModule>
<IfModule mod_expires.c>
ExpiresActive On
ExpiresByType text/html "access plus 10 minutes"
ExpiresByType text/css "access plus 1 year"
ExpiresByType application/javascript "access plus 1 year"
ExpiresByType text/javascript "access plus 1 year"
ExpiresByType font/woff2 "access plus 1 year"
</IfModule>
`);
console.log(`${LINGUE.length} lingue pubblicate in pubblica/`);
