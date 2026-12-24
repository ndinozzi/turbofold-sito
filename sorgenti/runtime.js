/* Disegna la pagina dal modello e aggiorna solo cio' che cambia. Nessuna libreria esterna. */
const VUOTI = new Set(['meta', 'link', 'img', 'input', 'br', 'hr']);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cerca = (via, scope) => via.trim().split('.').reduce((o, k) => (o == null ? o : o[k]), scope);
const riempi = (s, scope) => s.replace(/\{\{(.+?)\}\}/g, (_, v) => { const x = cerca(v, scope); return x == null ? '' : x; });
const EVENTI = { onClick: 'click', onChange: 'input', onKeyDown: 'keydown', onPointerDown: 'pointerdown', onPointerMove: 'pointermove', onPointerUp: 'pointerup', onPointerCancel: 'pointercancel' };
function disegna(nodi, scope, azioni) {
  let out = '';
  for (const n of nodi) {
    if (typeof n === 'string') { out += esc(riempi(n, scope)); continue; }
    const [tag, attr, figli] = n;
    if (tag === 'sc-if') { if (cerca(attr.value.slice(2, -2), scope)) out += disegna(figli, scope, azioni); continue; }
    if (tag === 'sc-for') {
      (cerca(attr.list.slice(2, -2), scope) || []).forEach((x, i) => { out += disegna(figli, { ...scope, [attr.as]: x, $index: i }, azioni); });
      continue;
    }
    out += '<' + tag;
    for (const k in attr) {
      if (EVENTI[k]) { out += ` data-${EVENTI[k]}="${azioni.push(cerca(attr[k].slice(2, -2), scope)) - 1}"`; continue; }
      out += ` ${k}="${esc(riempi(attr[k], scope))}"`;
    }
    out += '>';
    if (!VUOTI.has(tag)) out += disegna(figli, scope, azioni) + `</${tag}>`;
  }
  return out;
}
function allinea(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const v = x[i];
    if (!v) return a.appendChild(n);
    if (v.nodeName !== n.nodeName) return a.replaceChild(n, v);
    if (v.nodeType !== 1) { if (v.data !== n.data) v.data = n.data; return; }
    for (const t of [...v.attributes]) if (!n.hasAttribute(t.name)) v.removeAttribute(t.name);
    for (const t of n.attributes) if (v.getAttribute(t.name) !== t.value) v.setAttribute(t.name, t.value);
    if (v.nodeName === 'INPUT' && v.value !== n.getAttribute('value')) v.value = n.getAttribute('value');
    allinea(v, n);
  });
  x.slice(y.length).forEach((v) => v.remove());
}
function avvia(Pagina, modello, radice, lingua, coda = '', altro = {}) {
  let azioni = [], attesa = false;
  class Sito extends Pagina {
    setState(u) {
      this.state = { ...this.state, ...(typeof u === 'function' ? u(this.state) : u) };
      if (!attesa) { attesa = true; queueMicrotask(() => { attesa = false; mostra(); }); }
    }
    pickLang(c) {
      try { localStorage.setItem('turbofold.lingua', c); } catch (e) {}
      if (c === lingua) this.setState({ openL: false }); else location.href = '/' + c + '/' + coda;
    }
  }
  const p = new Sito({ startLang: lingua, ...altro });
  const mostra = () => {
    const nuove = [], t = document.createElement('template');
    t.innerHTML = disegna(modello, p.renderVals(), nuove);
    azioni = nuove;
    allinea(radice, t.content);
  };
  for (const ev of Object.values(EVENTI)) {
    radice.addEventListener(ev, (e) => {
      const el = e.target.closest && e.target.closest('[data-' + ev + ']');
      if (el) azioni[+el.getAttribute('data-' + ev)](e);
    });
  }
  mostra();
}
