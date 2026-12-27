/* Troca de equipamento (montagem e entrega) e avaria vista na recolha: regras usadas pelo painel e pelo app do freteiro.
   As mesmas contas existem no servidor (Equipe.gs, eqAplicarTrocas). */
const TROCAS = (() => {
  const NOMES = { CHOPEIRA: 'Chopeira', EXTRATORA: 'Extratora', CILINDRO: 'Cilindro', BARRIL: 'Barril' };
  const num = (s) => { const n = String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return n === '0' ? '' : n; };
  // Na recolha nao ha troca: so se informa a avaria (sem numero que entra).
  const ehAvaria = (p) => p.op === 'RECOLHA';
  const motivos = (tipo, av) => [...(av ? [] : ['Esqueceu na sede', 'Troca de numeração']), 'Avaria', 'Vazamento', ...(tipo === 'CHOPEIRA' ? ['Chopeira não arma', 'Chopeira não liga', 'Chopeira com barulho estranho'] : []), ...(tipo === 'BARRIL' && !av ? ['Barril flat', 'Barril oxidado'] : []), 'Outros'];
  const quantos = (p) => [10, 20, 30, 50].flatMap((t) => Array.from({ length: Number(p['B' + t]) || 0 }, () => ({ cat: 'BARRIL', n: '', d: t + 'L', produto: '' })));
  function aplicar(lista, trocas, p) {
    const l = lista.map((e) => Object.assign({}, e));
    (trocas || []).forEach((t) => {
      if (!num(t.entra)) return;
      const tem = (n) => (e) => e.cat === t.tipo && num(e.n) === n, sai = num(t.sai);
      if (t.tipo === 'BARRIL' && !l.some((e) => e.cat === 'BARRIL')) l.push(...quantos(p));
      if (l.some(tem(num(t.entra)))) return;
      let i = t.fora ? -1 : sai ? l.findIndex(tem(sai)) : l.findIndex((e) => tem('')(e) && num(e.d) === num(t.desc));
      if (i < 0 && !sai && !t.fora) i = l.findIndex(tem(''));
      if (i >= 0) { l[i].antes = l[i].antes || l[i].n || 'sem número'; l[i].n = t.entra; }
      else if (t.fora || !l.some((e) => e.cat === t.tipo)) l.push({ cat: t.tipo, n: t.entra, d: t.desc, produto: t.produto, antes: t.sai || 'sem número' });
    });
    return l;
  }
  const curto = (s) => String(s || '').replace(/^CHOPEIRA\s+/i, '').replace(/^CHOPE (DE )?/i, '').replace(/\s*\d+\s*L(TS?)?\s*$/i, '').trim();
  // Texto de um equipamento: "Chopeira E44, ELETRICA 1 VIA"
  const rotulo = (e) => `${NOMES[e.cat]} ${num(e.n) ? e.n : 'sem número'}` + (e.cat === 'BARRIL' ? [num(e.d) ? ' ' + e.d : '', curto(e.produto) ? ' ' + curto(e.produto) : ''].join('') : e.cat === 'CHOPEIRA' && curto(e.d) ? ', ' + curto(e.d) : '');
  const nova = () => ({ id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12), k: '', sai: '', entra: '', mot: '', txt: '' });
  const FORA = Object.keys(NOMES).map((c) => ({ k: 'n:' + c, cat: c }));
  function alvo(x, lista) { if (!x.k) return null; return x.k[0] === 'n' ? { cat: x.k.slice(2), n: x.sai, d: '', produto: '', fora: true } : lista[+x.k]; }
  const pronta = (x, av) => !!(x.k && (av ? x.k[0] !== 'n' || num(x.sai) : num(x.entra)) && x.mot && (x.mot !== 'Outros' || x.txt.trim()));
  // O que vai para o servidor.
  const envio = (linhas, lista) => linhas.map((x) => { const e = alvo(x, lista); return { id: x.id, tipo: e.cat, sai: num(e.n) ? e.n : '', entra: x.entra.trim().toUpperCase(), desc: e.d || '', produto: e.produto || '', motivo: x.mot === 'Outros' ? 'Outros: ' + x.txt.trim() : x.mot, fora: e.fora ? '1' : '' }; });
  // proximas: [{ pedido, cliente, equip }] das paradas seguintes da mesma rota, ainda nao montadas ou entregues.
  const noPed = (p) => p.pedido ? 'no pedido nº ' + p.pedido : 'no pedido de ' + p.cliente;
  function aviso(x, lista, proximas) {
    const e = alvo(x, lista), n = num(x.entra); if (!e || !n) return '';
    if (n === num(e.n)) return 'O número novo é igual ao que saiu.';
    return proximas.filter((p) => p.equip.some((q) => q.cat === e.cat && num(q.n) === n)).map((p) => `Equipamento será reaproveitado ${noPed(p)}.`).join(' ');
  }
  const usado = (u) => `${NOMES[u.tipo]} ${u.n} já ${u.tipo === 'CHOPEIRA' || u.tipo === 'EXTRATORA' ? 'usada' : 'usado'} ${noPed(u)}`;
  // So avisa enquanto o pedido ainda conta com aquele numero.
  const faltando = (us, equip) => (us || []).filter((u) => equip.some((e) => e.cat === u.tipo && num(e.n) === num(u.n)));
  return { ehAvaria, NOMES, num, motivos, aplicar, quantos, rotulo, nova, FORA, alvo, pronta, envio, aviso, usado, faltando, noPed };
})();
