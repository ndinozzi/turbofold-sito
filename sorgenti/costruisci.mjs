/* Trasforma sorgenti/home.dc.html (il disegno fatto in Design) e sorgenti/lingue/*.txt
   nelle pagine statiche della cartella pubblica/. Uso: node sorgenti/costruisci.mjs */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const QUI = path.dirname(new URL(import.meta.url).pathname), OUT = path.join(QUI, '..', 'pubblica'), SITO = 'https://turbofold.com';
const leggi = (f) => fs.readFileSync(path.join(QUI, f), 'utf8');
const scrivi = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
fs.rmSync(OUT, { recursive: true, force: true });

/* Lingue: ogni blocco «## codice|Nome» ha una riga per ogni chiave, nello stesso ordine */
const CHIAVI = 'navF navS support download coffee h1 sub req demo prT prB macL tfL panT panB copy move keyT keyB k1 k2 k3 k4 toolT t1 b1 t2 b2 t3 b3 t4 b4 t5 b5 styT styB safT s1 s2 s3 s4 dlT d1 d2 d3 dlN langN supT supB supN lang legal ph'.split(' ');
const DESTRA = ['ar', 'he', 'fa', 'ur'];
const LINGUE = fs.readdirSync(path.join(QUI, 'lingue')).sort().flatMap((f) => leggi('lingue/' + f).split(/^## /m).slice(1)).map((b) => {
  const [testa, ...righe] = b.trimEnd().split('\n'), [code, name] = testa.split('|'), rtl = DESTRA.includes(code);
  if (righe.length !== CHIAVI.length || righe.some((r) => !r.trim())) throw new Error(`${code}: ${righe.length} righe invece di ${CHIAVI.length}`);
  const t = {};
  CHIAVI.forEach((k, i) => { t[k] = rtl ? righe[i].replace(/(\*\.pdf|[CDE]:\\?|(?<![\w.])[*?](?=\s))/g, '\u2066$1\u2069') : righe[i]; });
  return { code, name, rtl, t };
});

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
function pagina(l, radice) {
  const elenco = LINGUE.map((x) => (x.code === l.code ? x : { code: x.code, name: x.name, rtl: x.rtl }));
  const p = new Component({ startLang: l.code });
  p.setState = () => {};
  const html = disegna(modello, p.renderVals(), []);
  const titolo = 'TurboFold · ' + pulisci(l.t.h1), descr = pulisci(l.t.sub), url = `${SITO}/${l.code}/`;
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

const grad = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="69" y1="115" x2="248" y2="204"><stop stop-color="#00F3EC"/><stop offset=".34" stop-color="#18CBFC"/><stop offset=".69" stop-color="#509CFF"/><stop offset="1" stop-color="#8989FF"/></linearGradient>';
const T = '<path fill="url(#g)" d="M56 157L86 115Q91 108 102 108H278L248 151Q243 158 233 158H205L183 272Q180 286 166 286H116L141 158H56Z"/>';
const cartella = '<path fill="#011638" d="M0 56C0 25 25 0 56 0H128Q140 0 148 9L165 28Q172 36 183 36H309C326 36 340 50 340 67V248C340 269 323 286 302 286H38C17 286 0 269 0 248Z"/>';
const scritta = dc.match(/<g transform="translate\(8 310\) scale\(\.73\)"[^>]*>([\s\S]*?<\/g>)<\/g>/)[1];
scrivi('icona.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -39 364 364"><defs>${grad}</defs>${cartella}${T}</svg>\n`);
fs.writeFileSync(path.join(QUI, '..', 'icona-touch.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="7 37 320 320"><defs>${grad}</defs><rect x="7" y="37" width="320" height="320" fill="#011638"/>${T}</svg>`);
fs.writeFileSync(path.join(QUI, '..', 'anteprima.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs>${grad}</defs><rect width="1200" height="630" fill="#011638"/><g transform="translate(430 -270) scale(2.9)">${T}</g><g transform="translate(80 285) scale(1.48)" fill="#fff" fill-rule="evenodd">${scritta}</g></svg>`);
scrivi('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITO}/sitemap.xml\n`);
scrivi('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${LINGUE.map((l) => `<url><loc>${SITO}/${l.code}/</loc></url>`).join('\n')}\n</urlset>\n`);
/* Download diretto: turbofold.com/scarica rinvia al .dmg dell'ultima versione pubblicata */
const RILASCI = 'https://api.github.com/repos/ndinozzi/TurboFold-aggiornamenti/releases/latest';
const risposta = await fetch(RILASCI, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'turbofold-sito', ...(process.env.GITHUB_TOKEN ? { authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) } });
if (!risposta.ok) throw new Error('GitHub non risponde: ' + risposta.status);
const dmg = ((await risposta.json()).assets || []).map((a) => a.browser_download_url).find((u) => u.endsWith('.dmg'));
if (!/^https:\/\/github\.com\/ndinozzi\/TurboFold-aggiornamenti\/releases\/download\/[\w./-]+\.dmg$/.test(dmg || '')) throw new Error('nessun .dmg nell\'ultima versione');
fs.writeFileSync(path.join(QUI, '..', 'ultima-versione.txt'), dmg);
console.log('Download: ' + dmg);
scrivi('.htaccess', `DirectoryIndex index.html
ErrorDocument 404 /index.html
AddDefaultCharset utf-8
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^scarica/?$ ${dmg} [R=302,L]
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
