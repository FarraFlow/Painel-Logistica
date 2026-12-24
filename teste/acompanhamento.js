/* =====================================================================
   ACOMPANHAMENTO e HISTORICO do painel de teste.
   Carregado antes do script principal do index.html; usa dele: estado,
   DADOS, DETALHES, render, esc, opClass, openPedidoModal, PED_REG,
   lerServidor, enviarServidor, APPS_URL, DIAS_FULL, vazios em zero().
   ===================================================================== */
const AC = (() => {
  const MOTIVOS = ['Cliente ausente', 'Evento ainda não terminou', 'Local fechado', 'Acesso não liberado', 'Outro motivo'];
  const COR = { MONTAGEM: 'var(--bar-montagem)', RECOLHA: 'var(--bar-recolha)', ENTREGA: 'var(--bar-entrega)', RECARREGAR: 'var(--bar-recarregar)', OUTRO: 'var(--bar-outro)' };
  let D = null, quem = '', pin = '', pedeNome = false, ident = null, ed = null, msgs = [], msgR = '', erro = '', ocupado = false, fech = {}, sim = null, simT = 0, simN = 0;
  let hist = null, busca = '', histErro = '';

  const CSS = `
  .ac{font-size:14px;line-height:1.4}.ac button,.ac select,.ac input{font:600 14px 'IBM Plex Sans',sans-serif;min-height:42px;border-radius:10px;color:var(--ink)}.ac button{cursor:pointer}.ac button:disabled{opacity:.4}
  .ac .pri{background:var(--ink);color:var(--paper);border:0;padding:0 18px}.ac .sec{background:var(--card);border:1.5px solid var(--amber);color:var(--amber-deep);padding:0 13px}.ac .ter{background:var(--card);border:1px solid var(--line-strong);padding:0 13px}
  .ac .lnk{background:none;border:0;padding:0;text-decoration:underline;color:var(--amber-deep)}.ac select,.ac input{background:var(--card);border:1px solid #A89A82;padding:0 11px;width:100%;margin-top:5px;font-size:16px}
  .ac label{font-weight:600;font-size:13px;flex:1 1 170px}.ac .fx{display:flex;flex-wrap:wrap;gap:9px;align-items:center}.ac .cx{background:var(--paper-2);border-radius:12px;padding:13px;margin:0 14px 14px;display:flex;flex-direction:column;gap:11px}
  .ac .al{background:#FBE3DF;color:#8E2417;border-radius:10px;padding:10px 12px;font-weight:600;margin-bottom:12px}.ac .cx .al{margin:0}.ac .bom{background:#DDEED6;color:#24551F;border-radius:10px;padding:10px 12px;font-weight:600;margin-bottom:12px}
  .ac .ro{background:var(--card);border:1px solid var(--line-strong);border-radius:16px;overflow:hidden;margin-bottom:14px}.ac .rh{padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center}
  .ac .rn{background:none;border:0;padding:0;display:flex;gap:7px;align-items:center}.ac .rn b{width:38px;height:38px;border-radius:10px;background:var(--ink);color:var(--paper);display:grid;place-items:center;font-size:18px}
  .ac .li{border-top:1px solid var(--line);border-left:10px solid var(--c);padding:10px 12px;display:flex;flex-wrap:wrap;gap:8px 13px;align-items:center}.ac .li.f{background:#F6F1E8}
  .ac .nu{width:26px;height:26px;border-radius:50%;background:var(--ink);color:var(--paper);display:grid;place-items:center;font-weight:700;font-size:13px;flex:none}.ac .in{flex:1 1 200px;min-width:0}.ac .in>b{display:block;font-size:15px;overflow-wrap:anywhere}
  .ac .hs{display:flex;gap:10px;flex:none}.ac .hs div{min-width:50px}.ac .hs span,.ac .s{color:#5F564A;font-size:12.5px}.ac .hs span{display:block}.ac .mo{font-family:'IBM Plex Mono',monospace;font-weight:600}
  .ac .tg{font-size:12px;font-weight:700;padding:3px 8px;border-radius:6px;white-space:nowrap;background:#EFE9DD;color:#4F463A}.ac .tg.ok{background:#DDEED6;color:#24551F}.ac .tg.no{background:#F9D79F;color:#5E3A06}.ac .tg.ru{background:#FBE3DF;color:#8E2417}
  .ac .sd{width:42px;padding:0!important}.ac .pq{flex:1 1 100%;font-size:13px}.ac h2{font-family:'Bricolage Grotesque',sans-serif;font-size:19px;margin:0 0 8px}.ac .wp{background:#177A3E;color:#fff;min-height:42px;border-radius:10px;padding:0 15px;display:inline-flex;align-items:center;font-weight:700;text-decoration:none}
  .ac .tx{white-space:pre-wrap;background:var(--card);border-radius:10px;padding:11px;overflow-wrap:anywhere}.ac .lg{border-top:1px solid var(--line-strong);padding:8px 0}.ac .ped-eq{min-height:26px;border-radius:0;border-bottom:1.5px solid var(--amber)}
  .ac-foto{position:fixed;inset:0;background:rgba(28,24,19,.8);z-index:60;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;padding:16px;color:#fff}.ac-foto img{max-width:100%;max-height:80vh;border-radius:12px}.ac-foto button{min-height:44px;padding:0 20px;border-radius:10px;border:0;font-weight:700}`;

  const min = (h) => { const m = /^\s*(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(h || ''); return m ? +m[1] * 60 + (+m[2] || 0) : null; };
  const dia = () => D && D.dias[estado.dia];
  const rota = (n) => dia().rotas.find((r) => r.rota === String(n));
  const pend = (r) => r.paradas.filter((p) => !p.res);
  const achar = (id) => { for (const r of dia().rotas) for (const p of r.paradas) if (p.id === id) return { r, p }; const f = dia().fila.find((x) => x.id === id); return f ? { r: null, p: f } : null; };
  const nome = (id) => { const a = achar(id); return a ? titulo(a.p) : id; };
  const titulo = (p) => p.sede ? 'Parada na sede' : zero(p.cliente) ? 'Sem nome' : p.cliente;
  const risco = (p, eta) => { const e = min(p.evento), t = min(eta); return e != null && t != null && t > e - 60; };
  const op = (p) => p.op ? `<span class="op ${opClass(p.op)}">${esc(p.op)}</span>` : '';
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`;
  const equipe = (r) => esc(r.motorista || 'Sem motorista') + (r.ajudante ? ' <span style="font-weight:500">/ ' + esc(r.ajudante) + '</span>' : '');
  const btn = (c, a, t, x) => `<button class="${c}" data-ac="${a}" ${x || ''}>${t}</button>`;
  const acoes = (a, dis) => `<div class="fx">${btn('pri', a, ocupado ? 'Salvando...' : 'Salvar', dis || ocupado ? 'disabled' : '')}${btn('lnk', 'cancelar', 'Cancelar')}</div>`;

  // ---------- Equipamento reaproveitado no mesmo dia ----------
  function equipDe(p) { const d = p.pedido ? DETALHES[p.pedido] : null; return d ? d.chop.map((c) => c.n).concat(d.extr.map((e) => 'extratora ' + e), d.cil.map((c) => c.n)) : []; }
  function problemas(listas, fora) {                       // listas: rota -> ids na ordem
    const onde = {}, out = {};
    Object.entries(listas).forEach(([n, l]) => l.forEach((id, i) => { const a = achar(id); if (a && a.p.op === 'RECOLHA') equipDe(a.p).forEach((e) => { onde[e] = { n, i, p: a.p }; }); }));
    (fora || []).forEach((id) => { const a = achar(id); if (a && a.p.op === 'RECOLHA') equipDe(a.p).forEach((e) => { onde[e] = { n: null, p: a.p }; }); });
    Object.entries(listas).forEach(([n, l]) => l.forEach((id, i) => {
      const a = achar(id); if (!a || (a.p.op !== 'MONTAGEM' && a.p.op !== 'ENTREGA')) return;
      equipDe(a.p).forEach((e) => { const o = onde[e]; if (!o || o.p.pedido === a.p.pedido) return;
        const m = o.n === null ? 'essa recolha foi adiada' : o.n !== n ? 'as duas estão em rotas diferentes' : o.i > i ? 'a montagem ficou antes da recolha' : '';
        if (m) out[id + o.p.id + m] = `${titulo(a.p)} usa equipamento (${e}) recolhido em ${titulo(o.p)}: ${m}.`; });
    }));
    return out;
  }
  function alerta(novas, fora) {                            // so o que a mudanca criou
    const base = {}, dep = {}; dia().rotas.forEach((r) => { base[r.rota] = r.paradas.filter((p) => !(p.res && p.res.adiada)).map((p) => p.id); dep[r.rota] = novas[r.rota] ? r.paradas.filter((p) => p.res && !novas[r.rota].includes(p.id)).map((p) => p.id).concat(novas[r.rota]) : base[r.rota]; });
    if (ed && ed.tipo === 'quebra') dep[ed.rota] = [];
    const a = problemas(base), b = problemas(dep, fora), t = Object.keys(b).filter((k) => !a[k]).map((k) => b[k]);
    return t.length ? `<div class="al">${esc(t.join(' '))}</div>` : '';
  }

  // ---------- Efeito da mudanca nos horarios ----------
  function pedirSim(listas) {
    clearTimeout(simT); const n = ++simN; sim = { espera: true };
    simT = setTimeout(async () => {
      let r = null; try { r = await enviarServidor({ acao: 'ac_simular', pin, quem, dia: estado.dia, listas }); } catch (_) {}
      if (n !== simN || !ed) return; sim = r && r.ok ? r.previsoes : { falhou: true }; render();
    }, 900);
  }
  function efeito(r, ids) {
    if (!sim) return ''; if (sim.espera) return 'Calculando os horários...'; if (sim.falhou || !sim[r.rota]) return 'Não consegui calcular os horários agora. Dá para salvar assim mesmo.';
    const v = sim[r.rota], ruins = ids.filter((id) => { const a = achar(id); return a && risco(a.p, v.prev[id]); }), antes = pend(r).filter((p) => risco(p, p.prev)).length;
    return (ruins.length ? `${ruins.length === 1 ? '1 parada chega' : ruins.length + ' paradas chegam'} com menos de 1h antes do evento: ${ruins.map((i) => `${nome(i)} (${v.prev[i]})`).join(', ')}. Sem a mudança: ${antes}.` : 'Todas chegam com pelo menos 1h antes do evento.') +
      (v.fim ? (r.termino ? ` A rota encerrada será reaberta e volta à sede às ${v.fim}.` : ` Volta à sede: ${r.fim ? 'de ' + r.fim + ' para ' : ''}${v.fim}.`) : '') + (v.fonte === 'planilha' ? ' Horários estimados pela planilha, sem consultar o trânsito.' : '');
  }
  const posicoes = (l, sel) => [opt(0, '1ª posição', sel)].concat(l.map((id, i) => opt(i + 1, `${i + 2}ª, depois de ${nome(id)}`, sel))).join('');

  // ---------- Formularios ----------
  function formIdent() {
    return `<div class="cx"><b>Quem está alterando?</b><div class="fx"><label>PIN pessoal<input id="ac-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></label>${pedeNome ? '<label>Nome<input id="ac-nome" type="text" maxlength="40"></label>' : ''}</div>${erro ? `<div class="al">${esc(erro)}</div>` : ''}<div class="fx">${btn('pri', 'entrar', ocupado ? 'Conferindo...' : 'Continuar', ocupado ? 'disabled' : '')}${btn('lnk', 'cancelar', 'Cancelar')}</div></div>`;
  }
  const falhaTxt = () => erro ? `<div class="al">${esc(erro)}</div>` : '';
  function formFechar() {
    const a = achar(ed.id), foto = ed.r === 'ok' && (a.p.op === 'MONTAGEM' || a.p.op === 'ENTREGA'), outro = ed.mot === 'Outro motivo', txt = ed.r === 'ok' || outro;
    return `<div class="cx" style="flex:1 1 100%;margin:0"><div class="fx"><label>Resultado<select data-ch="fr">${opt('ok', 'Concluída', ed.r)}${opt('nao', 'Não feita', ed.r)}</select></label>
      ${ed.r === 'nao' ? `<label>O que aconteceu?<select data-ch="fm">${opt('', 'Escolha o motivo', ed.mot)}${MOTIVOS.map((m) => opt(m, m, ed.mot)).join('')}</select></label>` : ''}
      ${txt ? `<label>${outro ? 'Escreva em poucas palavras' : foto ? 'Por que está sem foto?' : 'Observação (opcional)'}<input type="text" maxlength="80" data-in="ft" value="${esc(ed.txt)}"></label>` : ''}</div>${falhaTxt()}${acoes('sFechar')}</div>`;
  }
  function formHora() { return `<div class="cx"><div class="fx"><label>Início da rota<input type="time" data-in="hi" value="${esc(ed.ini)}"></label><label>Término (vazio se ainda está na rua)<input type="time" data-in="hf" value="${esc(ed.fim)}"></label></div>${falhaTxt()}${acoes('sHora')}</div>`; }

  const DOW2 = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
  function proximos() {                                     // os 6 dias seguintes ao dia aberto
    const [d, m, a] = dia().data.split('/').map(Number), out = [];
    for (let i = 1; i <= 6; i++) { const x = new Date(a, m - 1, d + i, 12), s = DOW2[x.getDay()], t = [x.getDate(), x.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/'); out.push({ s, t, data: t + '/' + x.getFullYear() }); }
    return out;
  }
  function destino() {
    const mesmo = ed.para === 'HOJE' || ed.para === estado.dia, q = mesmo ? null : proximos().find((x) => x.s === ed.para), d = mesmo ? dia() : D.dias[ed.para];
    const rs = mesmo ? d.rotas.filter((r) => !r.quebrou) : d.data === q.data ? d.rotas : [];
    const r = rs.find((x) => x.rota === ed.rota) || null, l = r ? pend(r).map((p) => p.id).filter((i) => i !== ed.id) : [];
    const pos = Math.min(ed.pos, l.length); return { mesmo, rs, r, l, d, pos, nova: r ? l.slice(0, pos).concat(ed.id, l.slice(pos)) : [] };
  }
  function nomeEm(d, id) { for (const r of d.rotas) for (const p of r.paradas) if (p.id === id) return titulo(p); return nome(id); }
  function formAdiar() {
    const a = achar(ed.id), t = destino(), fila = !a.r, ops = [opt(fila ? estado.dia : 'HOJE', fila ? DIAS_FULL[estado.dia] : 'Hoje, mais tarde', ed.para)].concat(proximos().map((x) => opt(x.s, `${DIAS_FULL[x.s]}, ${x.t}`, ed.para)));
    const pos = [opt(0, '1ª posição', t.pos)].concat(t.l.map((id, i) => opt(i + 1, `${i + 2}ª, depois de ${nomeEm(t.d, id)}`, t.pos))).join('');
    let al = ''; if (!t.mesmo) { al = alerta({}, [ed.id]); if (a.p.op !== 'RECOLHA' && !zero(a.p.evento)) al += `<div class="al">O evento é às ${esc(a.p.evento)}. Passar para outro dia significa não atender este evento.</div>`; }
    return `<div class="cx" style="margin:0"><b>${esc(a.p.op)}, ${esc(titulo(a.p))}</b><div class="fx"><label>Dia<select data-ch="ad">${ops.join('')}</select></label>
      ${t.rs.length ? `<label>Rota<select data-ch="ar">${t.mesmo ? '' : opt('', 'Escolher depois', ed.rota)}${t.rs.map((r) => opt(r.rota, `Rota ${r.rota}, ${r.motorista || r.ajudante || 'sem equipe'}${r.termino ? ' (encerrada)' : ''}`, ed.rota)).join('')}</select></label>` : ''}${t.r ? `<label>Posição<select data-ch="ap">${pos}</select></label>` : ''}</div>
      ${!t.rs.length ? '<div>A rota desse dia ainda não foi publicada. A parada fica na fila do dia para você escolher a rota depois.</div>' : ''}${t.mesmo && t.r ? `<div>${esc(efeito(t.r, t.nova))}</div>` : ''}${al}${falhaTxt()}${acoes('sAdiar', t.mesmo && !t.r)}</div>`;
  }
  function formQuebra(r) {
    const outros = dia().rotas.filter((o) => ed.listas[o.rota]), ids = pend(r).map((p) => p.id);
    return `<div class="cx"><div><b>Redistribuir as paradas da Rota ${esc(r.rota)}</b><div class="s">Escolha a rota e a posição de cada parada. A sugestão inicial junta por região.</div></div>
      ${ids.map((id) => { const p = achar(id).p, n = ed.dest[id], l = n ? ed.listas[n].filter((x) => x !== id) : []; return `<div style="background:var(--card);border-radius:10px;padding:10px 12px" class="fx"><div class="in"><b>${esc(titulo(p))}</b>${op(p)} <span class="s">${esc(p.local)}${zero(p.evento) ? '' : ', evento ' + esc(p.evento)}</span></div>
        <select style="flex:1 1 160px;width:auto" aria-label="Rota que assume" data-ch="qr" data-i="${esc(id)}">${outros.map((o) => opt(o.rota, `Rota ${o.rota}, ${o.motorista || o.ajudante || 'sem equipe'}${o.termino ? ' (encerrada)' : ''}`, n)).join('')}${opt('', 'Decidir outro dia', n)}</select>${n ? `<select style="flex:1 1 190px;width:auto" aria-label="Posição na rota" data-ch="qp" data-i="${esc(id)}">${posicoes(l, ed.listas[n].indexOf(id))}</select>` : ''}</div>`; }).join('')}
      ${outros.filter((o) => ed.listas[o.rota].length !== pend(o).length).map((o) => `<div><b>Rota ${esc(o.rota)}, ${equipe(o)}</b><div>${esc(efeito(o, ed.listas[o.rota]))}</div></div>`).join('')}
      <div style="background:#F9D79F;border-radius:10px;padding:10px 12px">Quem assumir uma entrega ou montagem recebe antes a parada "Buscar carga", no local do carro. Ela entra nos horários depois de salvar.</div>${alerta(ed.listas, ids.filter((i) => !ed.dest[i]))}${falhaTxt()}${acoes('sQuebra')}</div>`;
  }

  // ---------- Linhas ----------
  function linha(r, p, num, q, tot) {
    const x = p.res, ordena = ed && ed.tipo === 'ordem' && ed.rota === r.rota, livre = !ed && !ident, i = `data-i="${esc(p.id)}"`, edita = ordena && !x;
    const eta = edita && sim && sim[r.rota] ? sim[r.rota].prev[p.id] : edita && sim ? '...' : p.prev, ru = !x && risco(p, eta);
    const st = !x ? (min(p.evento) != null && min(eta) > min(p.evento) ? ['ru', 'Atrasa o evento'] : ru ? ['ru', 'Menos de 1h antes'] : ['', p.sede ? 'Sede' : 'Pendente']) : x.r === 'sede' ? ['', 'Sede'] : x.r === 'ok' ? ['ok', 'Concluída'] : ['no', x.adiada ? 'Adiada para ' + x.adiada.slice(0, 5) : 'Não feita'];
    let ped = ''; if (p.pedido) { const k = 'ac' + p.id; PED_REG[k] = Object.assign(noPainel(p) || { barris: [10, 20, 30, 50].map((t) => ({ tam: t + 'L', q: Number(p['B' + t]) || 0 })) }, { pedido: p.pedido, op: p.op, cliente: p.cliente, vendedor: p.vendedor, empresa: p.empresa, regiao: p.regiao, previo: p.previo, partir: p.partir, evento: p.evento, endereco: p.endereco }); ped = `<button class="ped-eq" data-ac="ped" data-i="${esc(k)}">${esc(p.pedido)} <span class="ped-eq-ic">▤</span></button> `; }
    return `<div class="li ${x ? 'f' : ''}" style="--c:${COR[opClass(p.op)]}">${edita ? `<div class="fx" style="gap:4px">${btn('ter sd', 'sobe', '▲', `${i} aria-label="Subir parada" ${q === 0 ? 'disabled' : ''}`)}${btn('ter sd', 'desce', '▼', `${i} aria-label="Descer parada" ${q === tot - 1 ? 'disabled' : ''}`)}</div>` : ''}
      <span class="nu">${num}</span><div class="in"><b>${esc(titulo(p))}</b>${ped}${op(p)}<div class="s">${[p.local, p.empresa, p.vendedor].filter((v) => !zero(v)).map(esc).join(', ')}${p.veioDe ? '. Veio de ' + esc(p.veioDe.slice(0, 5)) : ''}</div></div>
      ${p.sede ? '' : `<div class="hs"><div><span>A partir</span><b class="mo">${zero(p.partir) ? '-' : esc(p.partir)}</b></div><div><span>Previsto</span><b class="mo">${esc(p.previo || '-')}</b></div><div><span>${x ? (x.r === 'ok' ? 'Conclusão' : 'Tentativa') : edita ? 'Depois' : 'Agora'}</span><b class="mo" style="font-size:16px">${esc(x ? (x.quando || '').slice(11) || '-' : eta || '-')}</b></div><div><span>Evento</span><b class="mo">${zero(p.evento) ? '-' : esc(p.evento)}</b></div></div>`}
      <span class="tg ${st[0]}">${st[1]}</span>
      ${p.sede ? '' : `<div class="fx">${livre && !x ? btn('lnk', 'fechar', 'Fechar pedido', i) : ''}${livre && x ? btn('lnk', 'reabrir', 'Reabrir pedido', i) : ''}${ordena && x && x.r === 'nao' && !x.adiada ? btn('sec', 'volta', 'Refazer hoje', i) : ''}${ordena && (!x || (x.r === 'nao' && !x.adiada)) ? btn('lnk', 'adiar', 'Adiar', i) : ''}${x && x.foto ? btn('lnk', 'foto', 'Ver foto', `data-i="${esc(x.foto)}"`) : ''}</div>`}
      ${x && x.por ? `<div class="pq">${x.r === 'ok' ? 'Concluída' : 'Não feita'} por ${esc(x.por)}.${x.motivo ? ` ${x.r === 'ok' ? (x.foto ? 'Observação' : 'Sem foto') : 'Motivo'}: ${esc(x.motivo)}.` : ''}</div>` : ''}${ed && ed.tipo === 'fechar' && ed.id === p.id ? formFechar() : ''}</div>`;
  }
  function noPainel(p) { for (const r of DADOS.dias[estado.dia] || []) for (const q of r.paradas) if (q.pedido === p.pedido && String(q.op).toUpperCase().trim() === p.op) return Object.create(q); return null; }

  function cartao(r) {
    const meu = (ed && ed.rota === r.rota && ed.tipo !== 'adiar') || (ident && ident.rota === r.rota && ident.tipo !== 'adiar'), aberta = meu || !fech[estado.dia + r.rota], ordena = ed && ed.tipo === 'ordem' && ed.rota === r.rota, livre = !ed && !ident, d = `data-r="${esc(r.rota)}"`;
    const uteis = r.paradas.filter((p) => !p.sede), n = uteis.filter((p) => p.res).length, res = D.reservas[dia().data + '|' + r.rota], doOutro = res && res.quem !== quem;
    let ps = r.paradas; if (ordena) { const l = ed.lista.slice(); ps = []; r.paradas.forEach((p) => { if (p.res && !ed.voltar.includes(p.id)) ps.push(p); else if (l.length) ps.push(copia(l.shift())); }); l.forEach((id) => ps.push(copia(id))); }
    const h = min(r.termino) - min(r.inicio), dur = r.termino ? `, total ${Math.floor(h / 60)}h${String(h % 60).padStart(2, '0')}` : '';
    return `<section class="ro"><div class="rh"><button class="rn" data-ac="abre" ${d} aria-expanded="${!!aberta}" aria-label="Recolher ou expandir a Rota ${esc(r.rota)}"><b>${esc(r.rota)}</b><span>${aberta ? '▾' : '▸'}</span></button>
      <div style="flex:1 1 200px"><b style="font-size:16px">${equipe(r)}</b><div class="s">${r.quebrou ? 'Carro quebrado. ' : ''}${r.inicio ? 'Início ' + esc(r.inicio) + '. ' : 'Início não informado. '}${n} de ${uteis.length} informadas. ${r.termino ? 'Término ' + esc(r.termino) + dur + '.' : n < uteis.length && r.fim ? 'Volta à sede por volta de ' + esc(r.fim) + '.' : ''}</div></div>
      ${livre ? `<div class="fx">${uteis.some((p) => !p.res || (p.res.r === 'nao' && !p.res.adiada)) ? btn('sec', 'ordem', 'Reordenar', d) : ''}${pend(r).some((p) => !p.sede) ? btn('ter', 'quebra', 'Carro quebrou', d) : ''}${btn('ter', 'hora', 'Início e término', d)}${btn('ter', 'acesso', 'Enviar acesso', d)}</div>` : ''}${doOutro ? `<span class="tg no">${esc(res.quem)} está alterando</span>` : ''}</div>
      ${meu && ident ? formIdent() : ''}${msgs.length && msgR === r.rota ? mensagens() : ''}${ed && ed.rota === r.rota && ed.tipo === 'hora' ? formHora() : ''}${ed && ed.rota === r.rota && ed.tipo === 'quebra' ? formQuebra(r) : ''}
      ${aberta ? ps.map((p, i) => linha(r, p, i + 1, ordena ? ed.lista.indexOf(p.id) : 0, ordena ? ed.lista.length : 0)).join('') : ''}
      ${ordena ? `<div class="cx" style="margin:0;border-radius:0"><div>${esc(efeito(r, ed.lista))}</div>${alerta({ [r.rota]: ed.lista })}${falhaTxt()}${acoes('sOrdem', ed.lista.join() === pend(r).map((p) => p.id).join())}</div>` : ''}</section>`;
  }
  const copia = (id) => { const p = Object.assign({}, achar(id).p); p.res = null; return p; };
  function mensagens() {
    return `<div class="cx">${msgs.map((m, i) => `<div><b>${esc(m.t)}</b><div class="tx" style="margin:8px 0">${esc(m.txt)}</div><div class="fx"><a class="wp" href="https://wa.me/?text=${encodeURIComponent(m.txt)}" target="_blank" rel="noopener">Abrir WhatsApp</a>${btn('sec', 'copiar', 'Copiar mensagem', `data-i="${i}"`)}</div></div>`).join('')}<div>${btn('lnk', 'fechaMsg', 'Fechar')}</div></div>`;
  }
  function recado(n) {
    const r = rota(n); return { t: `Mensagem para a Rota ${n}`, txt: `*Rota ${n}. Nova ordem:*\n` + r.paradas.filter((p) => !p.res).map((p) => p.sede ? `${p.num}. Parada na sede` : `${p.num}. ${p.op}${p.pedido ? ' #' + p.pedido : ''}, ${titulo(p)} (${p.local})${zero(p.evento) ? '' : ', evento ' + p.evento}${p.pedido ? `\n    ${[p.empresa, zero(p.vendedor) ? '' : 'vendedor ' + p.vendedor].filter((v) => !zero(v)).join(', ')}` : ''}`).join('\n') };
  }

  // ---------- Telas ----------
  function tela() {
    if (!D) return '<div class="empty">O Apps Script de teste ainda não tem o arquivo Equipe.gs. Siga o passo a passo de instalação.</div>';
    const d = dia(); if (!d.rotas.length && !d.fila.length) return `<div class="empty"><div class="big">∅</div>Sem rotas para ${DIAS_FULL[estado.dia]}.</div>`;
    const ruins = []; d.rotas.forEach((r) => pend(r).forEach((p) => { if (risco(p, p.prev)) ruins.push(`${titulo(p)} (Rota ${r.rota}, chega ${p.prev}, evento ${p.evento})`); }));
    const dec = []; d.rotas.forEach((r) => r.paradas.forEach((p) => { if (p.res && p.res.r === 'nao' && !p.res.adiada) dec.push({ id: p.id, n: titulo(p), t: `${p.op}, Rota ${r.rota}. ${p.res.motivo ? 'Motivo: ' + p.res.motivo + '. ' : ''}Informado por ${p.res.por}.` }); }));
    d.fila.forEach((f) => dec.push({ id: f.id, n: f.cliente, t: `${f.op}, veio de ${f.deData.slice(0, 5)}. Falta escolher a rota.` }));
    const adi = ed && ed.tipo === 'adiar', ia = ident && ident.tipo === 'adiar', todas = d.rotas.some((r) => !fech[estado.dia + r.rota]);
    const foram = D.adiadas.filter((a) => a.deData === d.data), log = D.log.filter((l) => l.Data === d.data);
    return `<div class="ac"><div class="day-meta"><span class="title">${tituloDia(estado.dia)}</span><span class="count">${d.rotas.length} rotas</span></div>
      ${ruins.length ? `<div class="al">Chega com menos de 1h antes do evento: ${esc(ruins.join('; '))}.</div>` : ''}${erro && !ed && !ident ? `<div class="al">${esc(erro)}</div>` : ''}
      <div class="fx" style="justify-content:space-between;margin-bottom:12px"><span>${quem ? `Alterando como <b>${esc(quem)}</b>. ${btn('lnk', 'trocar', 'Trocar pessoa')}` : ''}</span>${btn('lnk', 'todas', todas ? 'Recolher todas' : 'Expandir todas')}</div>
      ${dec.length || adi || ia ? `<section class="ro" style="border:2px solid var(--amber);padding:14px;display:flex;flex-direction:column;gap:11px"><h2 style="margin:0">Para decidir</h2>${dec.map((x) => `<div class="fx"><div class="in"><b>${esc(x.n)}</b><span class="s">${esc(x.t)}</span></div>${!ident && !adi ? btn('sec', 'adiar', 'Resolver', `data-i="${esc(x.id)}"`) : ''}</div>`).join('')}${ia ? formIdent().replace('class="cx"', 'class="cx" style="margin:0"') : ''}${adi ? formAdiar() : ''}</section>` : ''}
      ${d.rotas.map(cartao).join('')}
      ${foram.length ? `<h2>Adiadas</h2>${foram.map((a) => `<div class="lg"><b>${esc(a.cliente)}</b> foi para ${esc(a.paraData.slice(0, 5))}${a.paraRota ? ', Rota ' + esc(a.paraRota) : ', rota a definir'}. Motivo: ${esc(a.motivo)}.</div>`).join('')}<br>` : ''}
      <h2>Alterações do dia</h2>${log.length ? log.map((l) => `<div class="lg fx"><span style="flex:1 1 260px"><span class="mo">${esc(l.Quando.slice(0, 5) + ' ' + l.Quando.slice(11))}</span> <b>${esc(l.Quem)}</b> ${esc(l.Texto)}${l.Ciente && l.Ciente !== l.Quem ? ` <span class="s">(${esc(l.Ciente)} ciente)</span>` : ''}</span>${l.Ciente ? '' : btn('sec', 'ciente', 'Plantonista ciente', `data-i="${esc(l.Id)}"`)}</div>`).join('') : '<div class="s">Nenhuma alteração ainda. Cada mudança fica registrada com nome e horário.</div>'}</div>`;
  }
  function telaHist() {
    if (!hist) { if (!histErro) carregarHist(); return histErro ? `<div class="ac"><div class="al">${esc(histErro)}</div></div>` : '<div class="empty">Carregando o histórico...</div>'; }
    return `<div class="ac"><label>Buscar pedido, cliente, vendedor ou equipe<input id="ac-busca" type="search" value="${esc(busca)}"></label><div class="s" style="margin:8px 0 12px">Últimos ${hist.dias} dias. Limpar o painel não apaga o histórico.</div><div id="ac-hist">${listaHist()}</div></div>`;
  }
  function listaHist() {
    const t = busca.trim().toLowerCase(), l = hist.linhas.filter((h) => !t || Object.values(h).join(' ').toLowerCase().includes(t));
    return (l.slice(0, 200).map((h) => `<div class="ro fx" style="padding:11px 13px;margin-bottom:8px"><span class="mo">${esc(h.Data.slice(0, 5))}</span><span class="mo">${esc(h.Pedido)}</span>${op({ op: h.Operacao })}<div class="in"><b>${esc(h.Cliente)}</b><span class="s">${[h.Empresa, h.Vendedor].filter((v) => !zero(v)).map(esc).join(', ')}. Rota ${esc(h.Rota)}. ${h.Resultado === 'ok' ? 'Concluída' : h.Adiada ? 'Adiada para ' + esc(h.Adiada.slice(0, 5)) : 'Não feita'}${h.Quando ? ' às ' + esc(h.Quando.slice(11)) : ''}, por ${esc(h.Por)}.${h.Motivo ? ' ' + esc(h.Motivo) + '.' : ''}</span></div>${h.Foto ? btn('sec', 'foto', 'Ver foto', `data-i="${esc(h.Foto)}"`) : '<span class="tg">Sem foto</span>'}</div>`).join('') || '<div class="empty">Nada encontrado.</div>') + (l.length > 200 ? '<div class="s">Mostrando os 200 mais recentes. Use a busca para achar os outros.</div>' : '');
  }
  async function carregarHist() {
    try { const r = await fetch(APPS_URL + '?acao=historico&t=' + Date.now()).then((x) => x.json()); if (!r.linhas) throw 0; hist = r; histErro = ''; } catch (_) { histErro = 'Não consegui carregar o histórico. Verifique a internet e abra a aba de novo.'; }
    if (estado.view === 'hist') render();
  }
  async function verFoto(id) {
    const v = document.createElement('div'); v.className = 'ac-foto'; v.innerHTML = '<div>Carregando a foto...</div><button>Fechar</button>'; v.onclick = () => v.remove(); document.body.appendChild(v);
    try { const r = await fetch(APPS_URL + '?acao=foto&id=' + encodeURIComponent(id)).then((x) => x.json()); if (!r.ok || !/^data:image\/jpeg;base64,/.test(r.foto)) throw r; const im = new Image(); im.alt = 'Foto da parada'; im.src = r.foto; v.firstChild.replaceWith(im); } catch (e) { v.firstChild.textContent = (e && e.mensagem) || 'Não consegui carregar a foto.'; }
  }

  // ---------- Acoes ----------
  function comeca(tipo, x) {
    erro = ''; sim = null; msgs = []; ident = null;
    if (tipo === 'ordem') ed = { tipo, rota: x.rota, lista: pend(rota(x.rota)).map((p) => p.id), voltar: [] };
    if (tipo === 'hora') { const r = rota(x.rota); ed = { tipo, rota: x.rota, ini: r.inicio, fim: r.termino }; }
    if (tipo === 'fechar') ed = { tipo, rota: achar(x.id).r.rota, id: x.id, r: 'ok', mot: '', txt: '' };
    if (tipo === 'adiar') { const fila = !achar(x.id).r; ed = { tipo, id: x.id, para: fila ? estado.dia : proximos()[0].s, rota: '', pos: 0 }; }
    if (tipo === 'quebra') sugerir(x.rota);
    if (tipo === 'ordem' || tipo === 'quebra') reservar(x.rota);
    if (tipo === 'reabrir') { ed = null; gravar({ acao: 'ac_reabrir', id: x.id }); return; }
    if (tipo === 'acesso') { ed = null; acesso(x.rota); return; }
    if (tipo === 'ciente') { ed = null; gravar({ acao: 'ac_ciente', id: x.id }); return; }
    render();
  }
  const pede = (tipo, x) => { erro = ''; if (quem) return comeca(tipo, x); ident = Object.assign({ tipo }, x); ed = null; msgs = []; if (x.id && tipo !== 'adiar' && tipo !== 'ciente') ident.rota = achar(x.id).r.rota; if (tipo === 'ciente') { ident.rota = (dia().rotas[0] || {}).rota; } render(); const c = document.getElementById('ac-pin'); if (c) { c.scrollIntoView({ block: 'center' }); c.focus(); } };

  function sugerir(n) {
    const r = rota(n), todas = dia().rotas.filter((o) => o.rota !== r.rota && !o.quebrou), listas = {}, dest = {}, abertas = todas.filter((o) => !o.termino), alvo = abertas.length ? abertas : todas;
    todas.forEach((o) => { listas[o.rota] = pend(o).map((p) => p.id); });
    pend(r).forEach((p) => {
      let m = null; alvo.forEach((o) => { const l = listas[o.rota], perto = (id) => { const q = achar(id).p; return !zero(p.local) && q.local === p.local ? 2 : !zero(p.regiao) && q.regiao === p.regiao ? 1 : 0; }; let g = 0, k = l.length; l.forEach((id, i) => { const v = perto(id); if (v && v >= g) { g = v; k = i + 1; } }); const nota = g * 2 - l.length; if (!m || nota > m.nota) m = { nota, o, k }; });
      if (m) { dest[p.id] = m.o.rota; listas[m.o.rota].splice(m.k, 0, p.id); } else dest[p.id] = '';
    });
    ed = { tipo: 'quebra', rota: r.rota, listas, dest }; simQuebra();
  }
  function simQuebra() { const l = {}; dia().rotas.forEach((o) => { if (ed.listas[o.rota] && ed.listas[o.rota].length !== pend(o).length) l[o.rota] = ed.listas[o.rota]; }); if (Object.keys(l).length) pedirSim(l); }
  function simAdiar() { const t = destino(); sim = null; if (t.mesmo && t.r) pedirSim({ [t.r.rota]: t.nova }); }

  async function reservar(n) {
    try { const r = await enviarServidor({ acao: 'ac_reservar', pin, quem, dia: estado.dia, rota: n }); if (!r.ok) { ed = null; erro = r.mensagem; render(); } } catch (_) {}
  }
  const pdia = () => estado.dia;
  async function gravar(corpo, fim) {
    if (ocupado) return; ocupado = true; erro = ''; render(); const d = pdia();
    try {
      const r = await enviarServidor(Object.assign({ pin, quem, dia: d }, corpo));
      if (r.ok) { ed = null; sim = null; hist = null; receberTudo(r); if (fim) fim(r); }
      else { erro = r.mensagem || 'Não consegui salvar.'; if (r.codigo === 'PIN') { quem = pin = ''; } if (r.codigo === 'MUDOU') { ed = null; await atualizar(true); } }
    } catch (_) { erro = 'Não consegui salvar. Verifique a internet e tente de novo.'; }
    ocupado = false; render();
  }
  function receberTudo(r) { if (r.acomp) D = r.acomp; if (r.rotas) reconstruir(r.rotas, r.status); }
  async function acesso(n) {
    ocupado = true; render();
    try { const r = await enviarServidor({ acao: 'ac_acesso', pin, quem, dia: estado.dia, rota: n }); if (r.ok) { msgR = n; msgs = [{ t: `Acesso da Rota ${n}`, txt: `*Rota ${n}, ${DIAS_FULL[estado.dia].toLowerCase()} ${r.data.slice(0, 5)}*\nAbra o link para ver as paradas e dar baixa:\n${new URL('equipe/', location.href.split('#')[0])}#${r.codigo}\nO link vale só para esta rota.` }]; } else erro = r.mensagem; } catch (_) { erro = 'Não consegui gerar o acesso. Verifique a internet.'; }
    ocupado = false; render();
  }
  async function atualizar(quieto) {
    try { const t = await lerServidor(); const antes = JSON.stringify(STATUS_MAP) + ULTIMA_ATUALIZACAO; D = t.acomp || null; reconstruir(t.rotas, t.status, t); if (!ed && !ident && estado.view === 'acomp') render(); if (estado.view === 'rotas' && antes !== JSON.stringify(STATUS_MAP) + ULTIMA_ATUALIZACAO && !document.querySelector('.eqm-back.on')) redesenharRotas(); } catch (_) { if (!quieto) { erro = 'Sem internet. Mostrando os dados de antes.'; render(); } }
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ac]'); if (!b) return; const a = b.dataset.ac, i = b.dataset.i, n = b.dataset.r;
    if (a === 'ped') return openPedidoModal(i); if (a === 'foto') return verFoto(i);
    if (a === 'abre') { const k = estado.dia + n; fech[k] = !fech[k]; } if (a === 'todas') { const f = dia().rotas.some((r) => !fech[estado.dia + r.rota]); dia().rotas.forEach((r) => { fech[estado.dia + r.rota] = f; }); }
    if (['ordem', 'quebra', 'hora', 'acesso'].includes(a)) return pede(a, { rota: n }); if (['fechar', 'reabrir', 'adiar', 'ciente'].includes(a)) return pede(a, { id: i });
    if (a === 'trocar') { quem = pin = ''; ed = null; } if (a === 'fechaMsg') msgs = [];
    if (a === 'cancelar') { if (ed && (ed.tipo === 'ordem' || ed.tipo === 'quebra')) enviarServidor({ acao: 'ac_liberar', pin, quem, dia: estado.dia }).catch(() => {}); ed = ident = sim = null; erro = ''; }
    if (a === 'copiar') { try { await navigator.clipboard.writeText(msgs[i].txt); b.textContent = 'Copiada'; } catch (_) { b.textContent = 'Selecione o texto e copie'; } return; }
    if (a === 'entrar') {
      const p = document.getElementById('ac-pin').value.trim(), nm = pedeNome ? document.getElementById('ac-nome').value.trim() : ''; ocupado = true; b.disabled = true; let r = null;
      try { r = await enviarServidor({ acao: 'ac_entrar', pin: p, quem: nm }); } catch (_) {} ocupado = false;
      if (r && r.ok) { quem = r.quem; pin = p; const x = ident; return comeca(x.tipo, x); } if (r && r.codigo === 'NOME') pedeNome = true; erro = r ? r.mensagem : 'Sem internet. Tente de novo.';
    }
    if (a === 'sobe' || a === 'desce') { const l = ed.lista, k = l.indexOf(i), z = k + (a === 'sobe' ? -1 : 1); l.splice(k, 1); l.splice(z, 0, i); pedirSim({ [ed.rota]: l }); }
    if (a === 'volta') { ed.voltar.push(i); ed.lista.push(i); pedirSim({ [ed.rota]: ed.lista }); }
    if (a === 'sOrdem') { const m = ed.rota; return gravar({ acao: 'ac_ordem', rota: m, ordem: ed.lista, voltar: ed.voltar }, () => { msgR = m; msgs = [recado(m)]; }); }
    if (a === 'sQuebra') { const m = ed.rota; return gravar({ acao: 'ac_quebra', rota: m, listas: ed.listas, adiar: Object.keys(ed.dest).filter((k) => !ed.dest[k]) }, (r) => { msgR = m; msgs = r.mudaram.map(recado); }); }
    if (a === 'sAdiar') { const t = destino(); return gravar({ acao: 'ac_adiar', id: ed.id, para: ed.para, rota: ed.rota, pos: t.pos }, () => { if (t.mesmo) { msgR = t.r.rota; msgs = [recado(t.r.rota)]; } }); }
    if (a === 'sFechar') return gravar({ acao: 'ac_fechar', id: ed.id, r: ed.r, motivo: ed.r === 'nao' && ed.mot !== 'Outro motivo' ? ed.mot : ed.txt });
    if (a === 'sHora') { if (ed.fim && ed.fim <= ed.ini) { erro = 'O término precisa ser depois do início.'; return render(); } return gravar({ acao: 'ac_hora', rota: ed.rota, inicio: ed.ini, termino: ed.fim }); }
    render();
  });
  document.addEventListener('change', (e) => {
    const c = e.target.dataset && e.target.dataset.ch, v = e.target.value, i = e.target.dataset && e.target.dataset.i; if (!c || !ed) return;
    if (c === 'fr') ed.r = v; if (c === 'fm') ed.mot = v;
    if (c === 'ad') { ed.para = v; ed.pos = 0; ed.rota = v === 'HOJE' ? achar(ed.id).r.rota : ''; simAdiar(); } if (c === 'ar') { ed.rota = v; ed.pos = 0; simAdiar(); } if (c === 'ap') { ed.pos = +v; simAdiar(); }
    if (c === 'qr' || c === 'qp') { const tira = () => Object.keys(ed.listas).forEach((k) => { ed.listas[k] = ed.listas[k].filter((x) => x !== i); }); tira(); if (c === 'qr') { ed.dest[i] = v; if (v) ed.listas[v].push(i); } else ed.listas[ed.dest[i]].splice(+v, 0, i); sim = null; simQuebra(); }
    render();
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.in, v = e.target.value; if (k && ed) { if (k === 'ft') ed.txt = v; if (k === 'hi') ed.ini = v; if (k === 'hf') ed.fim = v; }
    if (e.target.id === 'ac-busca') { busca = v; document.getElementById('ac-hist').innerHTML = listaHist(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ac-pin') document.querySelector('[data-ac="entrar"]').click(); });
  setInterval(() => { if ((estado.view === 'acomp' || estado.view === 'rotas') && !document.hidden && !ed && !ident && !ocupado) atualizar(true); }, 60000);

  // O check da aba Rotas so espelha o Acompanhamento: aqui o mapa de status e
  // refeito a partir das baixas, para as duas abas nunca divergirem.
  function refletir(mapa) {
    if (!D) return;
    Object.values(D.dias).forEach((d) => d.rotas.forEach((r) => r.paradas.forEach((p) => {
      if (!p.pedido || !p.op) return; const k = d.dia + '|' + p.pedido + '|' + p.op;
      if (p.res && (p.res.r === 'ok' || p.res.r === 'nao')) mapa[k] = p.res.r; else delete mapa[k];
    })));
  }
  // Redesenha a aba Rotas sem fechar o que a pessoa tinha aberto.
  function redesenharRotas() {
    const ab = [...document.querySelectorAll('.rota:not(.collapsed)')].map((e) => e.id), det = [...document.querySelectorAll('.det-panel.open')].map((e) => e.id), q = document.querySelector('.q-wrap'), x = q ? q.scrollLeft : 0;
    render(); ab.forEach((i) => { const e = document.getElementById(i); if (e) e.classList.remove('collapsed'); }); det.forEach((i) => { if (document.getElementById(i)) toggleDet(i); });
    const n = document.querySelector('.q-wrap'); if (n) n.scrollLeft = x;
  }

  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  return { tela, telaHist, receber(a) { D = a || null; }, refletir, entrou(v) { ed = ident = null; msgs = []; erro = ''; if ((v === 'acomp' || v === 'rotas') && DADOS) atualizar(true); if (v === 'hist') { hist = null; histErro = ''; } }, mudouDia() { ed = ident = sim = null; msgs = []; erro = ''; }, ocupado: () => !!ed };
})();
