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
      if (i < 0 && sai && !t.fora) i = l.findIndex((e) => tem('')(e) && num(e.d) === num(t.desc));      // o numero do que saiu foi digitado na troca
      if (i < 0 && !sai && !t.fora) i = l.findIndex(tem(''));
      if (i >= 0) { l[i].antes = l[i].antes || l[i].n || t.sai || 'sem número'; l[i].n = t.entra; }
      else if (t.fora || !l.some((e) => e.cat === t.tipo)) l.push({ cat: t.tipo, n: t.entra, d: t.desc, produto: t.produto, antes: t.sai || 'sem número' });
    });
    return l;
  }
  // x: uma linha do formulario. cat: equipamento; k: posicao na lista, 'outro' (numero fora da lista) ou 'nada' (o pedido nao tem esse equipamento).
  const nova = () => ({ id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12), cat: '', k: '', sai: '', entra: '', mot: '', txt: '' });
  // Numeros que o pedido tem daquele equipamento. Os sem numero aparecem uma vez por tamanho.
  function opcoes(x, lista, linhas) {
    const us = linhas.filter((y) => y !== x && y.cat === x.cat).map((y) => y.k), vistos = {};
    return lista.map((e, i) => ({ k: String(i), e })).filter((o) => o.e.cat === x.cat && !us.includes(o.k)).filter((o) => { if (num(o.e.n)) return true; const d = num(o.e.d); if (vistos[d]) return false; vistos[d] = 1; return true; })
      .map((o) => ({ k: o.k, vazio: !num(o.e.n), t: (num(o.e.n) ? o.e.n : 'Sem nº') + (x.cat === 'BARRIL' && num(o.e.d) ? ', ' + o.e.d : '') }));
  }
  function escolher(x, cat, lista, linhas, av) {
    x.cat = cat; x.sai = ''; const o = cat ? opcoes(x, lista, linhas) : []; x.k = !cat ? '' : o.length === 1 ? o[0].k : o.length ? '' : 'nada';
    if (!motivos(cat, av).includes(x.mot)) x.mot = '';
  }
  function alvo(x, lista) {
    if (!x.cat || !x.k) return null; if (x.k === 'outro' || x.k === 'nada') return { cat: x.cat, n: x.sai, d: '', produto: '', fora: true };
    const e = lista[+x.k]; return !e ? null : num(e.n) ? e : Object.assign({}, e, { n: x.sai, branco: true });
  }
  // Campo do numero que sai: lista para escolher (quando ha numeros), campo em branco para digitar, ou os dois.
  function campoSai(x, lista, linhas) {
    const o = x.cat ? opcoes(x, lista, linhas) : [], at = o.find((q) => q.k === x.k), lis = o.length > 1 || o.some((q) => !q.vazio);
    return { lista: lis ? o.concat({ k: 'outro', t: 'Outro número' }) : null, digita: !!x.cat && (!lis || x.k === 'outro' || !!(at && at.vazio)), dica: !lis && at && x.cat === 'BARRIL' && num(lista[+x.k].d) ? lista[+x.k].d : '' };
  }
  const pronta = (x, av) => !!(x.cat && x.k && (x.k === 'outro' || (av && x.k === 'nada') ? num(x.sai) : true) && (av || num(x.entra)) && x.mot && (x.mot !== 'Outros' || x.txt.trim()));
  // O que vai para o servidor.
  const envio = (linhas, lista) => linhas.map((x) => { const e = alvo(x, lista); return { id: x.id, tipo: e.cat, sai: num(e.n) ? e.n.trim().toUpperCase() : '', entra: x.entra.trim().toUpperCase(), desc: e.d || '', produto: e.produto || '', motivo: x.mot === 'Outros' ? 'Outros: ' + x.txt.trim() : x.mot, fora: e.fora ? '1' : '', branco: e.branco ? '1' : '' }; });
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
  return { ehAvaria, NOMES, num, motivos, aplicar, quantos, nova, opcoes, escolher, campoSai, alvo, pronta, envio, aviso, usado, faltando, noPed };
})();
