/* =====================================================================
   ACOMPANHAMENTO e HISTORICO do painel de teste.
   Carregado antes do script principal do index.html; usa dele: estado,
   DADOS, DETALHES, render, esc, opClass, openPedidoModal, PED_REG,
   lerServidor, enviarServidor, APPS_URL, DIAS_FULL, vazios em zero().
   ===================================================================== */
const AC = (() => {
  const motivosDe = (p) => ['Cliente ausente', 'Evento ainda não terminou', ...(p.op === 'RECOLHA' ? ['Diária Extra'] : []), 'Local fechado', 'Acesso não liberado', 'Outro motivo'];
  const COR = { MONTAGEM: 'var(--bar-montagem)', RECOLHA: 'var(--bar-recolha)', ENTREGA: 'var(--bar-entrega)', RECARREGAR: 'var(--bar-recarregar)', OUTRO: 'var(--bar-outro)' };
  let D = null, quem = '', ed = null, msgs = [], msgR = '', erro = '', ocupado = false, abertas = {}, sim = null, simT = 0, simN = 0;
  let hist = null, busca = '', histErro = '';

  const CSS = `
  .ac{font-size:14px;line-height:1.4}.ac select,.ac input{font:600 14px 'IBM Plex Sans',sans-serif;min-height:40px;border-radius:9px;color:var(--ink)}.ac button{cursor:pointer;color:var(--ink)}.ac button:disabled{opacity:.4;cursor:default}
  .ac .bt{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:0 11px;border-radius:9px;border:1px solid var(--line-strong);background:var(--card);font:600 12.5px 'IBM Plex Sans',sans-serif;white-space:nowrap;text-decoration:none;color:var(--ink);transition:border-color .15s,background .15s}
  .ac .bt svg,.ac .tb svg{width:14px;height:14px;flex:none;color:var(--amber-deep)}.ac .bt:not(:disabled):hover{border-color:var(--amber);background:#FFF8EC}.ac .bt.g{min-height:38px;padding:0 16px;font-size:13.5px}
  .ac .bt.p{background:var(--amber-deep);border-color:var(--amber-deep);color:#fff}.ac .bt.p svg{color:#fff}.ac .bt.p:not(:disabled):hover{background:#7D4808;border-color:#7D4808}.ac .bt.w{background:#177A3E;border-color:#177A3E;color:#fff}.ac .bt.w svg{color:#fff}.ac .bt.q{background:none;border-color:transparent;color:var(--amber-deep)}.ac .bt.i{width:32px;padding:0}
  .ac .tb{display:inline-flex;flex-wrap:wrap;background:var(--paper-2);border-radius:11px;padding:3px;gap:2px}.ac .tb button{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:1 0 auto;min-height:32px;border:0;background:none;border-radius:9px;padding:0 11px;font:600 12.5px 'IBM Plex Sans',sans-serif}.ac .tb button:hover{background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.1)}
  @media(pointer:coarse){.ac .bt,.ac .tb button{min-height:40px}.ac .bt.i{width:40px}}
  .ac select,.ac input{background:var(--card);border:1px solid #A89A82;padding:0 11px;width:100%;margin-top:5px;font-size:16px}
  .ac label{font-weight:600;font-size:13px;flex:1 1 170px}.ac .fx{display:flex;flex-wrap:wrap;gap:9px;align-items:center}.ac .cx{background:var(--paper-2);border-radius:12px;padding:13px;margin:0 14px 14px;display:flex;flex-direction:column;gap:11px}
  .ac .al{background:#FBE3DF;color:#8E2417;border-radius:10px;padding:10px 12px;font-weight:600;margin-bottom:12px}.ac .cx .al{margin:0}.ac .bom{background:#DDEED6;color:#24551F;border-radius:10px;padding:10px 12px;font-weight:600;margin-bottom:12px}
  .ac .ro{background:var(--card);border:1px solid var(--line-strong);border-radius:16px;overflow:hidden;margin-bottom:14px}.ac .rh{padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px 12px;align-items:center}
  .ac .rn{background:none;border:0;padding:0;display:flex;gap:7px;align-items:center}.ac .rn b{width:38px;height:38px;border-radius:10px;background:var(--ink);color:var(--paper);display:grid;place-items:center;font-size:18px}
  .ac .li{border-top:1px solid var(--line);border-left:10px solid var(--c);padding:8px 11px;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.ac .di{display:flex;flex-direction:column;gap:5px;align-items:stretch;text-align:center;flex:none;width:128px}.ac .di .bt{width:100%}.ac .li.f{background:#F6F1E8}
  .ac .nu{width:26px;height:26px;border-radius:50%;background:var(--ink);color:var(--paper);display:grid;place-items:center;font-weight:700;font-size:13px;flex:none}.ac .in{flex:1 1 190px;min-width:0}.ac .in>b{display:block;font-size:15px;overflow-wrap:anywhere}
  .ac .hs{display:flex;gap:10px;flex:none}.ac .hs div{min-width:50px}.ac .hs span,.ac .s{color:#5F564A;font-size:12.5px}.ac .hs span{display:block}.ac .mo{font-family:'IBM Plex Mono',monospace;font-weight:600}
  .ac .hd{display:flex;flex-wrap:wrap;gap:5px 8px;align-items:center;margin-bottom:3px}.ac .dd{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px 10px;max-width:420px;margin-top:5px;font-size:12px;line-height:1.3}.ac .dd div{overflow-wrap:break-word}.ac .dd span{display:block;color:#5F564A;font-size:11px}.ac .av2{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
  .ac .bk{flex:1 1 0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr) 128px;grid-template-rows:auto auto auto 1fr;gap:4px 12px}.ac .bk>.hd{margin:0}.ac .bk>.tg{align-self:start;text-align:center}.ac .bk>.nm{grid-column:1/-1;font-size:15px;line-height:1.3;overflow-wrap:anywhere}.ac .bk>.ex,.ac .bk>.mid{grid-column:1;min-width:0}.ac .bk>.di{grid-column:2;grid-row:3/span 2;width:auto;margin-top:3px}
  .ac .mid{display:flex;gap:6px 16px;align-items:flex-start;margin-top:3px}.ac .mid .dd{flex:1 1 0;min-width:0;margin:0}.ac .mid .hs{display:grid;grid-template-columns:46px 52px 60px minmax(38px,auto);gap:0 8px;font-size:12.5px;line-height:1.3}.ac .mid .hs.d2{grid-template-columns:46px minmax(38px,auto)}.ac .mid .hs div{min-width:0}.ac .mid .hs span{font-size:11px}.ac .mid .hs b{white-space:nowrap}.ac .mid .hs .fo{font-size:14px;line-height:16px}
  .ac .tg.dz{background:#E3DDF5;color:#46308A}.ac .tg.pe{background:#FBF0BF;color:#5C4A00}.ac .tg.nf{background:#FBE3DF;color:#8E2417}.ac .tg.pg{background:#F9D79F;color:#5E3A06}.ac .lac{font-size:12.5px;margin-top:5px}.ac .lac div{margin-top:2px;color:#5F564A}
  .ac .ig{display:flex;flex-wrap:wrap;gap:9px}.ac .ig .bt{flex:0 1 150px;min-height:38px;font-size:13.5px}.ac .ctl{font-size:13.5px;margin-bottom:9px}.ac .ctl b{font-size:15px;white-space:nowrap}.ac .tx.ob{font-size:12px;line-height:1.45;padding:9px 11px}
  .ac .enf{gap:9px}.ac .enf .fx{gap:8px;align-items:flex-end}.ac .enf label,.ac .enf .gr>span{font-size:11.5px;font-weight:600}.ac .enf input,.ac .enf select{font-size:13px;font-weight:500;min-height:32px;padding:0 8px;margin-top:3px;border-radius:7px}
  .ac .gr{display:grid;gap:5px 7px;align-items:center}.ac .gr input,.ac .gr select{margin:0;min-width:0}.ac .gr>i{font-size:12px;color:#5F564A;font-style:normal}.ac .gr.pr{grid-template-columns:52px minmax(0,2fr) minmax(0,1fr) 32px}.ac .gr.ch{grid-template-columns:minmax(0,2fr) minmax(0,1fr) 32px;max-width:480px}.ac .gr.be{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);max-width:480px}
  @media(pointer:coarse){.ac .enf input,.ac .enf select{font-size:16px;min-height:38px}}@media(max-width:600px){.ac .gr.pr{grid-template-columns:52px minmax(0,1fr) 40px}.ac .gr.pr>span:nth-child(-n+4){display:none}.ac .gr.pr>:nth-child(4n+3){grid-column:1/3}.ac .gr.pr>span:nth-child(4n+3){display:none}.ac .gr.pr>:nth-child(4n+4){grid-column:3}}.ac .cx h3{font-size:14px;margin:4px 0 0}
  .ac .tg{font-size:12px;font-weight:700;padding:4px 8px;border-radius:7px;white-space:nowrap;background:#EFE9DD;color:#4F463A}.ac .tg.ok{background:#DDEED6;color:#24551F}.ac .tg.no{background:#F9D79F;color:#5E3A06}.ac .tg.ru{background:#FBE3DF;color:#8E2417}
  .ac .pq{font-size:12.5px;color:#5F564A;margin-top:2px}.ac h2{font-family:'Bricolage Grotesque',sans-serif;font-size:19px;margin:0 0 8px}
  .ac .tx{white-space:pre-wrap;background:var(--card);border-radius:10px;padding:11px;overflow-wrap:anywhere}.ac .lg{border-top:1px solid var(--line-strong);padding:8px 0}
  .acq{position:fixed;inset:0;z-index:45;background:var(--paper);display:flex;flex-direction:column}.acq .qt{padding:12px 16px 10px;border-bottom:1px solid var(--line-strong);display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.acq .qt h2{margin:0;flex:1 1 260px}
  .acq .qs{flex:1;min-height:0;display:flex;gap:12px;overflow-x:auto;padding:12px 16px;overscroll-behavior:contain;scroll-snap-type:x proximity}.acq .co{flex:1 0 212px;max-width:340px;display:flex;flex-direction:column;background:var(--paper-2);border-radius:14px;min-height:0;scroll-snap-align:start;scroll-margin-left:16px;border:2px solid transparent}.acq .co.or{background:#FBF0DC;border-color:#E7C58D}.acq .co.sobre{border-color:var(--amber)}
  .acq .ch{padding:10px 12px;display:flex;gap:9px;align-items:center;border-bottom:1px solid var(--line-strong)}.acq .ch>b{width:32px;height:32px;border-radius:9px;background:var(--ink);color:var(--paper);display:grid;place-items:center;flex:none}.acq .cl{flex:1;overflow-y:auto;padding:9px;display:flex;flex-direction:column;gap:7px;overscroll-behavior:contain}
  .acq .ca{background:var(--card);border:1px solid var(--line);border-left:6px solid var(--c);border-radius:10px;padding:8px 10px;font-size:13px}.acq .ca[draggable=true]{cursor:grab}.acq .ca.mv{background:#FFF3DC;border-color:var(--amber);border-left-color:var(--c)}.acq .ca.dr{opacity:.4}.acq .ca>b{display:block;font-size:14px;line-height:1.25;overflow-wrap:anywhere}.acq .ca .op{font-size:10.5px}
  .acq .pf{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px;align-items:center}.acq .pf .s{flex:1 1 100%}.acq .pf .bt{padding:0 10px}.acq .qf{border-top:1px solid var(--line-strong);padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;background:var(--card)}.acq .qf .al{margin:0;flex:1 1 100%;max-height:18vh;overflow:auto}.acq .li2{border-top:1px solid var(--line-strong);padding:8px 12px;font-size:12.5px}
  .acq select.qd{width:auto;flex:0 0 auto;min-height:0;height:38px;padding:0 8px 0 11px;font-size:12.5px;font-weight:600;border:1px solid var(--line-strong);border-radius:10px;background:var(--card)}
  @media(max-width:700px){.acq .co{flex:0 0 80vw}.ac .tb.so-ab{display:none}}
  @media(min-width:900px){.ac .mid .dd{flex:0 1 480px;max-width:480px}}
  @media(max-width:600px){.ac .bk{grid-template-columns:minmax(0,1fr) auto}.ac .bk>.mid,.ac .bk>.ex{grid-column:1/-1}.ac .mid{flex-direction:column}.ac .mid .dd{width:100%;flex:none}.ac .bk>.di{grid-column:1/-1!important;grid-row:auto!important}.ac .li .di{flex:1 1 100%;width:auto;flex-direction:row;flex-wrap:wrap;align-items:center;gap:7px}.ac .di .bt{width:auto;padding:0 10px}.ac .di .tg{margin-right:auto}}
  .acq .ca.fe{background:#F6F1E8}.acq .ca.fe>b{font-weight:600;color:#5F564A}
  .acq .ca.ex{border:1px dashed #A89A82;background:none;padding:6px 10px}.acq .sd{display:flex;gap:8px;align-items:center;min-height:32px;margin-bottom:5px;font-size:12.5px;cursor:pointer}.acq .sd input{width:18px;height:18px;min-height:0;margin:0;flex:none;accent-color:var(--amber-deep)}
  .ac .tg.tr svg{width:14px;height:14px;flex:none}.ac .tg.tr{display:inline-flex;align-items:center;gap:6px;border:0;background:#E3DDF5;color:#46308A;font:700 12px 'IBM Plex Sans',sans-serif;white-space:normal;text-align:left}.ac .tg.tr:hover{background:#D3C9F0}.ac .tg.tr.av1{background:#FBE3DF;color:#8E2417}.ac .tcv{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:9px 11px;margin-top:7px;font-size:13.5px}.ac .tg.tr.en{background:#F9D79F;color:#5E3A06}.ac .tg.tr.en:hover{background:#F3C779}.ac .tce{display:grid;gap:4px;margin-bottom:4px;overflow-wrap:anywhere}.ac .tct{display:flex;flex-wrap:wrap;gap:3px 16px;margin-bottom:3px}.ac .tcs .av{margin-top:9px}.ac .tcf{display:flex;flex-direction:column;gap:8px;padding-bottom:11px;border-bottom:1px solid var(--line-strong)}.ac .tcf .av:empty{display:none}.ac .tcg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) minmax(0,1fr) minmax(0,1.4fr) 32px;gap:8px;align-items:start}.ac .tcg.a{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.4fr) 32px;max-width:560px}.ac .tcg .bt.i{margin-top:19px;min-height:32px;height:32px;color:#8E2417}.ac .tcg .bt.i svg{color:#8E2417;width:16px;height:16px}.ac .tcf input:disabled{background:var(--paper-2);border-color:var(--line)}@media(max-width:600px){.ac .tcg,.ac .tcg.a{grid-template-columns:repeat(2,minmax(0,1fr))}.ac .tcg .bt.i{margin-top:0;grid-column:1/-1;justify-self:end}}
  .ac .hc{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:6px 18px;align-items:start;padding:11px 14px;margin-bottom:8px}.ac .hc .hd{margin-bottom:5px}.ac .hc .cl2>b{display:block;font-size:14.5px;line-height:1.3;overflow-wrap:anywhere}.ac .hc .dt{font-size:13px;min-width:0}.ac .hc .tcv{margin-top:0}.ac .hc .tcv+.tcv{margin-top:7px}.ac .hc .dt .bt{margin-top:7px}@media(max-width:600px){.ac .hc{grid-template-columns:minmax(0,1fr)}}.ac .tcf input:not([data-tr$=txt]){text-transform:uppercase}
  .ac .tg.ecx{background:var(--amber-deep);color:#fff;letter-spacing:.2px}
  .ac .cd{display:inline-block;margin-top:4px;white-space:normal}
  .ac textarea{font:400 14px/1.4 'IBM Plex Sans',sans-serif;width:100%;margin-top:5px;padding:10px;border:1px solid #A89A82;border-radius:9px;background:var(--card);color:var(--ink);resize:vertical}.ac .av{background:#F9E9C8;color:#5E3A06;border-radius:9px;padding:8px 11px;font-weight:600;font-size:13px}.ac .ls .li:first-child{border-top:0}.ac [hidden]{display:none!important}#ac-cont{margin-top:14px}
  .acq .ca .tg{display:inline-block;margin-top:3px}
  .ac-foto{position:fixed;inset:0;background:rgba(28,24,19,.8);z-index:60;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;padding:16px;color:#fff}.ac-foto .fs{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;overflow:auto;max-height:82vh}.ac-foto img{max-width:100%;max-height:80vh;border-radius:12px}.ac-foto .duas img{max-width:calc(50% - 6px)}@media(max-width:600px){.ac-foto .duas img{max-width:100%;max-height:39vh}}.ac-foto button{min-height:44px;padding:0 20px;border-radius:10px;border:0;font-weight:700}`;

  const min = (h) => { const m = /^\s*(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(h || ''); return m ? +m[1] * 60 + (+m[2] || 0) : null; };
  const dia = () => D && D.dias[estado.dia];
  const rota = (n) => dia().rotas.find((r) => r.rota === String(n));
  const pend = (r) => r.paradas.filter((p) => !p.res);
  const achar = (id) => { if (ed && ed.enc && id === ed.enc.id) return { r: null, p: ed.enc }; if (ed && ed.adi && id === ed.adi.id) return { r: null, p: ed.adi }; for (const r of dia().rotas) for (const p of r.paradas) if (p.id === id) return { r, p }; const f = dia().fila.find((x) => x.id === id); return f ? { r: null, p: f } : null; };
  const nome = (id) => { const a = achar(id); return a ? titulo(a.p) : id; };
  const titulo = (p) => p.sede ? 'Parada na sede' : zero(p.cliente) ? 'Sem nome' : p.cliente;
  const ordD = (d) => d ? d.split('/').reverse().join('') : '';
  // Encaixe com evento em outro dia (montagem na vespera): sem conta de atraso, e a hora mostra a data.
  const outroDia = (p) => !!(p.data && D && p.data !== dia().data);
  const evTxt = (p) => (outroDia(p) ? p.data.slice(0, 5) + ' ' : '') + p.evento;
  const diaTxt = (d) => { const k = Object.keys(D.dias).find((x) => D.dias[x].data === d); return k ? `${DIAS_FULL[k].toLowerCase()}, ${d.slice(0, 5)}` : d; };
  const risco = (p, eta) => { if (outroDia(p)) return false; const e = min(p.evento), t = min(eta); return e != null && t != null && t > e - 60; };
  const op = (p) => p.op ? `<span class="op ${opClass(p.op)}">${esc(p.op)}</span>` : '';
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`;
  const equipe = (r) => esc(r.motorista || 'Sem motorista') + (r.ajudante ? ' <span style="font-weight:500">/ ' + esc(r.ajudante) + '</span>' : '');
  const IC = { verTroca: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>', trTira: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', ordem: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>', quebra: '<path d="M3 16V8h10v8M13 11h4l4 3v2h-2M3 16h2M9 16h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>', hora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', acesso: '<path d="M22 3L11 14M22 3l-7 19-4-8-8-4z"/>',
    fechar: '<path d="M4 12l5 5L20 6"/>', reabrir: '<path d="M4 5v5h5M4.5 10a8 8 0 1 1-.5 4"/>', adiar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M10 15h5M13 13l2 2-2 2"/>', volta: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>', foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', sobe: '<path d="M6 15l6-6 6 6"/>', desce: '<path d="M6 9l6 6 6-6"/>', copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>', zap: '<path d="M4 20l1.5-4.5A8 8 0 1 1 9 19z"/>' };
  IC.reabrirRota = IC.reabrir; IC.quando = IC.hora; IC.fotoArq = IC.foto; IC.equipe = '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.8M17.5 14.4A6 6 0 0 1 21 20"/>'; IC.fone = '<path d="M5 3h4l2 5-2.5 1.7a12 12 0 0 0 5.8 5.8L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'; IC.tira = '<path d="M6 6l12 12M18 6L6 18"/>'; IC.encMaisCh = IC.encMais = IC.mais = '<path d="M12 5v14M5 12h14"/>';
  const ic = (n) => IC[n] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>` : '';
  // c: '' comum, 'p' principal, 'q' discreto, 'g' grande, 'i' so icone
  const btn = (c, a, t, x) => `<button class="bt ${c}" data-ac="${a}" ${x || ''}>${ic(a)}${t}</button>`;
  const acoes = (a, dis) => `<div class="fx">${btn('p g', a, ocupado ? 'Salvando...' : 'Salvar', dis || ocupado ? 'disabled' : '')}${btn('g', 'cancelar', 'Cancelar')}</div>`;

  // ---------- Pecas comuns a Acompanhamento e Encaixes ----------
  const nums = (s) => String(s || '').split(/[,;]/).map((v) => v.trim()).filter(Boolean);
  const dados3 = (p) => `<div class="dd">${[['Bairro', p.local], ['Empresa', p.empresa], ['Vendedor', p.vendedor]].filter((v) => !zero(v[1])).map((v) => `<div><span>${v[0]}</span>${esc(v[1])}</div>`).join('')}</div>`;
  const avisos = (p) => p.pgto || p.consig ? `<div class="av2">${p.pgto ? `<span class="tg pg">${esc(p.pgto)}</span>` : ''}${p.consig ? `<span class="tg pg">${p.res && p.res.r === 'ok' ? 'Barril consignado' : 'Conferir barril consignado'}</span>` : ''}</div>` : '';
  const dedic = (p) => p.ded ? `<span class="tg dz">${esc(p.ded)}</span>` : '';
  // O tamanho do barril vem na descricao do produto (10L, 20L, 30L, 50L). Lata, garrafa e growler nao tem.
  const tam = (b) => { const m = /\b(10|20|30|50)\s*(?:L|LTS?|LITROS)\b/i.exec(b.p || ''); return m ? +m[1] : +b.t || 0; };
  const desc = (b) => `${b.p || ''}${+b.t && !tam({ p: b.p }) ? ' ' + b.t + 'L' : ''}`.trim();
  const CHOPEIRAS = ['CHOPEIRA A GELO 1 VIA', 'CHOPEIRA A GELO 2 VIAS', 'CHOPEIRA ELÉTRICA 1 VIA 110V', 'CHOPEIRA ELÉTRICA 2 VIAS 110V', 'CHOPEIRA ELÉTRICA 1 VIA 220V', 'CHOPEIRA ELÉTRICA 2 VIAS 220V', 'CHOPEIRA ELÉTRICA 3 VIAS 220V'];
  // "Chopeira Elétrica 2 vias 110V" -> opcao da lista. Se faltar informacao e couber mais de uma, fica em branco.
  function tipoChop(t) {
    const x = semAcento(t), g = /GELO/.test(x), e = /ELETRICA/.test(x), v = (/(\d) VIA/.exec(x) || [])[1], w = (/(110|220)/.exec(x) || [])[1]; if (!g && !e) return '';
    const l = CHOPEIRAS.filter((c) => (g ? /GELO/ : /ELÉTRICA/).test(c) && (!v || c.includes(v + ' VIA')) && (!w || c.includes(w))); return l.length === 1 ? l[0] : '';
  }
  const chopsDe = (q) => !q ? [] : q.chops && q.chops.length ? q.chops : q.chop ? nums(q.chop).map((n) => ({ t: '', n })) : q.txt ? [{ t: q.txt, n: '' }] : [];
  // Encaixe: equipamentos digitados no painel, no formato do detalhe do pedido.
  const detEnc = (x) => x.eq || (x.barris && x.barris.length) ? { det: { chop: chopsDe(x.eq).flatMap((c) => (nums(c.n).length ? nums(c.n) : ['']).map((n) => ({ n, t: c.t }))), extr: nums(x.eq && x.eq.extr), cil: nums(x.eq && x.eq.cil).map((n) => ({ n })) }, nums: (x.barris || []).filter((b) => +b.t).flatMap((b) => { const n = nums(b.n); return Array.from({ length: Math.max(+b.q || 0, n.length) }, (_, i) => ({ produto: b.p, tam: b.t + 'L', num: n[i] || '' })); }) } : {};
  function linkPed(k, p, base, local) {                     // numero que abre o detalhe do pedido
    PED_REG[k] = Object.assign(base || { barris: [10, 20, 30, 50].map((t) => ({ tam: t + 'L', q: Number(p['B' + t]) || 0 })) }, { pedido: p.pedido, op: p.op, cliente: p.cliente, vendedor: p.vendedor, empresa: p.empresa, regiao: p.regiao, previo: p.previo, partir: p.partir, evento: zero(p.evento) ? '' : evTxt(p), endereco: p.endereco, id: p.id, local: local || null }, p.encaixe || local ? detEnc(p) : {});
    return `<button class="ped-eq" data-ac="ped" data-i="${esc(k)}">${esc(p.pedido || 'Sem número')} <span class="ped-eq-ic">▤</span></button>`;
  }

  // ---------- Troca de equipamento ----------
  // As trocas vem em cada parada e valem para o pedido inteiro (montagem e recolha).
  function doServidor(p) {                                  // a mesma parada, como veio do servidor (a aba Rotas nao traz trocas nem endereco)
    if (!D || !p) return null; const k = p.pedido || (/^@enc/.test(p.id || '') ? p.id.split('|')[0] : ''); if (!k || k === '0') return null;
    for (const d of Object.values(D.dias)) for (const r of d.rotas) for (const q of r.paradas) if (q.id.split('|')[0] === String(k)) return q;
    return null;
  }
  const trocasDe = (p) => p.trocas || (doServidor(p) || {}).trocas || [];
  const endDe = (p) => p.endR !== undefined ? p.endR : (doServidor(p) || {}).endR || null;
  // d: { chop, extr, cil } e nums (barris), no formato do detalhe do pedido.
  function comTrocas(p, d, ns) {
    const t = trocasDe(p); if (!t.length) return { d, nums: ns };
    const q = {}; [10, 20, 30, 50].forEach((b) => { q['B' + b] = p['B' + b] != null ? p['B' + b] : ((p.barris || []).find((x) => x.tam === b + 'L') || {}).q; });
    const l = TROCAS.aplicar((d.chop || []).map((c) => ({ cat: 'CHOPEIRA', n: c.n, d: c.t })).concat((d.extr || []).map((e) => ({ cat: 'EXTRATORA', n: e, d: '' })), (d.cil || []).map((c) => ({ cat: 'CILINDRO', n: c.n, d: c.cap })), (ns || []).map((b) => ({ cat: 'BARRIL', n: b.num, d: b.tam, produto: b.produto }))), t, q), de = (c) => l.filter((e) => e.cat === c);
    return { d: { chop: de('CHOPEIRA').map((e) => ({ n: e.n, t: e.d })), extr: de('EXTRATORA').map((e) => e.n), cil: de('CILINDRO').map((e) => ({ n: e.n, cap: e.d })) }, nums: de('BARRIL').map((e) => ({ num: e.n, tam: e.d, produto: e.produto })) };
  }
  // Equipamentos atuais de uma parada, com barris.
  function eqLista(p) {
    const e = p.encaixe ? detEnc(p) : {}, x = comTrocas(p, e.det || DETALHES[p.pedido] || {}, e.nums || barrisDoPedido(p.pedido)), d = x.d;
    return (d.chop || []).map((c) => ({ cat: 'CHOPEIRA', n: c.n, d: c.t })).concat((d.extr || []).map((n) => ({ cat: 'EXTRATORA', n, d: '' })), (d.cil || []).map((c) => ({ cat: 'CILINDRO', n: c.n, d: c.cap })), x.nums.length ? x.nums.map((b) => ({ cat: 'BARRIL', n: b.num, d: b.tam, produto: b.produto })) : TROCAS.quantos(p));
  }
  const proximas = (r, p) => r.paradas.slice(r.paradas.indexOf(p) + 1).filter((q) => !q.res && ['MONTAGEM', 'ENTREGA'].includes(q.op) && q.id.split('|')[0] !== p.id.split('|')[0]).map((q) => ({ pedido: q.pedido, cliente: q.cliente, equip: eqLista(q) }));
  const saiu = (t) => `<div class="tcv"><div class="tct"><b>${TROCAS.NOMES[t.tipo]}</b>${TROCAS.num(t.entra) ? `<span>Saiu <b class="mo">${esc(t.sai || 'sem número')}</b></span><span>Entrou <b class="mo">${esc(t.entra)}</b></span>` : `<span><b class="mo">${esc(t.sai || 'sem número')}</b></span><span class="tg nf">Avaria na recolha</span>`}</div>`;
  const quemTroca = (t) => `${esc(t.motivo)}. Por ${esc(t.quem)}${t.origem === 'painel' ? ' no Painel' : ' no app'}, ${esc(t.quando.slice(0, 5))} às ${esc(t.quando.slice(11))}.`;
  const qualBarril = (t) => t.tipo === 'BARRIL' && (t.desc || t.produto) ? esc([t.desc, t.produto].filter(Boolean).join(' ')) + '. ' : '';
  // Aberto de proposito: quem chama fecha a div (cabe o botao Desfazer).
  const cartaoEnd = (e) => `<div class="tcv"><div class="tce"><div><span class="s">De</span> ${esc(e.de)}</div><div><span class="s">Para</span> <b>${esc(e.para)}</b>${zero(e.compl) ? '' : `<br>${esc(e.compl)}`}</div></div><div class="s">Por ${esc(e.quem)} no Painel, ${esc(e.quando.slice(0, 5))} às ${esc(e.quando.slice(11))}.</div>`;
  const reapTxt = (t) => String(t.reap || '').split(',').filter(Boolean).map((k) => /^@/.test(k) ? 'Equipamento será reaproveitado em um encaixe sem número.' : `Equipamento será reaproveitado no pedido nº ${esc(k)}.`).join(' ');
  function trocasHtml(p, desfaz) {
    return endHtml(p, desfaz) + eqTrocasHtml(p, desfaz);
  }
  function endHtml(p, desfaz) {
    const e = endDe(p); if (!e) return '';
    return `<div class="ac tcs"><div class="eqm-eqt" style="margin-top:15px">Endereço da recolha</div>${cartaoEnd(e)}${p.endFora ? '<div class="tg ru" style="white-space:normal;margin-top:6px">A planilha trouxe outro endereço depois desta mudança e está valendo o da planilha. Confira e, se precisar, altere de novo.</div>' : ''}${desfaz ? `<div style="margin-top:8px">${btn('', 'endDesfaz', 'Desfazer', `data-i="${esc(e.id)}"`)}</div>` : ''}</div></div>`;
  }
  function eqTrocasHtml(p, desfaz) {
    const l = trocasDe(p); if (!l.length) return '';
    return `<div class="ac tcs"><div class="eqm-eqt" style="margin-top:15px">${l.every((t) => TROCAS.num(t.entra)) ? 'Trocas de equipamento' : l.some((t) => TROCAS.num(t.entra)) ? 'Trocas e avarias' : 'Avarias'}</div>${l.map((t) => `${saiu(t)}<div class="s">${qualBarril(t)}${quemTroca(t)}</div>${t.reap ? `<div class="tg no" style="white-space:normal;margin-top:6px">${reapTxt(t)}</div>` : ''}${desfaz ? `<div style="margin-top:8px">${btn('', 'trDesfaz', 'Desfazer', `data-i="${esc(t.id)}"`)}</div>` : ''}</div>`).join('')}${l.some((t) => t.tipo === 'BARRIL' && TROCAS.num(t.entra)) ? '<div class="av">Se o barril já estiver alocado no Beer Sales, corrija lá também.</div>' : ''}</div>`;
  }
  // Observacao em destaque na parada. A avaria so aparece na recolha, onde foi vista.
  function tagTrocas(p, i) {
    const t = (p.trocas || []).filter((x) => TROCAS.num(x.entra)).length, a = p.op === 'RECOLHA' ? (p.trocas || []).length - t : 0, b = (c, x) => `<button class="tg ${c}" data-ac="trocas" ${i} title="Ver detalhes" aria-label="${x}. Ver detalhes">${x}${ic('verTroca')}</button>`;
    const e = p.endR ? (p.endFora ? b('tr av1', 'Conferir endereço da recolha') : b('tr en', p.op === 'RECOLHA' ? 'End. alterado' : 'End. da recolha alterado')) : '';
    return e + (t ? b('tr', t > 1 ? `${t} equipamentos trocados` : 'Equipamento trocado') : '') + (a ? b('tr av1', a > 1 ? `${a} equipamentos com avaria` : 'Equipamento com avaria') : '');
  }
  function janelaTrocas(id) {
    const p = achar(id).p, b = document.getElementById('eqm-badge'), w = document.getElementById('eq-modal');
    document.getElementById('eqm-ped').textContent = p.pedido || 'sem número'; document.getElementById('eqm-cli').textContent = p.cliente; b.className = 'op ' + opClass(p.op); b.textContent = p.op;
    document.getElementById('eqm-body').innerHTML = trocasHtml(p, true); w.classList.add('on'); w.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
  }
  function formTroca() {
    const { r, p } = achar(ed.id), l = eqLista(p), px = proximas(r, p), av = TROCAS.ehAvaria(p), en = podeEncEq(p), abas = podeEnd(p) || en ? `<div class="tb" style="align-self:flex-start;background:var(--card)">${[...(en ? [['enc', 'Informar equipamentos']] : []), ['eq', av ? 'Avaria em equipamento' : en ? 'Trocar equipamento' : 'Equipamentos'], ...(podeEnd(p) ? [['end', av ? 'Endereço' : 'Endereço da recolha']] : [])].map((x) => `<button data-ac="trAba" data-i="${x[0]}" aria-pressed="${ed.aba === x[0]}" ${ed.aba === x[0] ? 'style="background:var(--ink);color:var(--paper)"' : ''}>${x[1]}</button>`).join('')}</div>` : `<b>${av ? 'Informar avaria em equipamento' : 'Trocar equipamento'}</b>`;
    if (ed.aba === 'end') return formEnd(p, abas); if (ed.aba === 'enc') return formEncEq(p, abas);
    const cx = (k, c, v, r) => `<input type="text" maxlength="30" autocomplete="off" data-tr="${k}:${c}" value="${esc(v)}" ${r ? `aria-label="${r}"` : ''}>`;
    return `<div class="cx enf" style="flex:1 1 100%;margin:0">${abas}${ed.l.map((x, k) => {
      const c = TROCAS.campoSai(x, l, ed.l), rot = (av ? 'Nº do equipamento' : 'Nº que sai') + (c.dica ? ` (${esc(c.dica)})` : '');
      return `<div class="tcf"><div class="tcg ${av ? 'a' : ''}"><label>Equipamento<select data-tr="${k}:cat">${opt('', 'Escolha', x.cat)}${Object.entries(TROCAS.NOMES).map(([v, t]) => opt(v, t, x.cat)).join('')}</select></label>
        <label>${rot}${c.lista ? `<select data-tr="${k}:k">${x.k ? '' : opt('', 'Escolha', x.k)}${c.lista.map((q) => opt(q.k, q.t, x.k)).join('')}</select>${c.digita ? cx(k, 'sai', x.sai, 'Digite o número') : ''}` : c.digita ? cx(k, 'sai', x.sai) : '<input type="text" disabled>'}</label>
        ${av ? '' : `<label>Nº que entra${cx(k, 'entra', x.entra)}</label>`}<label>${av ? 'Problema' : 'Motivo'}<select data-tr="${k}:mot">${opt('', 'Escolha', x.mot)}${TROCAS.motivos(x.cat, av).map((m) => opt(m, m, x.mot)).join('')}</select></label>
        ${ed.l.length > 1 ? btn('i', 'trTira', '', `data-i="${k}" aria-label="Remover equipamento ${k + 1}" title="Remover"`) : ''}</div>${x.mot === 'Outros' ? `<label>Escreva em poucas palavras<input type="text" maxlength="80" data-tr="${k}:txt" value="${esc(x.txt)}"></label>` : ''}<div class="av" id="rp${k}" role="status">${esc(TROCAS.aviso(x, l, px))}</div></div>`;
    }).join('')}<div>${btn('', 'trMais', av ? 'Informar mais um equipamento' : 'Trocar mais um equipamento')}</div>${falhaTxt()}${acoes('sTroca', !trOk(l))}</div>`;
  }
  // Encaixe: os numeros podem ser informados depois, quando os equipamentos sairem.
  const podeEncEq = (p) => !!(D.encEquip && p.encaixe);
  const faltaEq = (p) => { const l = eqLista(p); return l.some((e) => !TROCAS.num(e.n)) || (p.op === 'MONTAGEM' && !l.some((e) => e.cat === 'CHOPEIRA')); };
  const avisaEq = (p) => podeEncEq(p) && !(p.res && (p.res.r !== 'ok' || p.op === 'RECOLHA')) && faltaEq(p);      // some quando tudo tem numero
  const barrisEq = () => ed.q.barris.filter((b) => tam(b));
  function formEncEq(p, abas) {
    const bs = barrisEq(), tr = trocasDe(p).some((t) => TROCAS.num(t.entra));
    return `<div class="cx enf" style="flex:1 1 100%;margin:0">${abas}${eqCampos(ed.q)}${bs.length ? `<h3>Barris</h3><div class="gr be">${bs.map((b, k) => `<label for="be${k}">${esc(b.q)}x ${esc(desc(b))}</label><input id="be${k}" data-eb="be${k}:n" maxlength="160" placeholder="${b.q > 1 ? 'FB 50001, FB 50002' : 'FB 50001'}" value="${esc(b.n)}">`).join('')}</div>` : ''}
      <div class="s">Mais de um número no mesmo campo: separe por vírgula. O que ainda não souber, deixe em branco e volte depois.${p.op === 'RECOLHA' ? '' : ' A recolha deste pedido recebe os mesmos números.'}</div>${tr ? '<div class="av">Este pedido já tem troca registrada. Ela continua valendo por cima do que for informado aqui.</div>' : ''}${falhaTxt()}${acoes('sEncEq')}</div>`;
  }
  function salvaEncEq() {
    const bs = barrisEq(), a = bs.find((b) => nums(b.n).length > +b.q); if (a) { erro = `Há mais números do que barris em ${desc(a)}.`; return render(); }
    gravar({ acao: 'ac_enc_equip', id: ed.id, eq: { chops: ed.q.eq.chops.map((c) => ({ t: c.t, n: c.n.trim() })).filter((c) => c.t || c.n), extr: ed.q.eq.extr, cil: ed.q.eq.cil }, barris: bs.map((b) => b.n.trim()) });
  }
  // Desfazer o encaixe pela propria parada, com confirmacao. A recolha dele, se ja estiver em uma rota, continua la.
  function formDesfEnc(p) {
    let rec = ''; if (p.op !== 'RECOLHA') Object.values(D.dias).forEach((d) => d.rotas.forEach((r) => r.paradas.forEach((q) => { if (q.op === 'RECOLHA' && q.id.split('|')[0] === p.id.split('|')[0]) rec = ` A recolha continua na Rota ${r.rota} de ${d.data.slice(0, 5)}: desfaça lá também.`; })));
    return `<div class="cx enf" style="flex:1 1 100%;margin:0"><b>Desfazer o encaixe de ${esc(p.cliente)}?</b><div class="s">A parada sai da Rota ${esc(ed.rota)} e o pedido volta para a aba Encaixes.${!eqLista(p).some((e) => TROCAS.num(e.n)) ? '' : ' Se ele veio do site, os números de equipamento digitados se perdem.'}${esc(rec)}</div>${falhaTxt()}<div class="fx">${btn('p g', 'sDesfEnc', ocupado ? 'Desfazendo...' : 'Desfazer encaixe', ocupado ? 'disabled' : '')}${btn('g', 'cancelar', 'Cancelar')}</div></div>`;
  }
  const endIni = (p) => p.endR ? Object.assign(endPartes(p.endR.para), { compl: p.endR.compl || '' }) : { rua: '', bairro: '', cidade: endPartes(p.endereco).cidade, compl: '' };
  const podeEnd = (p) => !!D.endereco && !(p.op === 'RECOLHA' && p.res && p.res.r === 'ok');
  const endPartes = (t) => { const m = /^(.*) - ([^,]*), (.*)$/.exec(t || ''); return m ? { rua: m[1], bairro: m[2], cidade: m[3] } : { rua: '', bairro: '', cidade: String(t || '').split(',').pop().trim() }; };
  function formEnd(p, abas) {
    const c = (k, r, m, w) => `<label style="${w}">${r}<input type="text" maxlength="${m}" autocomplete="off" data-ten="${k}" value="${esc(ed.e[k])}" style="text-transform:uppercase"></label>`;
    return `<div class="cx enf" style="flex:1 1 100%;margin:0">${abas}<div class="s">Endereço atual: ${esc(p.endR ? p.endR.para : p.endereco || 'sem endereço')}</div><div class="fx">${c('rua', 'Rua e número', 120, 'flex:3 1 240px')}${c('bairro', 'Bairro', 60, 'flex:1 1 130px')}${c('cidade', 'Cidade', 60, 'flex:1 1 130px')}${c('compl', 'Complemento ou referência (opcional)', 120, 'flex:1 1 100%')}</div><div class="s">Vale só para a recolha deste pedido, no dia em que ela acontecer. O app do freteiro, o mapa e a previsão passam a usar o endereço novo.</div>${falhaTxt()}${acoes('sEnd', !endOk())}</div>`;
  }
  const endOk = () => ['rua', 'bairro', 'cidade'].every((k) => ed.e[k].trim());
  document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.ten; if (!k || !ed || !ed.e) return; ed.e[k] = e.target.value; const s = document.querySelector('[data-ac="sEnd"]'); if (s) s.disabled = !endOk(); });
  const trOk = (l, av = TROCAS.ehAvaria(achar(ed.id).p)) => ed.l.every((x) => TROCAS.pronta(x, av) && (av || TROCAS.num(x.entra) !== TROCAS.num(TROCAS.alvo(x, l).n)));
  document.addEventListener('change', (e) => {
    const c = e.target.dataset && e.target.dataset.tr; if (!c || !ed || ed.tipo !== 'troca' || e.target.tagName !== 'SELECT') return;
    const [k, f] = c.split(':'), x = ed.l[k]; x[f] = e.target.value;
    if (f === 'k') x.sai = ''; if (f === 'cat') { const q = achar(ed.id).p; TROCAS.escolher(x, x.cat, eqLista(q), ed.l, TROCAS.ehAvaria(q)); }
    render(); const n = document.querySelector(`[data-tr="${c}"]`); if (n) n.focus();
  });
  document.addEventListener('input', (e) => {
    const c = e.target.dataset && e.target.dataset.tr; if (!c || !ed || ed.tipo !== 'troca' || e.target.tagName !== 'INPUT') return;
    const [k, f] = c.split(':'), a = achar(ed.id), l = eqLista(a.p); ed.l[k][f] = e.target.value;
    document.getElementById('rp' + k).textContent = TROCAS.aviso(ed.l[k], l, proximas(a.r, a.p)); const s = document.querySelector('[data-ac="sTroca"]'); if (s) s.disabled = !trOk(l);
  });

  // ---------- Equipamento reaproveitado no mesmo dia ----------
  function equipDe(p) { if (trocasDe(p).length) return eqLista(p).filter((e) => e.cat !== 'BARRIL').map((e) => (e.cat === 'EXTRATORA' ? 'extratora ' : '') + e.n); if (p.eq) return nums(p.eq.chop).concat(nums(p.eq.extr).map((e) => 'extratora ' + e), nums(p.eq.cil)); const d = p.pedido ? DETALHES[p.pedido] : null; return d ? d.chop.map((c) => c.n).concat(d.extr.map((e) => 'extratora ' + e), d.cil.map((c) => c.n)) : []; }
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
    const base = {}, dep = {}; dia().rotas.forEach((r) => { base[r.rota] = r.paradas.filter((p) => !(p.res && p.res.adiada)).map((p) => p.id); dep[r.rota] = novas[r.rota] ? r.paradas.filter((p) => p.res && !novas[r.rota].includes(p.id) && !(ed && ed.adi && p.id === ed.adi.id)).map((p) => p.id).concat(novas[r.rota]) : base[r.rota]; });
    if (ed && ed.tipo === 'quebra' && ed.rota) dep[ed.rota] = [];
    const a = problemas(base), b = problemas(dep, fora), t = Object.keys(b).filter((k) => !a[k]).map((k) => b[k]);
    return t.length ? `<div class="al">${esc(t.join(' '))}</div>` : '';
  }

  // ---------- Efeito da mudanca nos horarios ----------
  const CSS_ESC = (t) => window.CSS.escape(t);
  const passaSede = () => Object.keys(ed.sede).filter((n) => ed.sede[n] && ed.listas[n].some((id) => ed.ids.includes(id)));   // quem descarrega antes de socorrer
  function pedirSim(listas) {
    clearTimeout(simT); const n = ++simN; sim = { espera: true };
    simT = setTimeout(async () => {
      let r = null; try { r = await enviarServidor({ acao: 'ac_simular', dia: estado.dia, listas, ...(ed && ed.enc ? { nova: ed.enc } : ed && ed.adi ? (ed.para === ed.orig ? {} : { nova: Object.assign({}, ed.adi, { chave: /^@enc/.test(ed.adi.id) ? ed.adi.id.slice(4).split('|')[0] : '' }) }) : ed && ed.tipo === 'quebra' ? { quebra: ed.rota, sede: passaSede() } : {}) }); } catch (_) {}
      if (n !== simN || !ed) return; sim = r && r.ok ? r.previsoes : { falhou: true }; pintar();
    }, 900);
  }
  function efeito(r, ids) {
    if (!sim) return ''; if (sim.espera) return 'Calculando os horários...'; if (sim.falhou || !sim[r.rota]) return 'Não consegui calcular os horários agora. Dá para salvar assim mesmo.';
    const v = sim[r.rota], ruins = ids.filter((id) => { const a = achar(id); return a && risco(a.p, v.prev[id]); }), antes = pend(r).filter((p) => risco(p, p.prev)).length;
    return (ruins.length ? `${ruins.length === 1 ? '1 parada chega' : ruins.length + ' paradas chegam'} com menos de 1h antes do evento: ${ruins.map((i) => `${nome(i)} (${v.prev[i]})`).join(', ')}. Sem a mudança: ${antes}.` : 'Todas chegam com pelo menos 1h antes do evento.') +
      (v.fim ? (r.termino ? ` A rota encerrada será reaberta e volta à sede às ${v.fim}.` : ` Volta à sede: ${r.fim ? 'de ' + r.fim + ' para ' : ''}${v.fim}.`) : '') + (v.fonte === 'planilha' ? ' Horários estimados pela planilha, sem consultar o trânsito.' : '');
  }

  // ---------- Formularios ----------
  const tbt = (a, t, x) => `<button data-ac="${a}" ${x || ''}>${ic(a)}${t}</button>`;
  const falhaTxt = () => erro ? `<div class="al">${esc(erro)}</div>` : '';
  // Um barril por linha. O tamanho repetido no nome do produto (baixas antigas) sai.
  const lacTxt = (t) => /^nenhum$/i.test(t) ? '<div class="pq">Nenhum barril voltou lacrado.</div>' : `<div class="lac"><b>Voltou lacrado:</b>${String(t).split(';').map((x) => x.trim().replace(/(\b\d+L\b)(.*?)\s+\1$/i, '$1$2')).filter(Boolean).map((x) => `<div>${esc(x)}</div>`).join('')}</div>`;
  function formFechar() {
    const a = achar(ed.id), foto = ed.r === 'ok' && a.p.op === 'MONTAGEM' && !ed.fotos.length, outro = ed.mot === 'Outro motivo', txt = ed.r === 'ok' || outro;
    return `<div class="cx" style="flex:1 1 100%;margin:0"><div class="fx"><label>Resultado<select data-ch="fr">${opt('ok', 'Concluída', ed.r)}${opt('nao', 'Não realizada', ed.r)}</select></label><label style="flex:0 1 130px">Hora<input type="time" data-in="qh" value="${esc(ed.hora)}"></label>
      ${ed.r === 'nao' ? `<label>O que aconteceu?<select data-ch="fm">${opt('', 'Escolha o motivo', ed.mot)}${motivosDe(a.p).map((m) => opt(m, m, ed.mot)).join('')}</select></label><label>A equipe foi até o local?<select data-ch="foi">${opt('1', 'Sim', ed.foi)}${opt('', 'Não', ed.foi)}</select></label>` : ''}
      ${txt ? `<label>${outro ? 'Escreva em poucas palavras' : foto ? 'Por que está sem foto?' : 'Observação (opcional)'}<input type="text" maxlength="80" data-in="ft" value="${esc(ed.txt)}"></label>` : ''}${ed.r === 'ok' && a.p.op === 'RECOLHA' ? `<label>Barris que voltaram lacrados<input type="text" maxlength="200" data-in="fl" placeholder="Ex.: OTTO 30/258 30L, ou Nenhum" value="${esc(ed.lac || '')}"></label>` : ''}</div>
      ${ed.r === 'nao' && !ed.foi ? '<div class="s">A previsão das próximas paradas continua a partir da última parada visitada, sem contar esta.</div>' : ''}
      <div class="fx">${ed.fotos.map((f, k) => `<span style="position:relative"><img src="${f}" alt="Foto ${k + 1}" style="height:64px;border-radius:8px;display:block"><button class="bt i" data-ac="fotoTira" data-i="${k}" aria-label="Remover foto ${k + 1}" style="position:absolute;top:-7px;right:-9px;width:26px;min-height:26px;border-radius:50%">${ic('tira')}</button></span>`).join('')}${ed.fotos.length < 2 ? btn('', 'fotoArq', ed.fotos.length ? 'Incluir outra foto' : 'Incluir foto', 'data-i=""') : ''}<span class="s">Até 2 fotos</span></div>${falhaTxt()}${acoes('sFechar')}</div>`;
  }
  function formQuando() {
    const p = achar(ed.id).p; return `<div class="cx" style="flex:1 1 100%;margin:0"><div class="fx"><label style="flex:0 1 190px">Hora em que ${p.res.r === 'ok' ? 'terminou' : 'tentou'}<input type="time" data-in="qh" value="${esc(ed.hora)}"></label></div><div class="s">A previsão das próximas paradas é refeita. A mudança fica registrada com o seu nome.</div>${falhaTxt()}${acoes('sQuando')}</div>`;
  }
  function formEquipe() {
    const ns = [...new Set(Object.values(D.dias).flatMap((d) => d.rotas.flatMap((r) => [r.motorista, r.ajudante, r.deMot, r.deAju])).filter((n) => !zero(n)))].sort();
    return `<div class="cx"><datalist id="ac-gente">${ns.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><div class="fx"><label>Freteiro<input type="text" list="ac-gente" maxlength="40" data-in="em" value="${esc(ed.mot)}"></label><label>Ajudante (vazio se não tiver)<input type="text" list="ac-gente" maxlength="40" data-in="ej" value="${esc(ed.aju)}"></label></div>
      <div id="ac-eqav">${avEquipe()}</div><div class="s">Vale só para esta rota, neste dia. O link continua o mesmo: use Enviar Rota para mandar a quem entrou.</div>${falhaTxt()}${acoes('sEquipe')}</div>`;
  }
  function avEquipe() {                                       // aviso, sem travar
    const f = [ed.mot, ed.aju].map((n) => n.trim().toUpperCase()).filter(Boolean), t = dia().rotas.filter((o) => o.rota !== ed.rota).flatMap((o) => [o.motorista, o.ajudante].filter((n) => f.includes(String(n).toUpperCase())).map((n) => `${n} já está na Rota ${o.rota}`));
    return t.length ? `<div class="av">${esc(t.join('. '))}.</div>` : '';
  }
  // Foto escolhida no computador ou no celular: reduz antes de enviar, como no app do freteiro.
  function lerFoto(arq, ok) {
    const url = URL.createObjectURL(arq), im = new Image();
    im.onload = () => { const e = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * e); c.height = Math.round(im.naturalHeight * e); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.7)); };
    im.onerror = () => { URL.revokeObjectURL(url); erro = 'Não consegui ler essa foto. Use JPG ou PNG.'; render(); }; im.src = url;
  }
  function pedirFoto(ok) { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.id = 'ac-arq'; f.hidden = true; f.onchange = () => { const a = f.files[0]; f.remove(); if (a) lerFoto(a, ok); }; const v = document.getElementById('ac-arq'); if (v) v.remove(); document.body.appendChild(f); f.click(); }
  function formHora() { return `<div class="cx"><div class="fx"><label>Início da rota<input type="time" data-in="hi" value="${esc(ed.ini)}"></label><label>Término (vazio se ainda está na rua)<input type="time" data-in="hf" value="${esc(ed.fim)}"></label></div><div class="s">Ao salvar o término, o link do freteiro é encerrado. Sem término, ele fecha à meia-noite.${pend(rota(ed.rota)).filter((p) => !p.sede).length ? ` <b>Esta rota ainda tem ${pend(rota(ed.rota)).filter((p) => !p.sede).length} parada(s) sem informação.</b>` : ''}</div>${falhaTxt()}${acoes('sHora')}</div>`; }

  const DOW2 = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
  function proximos() {                                     // os 6 dias seguintes ao dia aberto
    const [d, m, a] = dia().data.split('/').map(Number), out = [];
    for (let i = 1; i <= 6; i++) { const x = new Date(a, m - 1, d + i, 12), s = DOW2[x.getDay()], t = [x.getDate(), x.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/'); out.push({ s, t, data: t + '/' + x.getFullYear() }); }
    return out;
  }
  // Passar uma parada para outra rota ou outro dia: o mesmo quadro do encaixe, com os dias no topo.
  function adAbre(id) {
    const a = achar(id), o = estado.dia, od = dia().data, f = a.r ? null : dia().fila.find((x) => x.id === id); let p = a.p;
    if (f) Object.values(D.dias).forEach((d) => d.rotas.forEach((r) => r.paradas.forEach((q) => { if (q.id === id && (q.pedido || q.endereco)) p = q; })));   // a fila so traz o resumo
    const adi = Object.assign({}, p, { id, prev: '', res: null, data: p.op === 'RECOLHA' ? p.data : p.data || (f ? f.deData : od) });
    const txt = f ? `Veio de ${f.deData.slice(0, 5)}, espera uma rota` : p.res ? `Não realizada. ${p.res.motivo ? 'Motivo: ' + p.res.motivo : ''}` : 'Ainda não feita';
    const av = alerta({}, [id]), ds = proximos().filter((x) => ordD(x.data) >= ordD(D.hoje || od)), pub = (x) => D.dias[x.s] && D.dias[x.s].data === x.data && D.dias[x.s].rotas.some((r) => !r.quebrou);
    const base = { tipo: 'quebra', adi, orig: o, fila: !!f, txt, av, deRota: a.r, dias: [{ s: o, t: od.slice(0, 5), data: od }].concat(ds.filter(pub)), sem: ds.filter((x) => !pub(x)), rota: '', sede: {} };
    encVolta = o; ed = base; adDia((base.dias[1] || base.dias[0]).s);
  }
  function adDia(k) {                                       // k: dia do quadro; sem rota publicada, so da para deixar na fila
    const fora = ed.sem.find((x) => x.s === k) || null, listas = {}; estado.dia = fora ? ed.orig : k;
    if (!fora) dia().rotas.forEach((o) => { if (!o.quebrou) listas[o.rota] = pend(o).map((q) => q.id).filter((i) => i !== ed.adi.id); });
    ed = Object.assign({}, ed, { fora, para: k, listas, dest: {}, oculta: {}, ids: [ed.adi.id] }); clearTimeout(simT); simN++; sim = null; erro = ''; render();
  }
  function adAvisos() {
    if (ed.para === ed.orig) return alerta(ed.listas, []);
    const p = ed.adi, alvo = ed.fora ? ed.fora.data : dia().data;
    return ed.av + (p.op !== 'RECOLHA' && !zero(p.evento) && p.data && ordD(alvo) > ordD(p.data) ? `<div class="al">O evento é em ${esc(p.data.slice(0, 5))}, às ${esc(p.evento)}. Passar para este dia significa não atender o evento.</div>` : '');
  }
  function adSalvar() {
    const id = ed.adi.id, cli = titulo(ed.adi), de = ed.deRota && ed.deRota.rota, tentou = !!ed.deRota && ed.deRota.paradas.some((q) => q.id === id && q.res), n = ed.dest[id], mesmo = ed.para === ed.orig, pos = n ? ed.listas[n].indexOf(id) : 0;
    const dd = (k, d) => `${DIAS_FULL[k].toLowerCase()}, ${d.slice(0, 5)}`, orig = ed.orig, para = ed.para, p = ed.adi, naoFez = (((ed.deRota || {}).paradas || []).find((q) => q.id === id) || {}).res;
    gravar({ acao: 'ac_adiar', dia: ed.orig, id, para: mesmo && !ed.fila ? 'HOJE' : ed.para, rota: n, pos }, () => {
      setTimeout(() => { const t = document.querySelector('.ac .cx .tx'); if (t) t.scrollIntoView({ block: 'center' }); });
      if (!mesmo) {                                         // foi para outro dia: o comercial precisa saber
        const a = D.adiadas.filter((x) => x.id === id).pop(); if (!a) return; msgR = de || 'topo';
        msgs = [{ t: 'Mensagem para o comercial', txt: `*Painel atualizado*\n\nMotivo: ${cli} passou de ${dd(orig, D.dias[orig].data)} para ${dd(para, a.paraData)}${naoFez && naoFez.motivo ? ` (${naoFez.motivo.toLowerCase()})` : ''}\n\n${n ? ordemTxt(n, dd(para, a.paraData)) : `*Rota a definir:*\n\n${linhaMsg(zero(p.evento) || !p.data || p.data === a.paraData ? p : Object.assign({}, p, { evento: `${p.data.slice(0, 5)} ${p.evento}`, data: '' }))}`}` }]; return;
      }
      { msgR = n; msgs = [recado(n, !de ? `${cli} entrou na rota` : de === n ? (tentou ? `nova tentativa em ${cli}` : 'ordem das paradas alterada') : `${cli} passou da Rota ${de} para a Rota ${n}`)]; } });
  }
  // Quadro do carro quebrado: a rota de origem a esquerda e as outras ao lado.
  function mover(id, n, k) {                                // n: rota, '' = outro dia, null = devolver
    Object.keys(ed.listas).forEach((x) => { ed.listas[x] = ed.listas[x].filter((y) => y !== id); });
    if (n === null) delete ed.dest[id]; else { ed.dest[id] = n; if (n) { const l = ed.listas[n]; l.splice(k == null ? l.length : k, 0, id); } }
    sim = null; simQuebra();
  }
  const faltam = () => ed.ids.filter((id) => ed.dest[id] === undefined);
  function ficha(p, eta, extra, cls, arrasta) {
    const ru = risco(p, eta);
    return `<div class="ca ${cls || ''}" style="--c:${COR[opClass(p.op)]}" ${arrasta ? `draggable="true" data-drag="${esc(p.id)}"` : ''}><b>${esc(titulo(p))}</b><div style="margin:3px 0">${op(p)} <span class="s">${zero(p.local) ? '' : esc(p.local)}</span></div><div class="s">${eta ? `Chega <b class="mo">${esc(eta)}</b>` : ''}${zero(p.evento) ? '' : `${eta ? ', ' : ''}evento <b class="mo">${esc(evTxt(p))}</b>`}${ru ? ' <span class="tg ru">Menos de 1h</span>' : ''}${eta ? ' ' + cedo(p, eta) : ''}</div>${extra || ''}</div>`;
  }
  const feita = (p, antes) => `<div class="ca fe" style="--c:${COR[opClass(p.op)]}" data-antes="${antes}"><b>${esc(titulo(p))}</b><div style="margin:3px 0">${op(p)} <span class="s">${zero(p.local) ? '' : esc(p.local)}</span></div>${p.res.r === 'sede' ? '<span class="tg">Sede</span>' : `<span class="tg ${p.res.r === 'ok' ? 'ok' : p.res.adiada ? 'no' : 'nf'}">${p.res.r === 'ok' ? 'Concluída' : p.res.adiada ? 'Adiada' : 'Não realizada'} ${esc((p.res.quando || '').slice(11))}</span>`}</div>`;
  function quadro() {
    const en = ed.enc, ad = ed.adi, r = en ? { rota: '+' } : ad ? ed.deRota || { rota: '+' } : rota(ed.rota), outros = dia().rotas.filter((o) => ed.listas[o.rota]), vis = outros.filter((o) => !ed.oculta[o.rota]), f = faltam(), adia = ed.ids.filter((id) => ed.dest[id] === '');
    const origem = f.map((id) => ficha(achar(id).p, '', `<div class="pf"><span class="s">${ad && ed.fora ? 'As rotas desse dia ainda não foram publicadas.' : 'Passar para'}</span>${outros.map((o) => `<button class="bt" data-ac="qpara" data-i="${esc(id)}" data-r="${esc(o.rota)}" aria-label="Passar para a Rota ${esc(o.rota)}">${esc(o.rota)}</button>`).join('')}<button class="bt" data-ac="qpara" data-i="${esc(id)}" data-r="" ${en || (ad && ed.para === ed.orig) ? 'hidden' : ''}>${ad ? (ed.fora ? 'Deixar na fila de ' + DIAS_FULL[ed.para] : 'Escolher depois') : 'Outro dia'}</button></div>`, '', true)).join('');
    const coluna = (o) => {
      const l = ed.listas[o.rota], mudou = l.some((id) => ed.ids.includes(id)), v = mudou && sim && sim[o.rota], fez = o.paradas.filter((p) => p.res).length;
      // Mesma ordem que sera salva: as ja informadas ficam no lugar e as pendentes ocupam as outras posicoes.
      const seq = []; let kp = 0; o.paradas.forEach((p) => { if (ad && p.id === ad.id) return; if (p.res) seq.push({ p, antes: kp }); else if (kp < l.length) seq.push({ id: l[kp], k: kp++ }); }); while (kp < l.length) seq.push({ id: l[kp], k: kp++ });
      const pendente = (id, k) => { const p = achar(id).p, mv = ed.ids.includes(id), eta = v ? v.prev[id] : mudou ? '' : p.prev, i = `data-i="${esc(id)}"`; const ex = v && v.extras && v.extras.length && v.ids.indexOf(id) === v.ids.indexOf(v.extras[v.extras.length - 1].id) + 1 ? v.extras.map((x) => `<div class="ca ex"><b>${x.op === 'BUSCAR CARGA' ? 'Buscar a carga da Rota ' + esc(ed.rota) : 'Sede: descarregar'}</b><div class="s">Chega <b class="mo">${esc(v.prev[x.id])}</b></div></div>`).join('') : ''; return `${ex}<div data-pos="${k}">${ficha(p, eta, mv ? `<div class="pf">${btn('i', 'qsobe', '', `${i} aria-label="Subir" ${k ? '' : 'disabled'}`).replace('</button>', ic('sobe') + '</button>')}${btn('i', 'qdesce', '', `${i} aria-label="Descer" ${k < l.length - 1 ? '' : 'disabled'}`).replace('</button>', ic('desce') + '</button>')}<button class="bt" data-ac="qvolta" ${i}>${ic('volta')}Devolver</button></div>` : '', mv ? 'mv' : '', mv)}</div>`; };
      const cartoes = seq.map((x) => x.p ? feita(x.p, x.antes) : pendente(x.id, x.k)).join('');
      return `<section class="co" data-col="${esc(o.rota)}"><div class="ch"><b>${esc(o.rota)}</b><div style="min-width:0"><div>${equipe(o)}</div><div class="s">${o.termino ? 'Encerrada às ' + esc(o.termino) : o.inicio ? 'Início ' + esc(o.inicio) : 'Início não informado'}. ${fez} feitas, ${l.length} pendentes</div></div></div>
        <div class="cl" data-sc="c${esc(o.rota)}">${cartoes || '<div class="s" style="padding:14px 6px;text-align:center">Rota sem paradas.</div>'}</div>
        ${mudou ? `<div class="li2">${D.sedeFica && !en && !ad ? `<label class="sd"><input type="checkbox" data-ac="qsede" data-r="${esc(o.rota)}" ${ed.sede[o.rota] ? 'checked' : ''}> Passar na sede antes para descarregar</label>` : ''}${esc(efeito(o, l))}</div>` : `<div class="li2 s">${o.fim ? 'Volta à sede por volta de ' + esc(o.fim) : 'Sem mudança'}</div>`}</section>`;
    };
    return `<div class="acq" role="dialog" aria-modal="true" aria-label="${en ? 'Encaixar pedido' : ad ? 'Escolher outra rota' : 'Redistribuir a Rota ' + esc(r.rota)}"><div class="qt"><h2>${en ? 'Onde encaixar?' : ad ? 'Para qual rota vai?' : 'Redistribuir a Rota ' + esc(r.rota)}</h2>${en ? `<div class="fx"><span class="s">Dia da rota</span><div class="tb">${encDias(ed.enc).map((k) => `<button data-ac="encQDia" data-r="${k}" aria-pressed="${k === estado.dia}" ${k === estado.dia ? 'style="background:var(--ink);color:var(--paper)"' : ''}>${esc(DIAS_FULL[k])}, ${esc(D.dias[k].data.slice(0, 5))}</button>`).join('')}</div></div>` : ''}${ad ? `<div class="fx"><span class="s">Dia da rota</span><div class="tb">${ed.dias.map((x) => `<button data-ac="adDia" data-r="${x.s}" aria-pressed="${x.s === ed.para}" ${x.s === ed.para ? 'style="background:var(--ink);color:var(--paper)"' : ''}>${esc(DIAS_FULL[x.s])}, ${esc(x.t)}</button>`).join('')}</div></div>` : ''}<div class="fx" ${ad && ed.fora ? 'hidden style="display:none"' : ''}><span class="s">Comparar com</span><div class="tb">${outros.map((o) => `<button data-ac="qver" data-r="${esc(o.rota)}" aria-pressed="${!ed.oculta[o.rota]}" style="${ed.oculta[o.rota] ? 'opacity:.45' : 'background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.1)'}">Rota ${esc(o.rota)}</button>`).join('')}</div></div>${ad && ed.sem.length ? `<select data-ch="adx" aria-label="Dia sem rota publicada" class="qd">${opt('', 'Dia sem rota publicada', ed.fora ? ed.para : '')}${ed.sem.map((x) => opt(x.s, `${DIAS_FULL[x.s]}, ${x.t}`, ed.fora ? ed.para : '')).join('')}</select>` : ''}${en && encDif(ed.enc) ? `<div style="flex:1 1 100%">${encDif(ed.enc)}</div>` : ''}</div>
      <div class="qs" data-sc="q"><section class="co or" data-col="*"><div class="ch"><b>${esc(r.rota)}</b><div style="min-width:0"><div>${en ? '<b>Pedido novo</b>' : ad && !ed.deRota ? '<b>Na fila</b>' : equipe(r)}</div><div class="s">${en ? (f.length ? 'Escolha a rota' : 'Já posicionado') : ad ? esc(ed.txt) : 'Carro quebrado. ' + (f.length ? f.length + ' para distribuir' : 'Tudo distribuído')}</div></div></div><div class="cl" data-sc="o">${origem || '<div class="s" style="padding:14px 6px;text-align:center">' + (en || (ad && !adia.length) ? 'Confira os horários na rota escolhida.' : ad ? 'Fica na fila até alguém escolher a rota.' : 'Todas as paradas já têm destino.') + '</div>'}${adia.length ? `<b style="margin-top:6px">${ad ? 'Fila de ' + DIAS_FULL[ed.para] : 'Outro dia'}</b>${adia.map((id) => ficha(achar(id).p, '', `<div class="pf"><button class="bt" data-ac="qvolta" data-i="${esc(id)}">${ic('volta')}Devolver</button></div>`, 'mv')).join('')}` : ''}</div><div class="li2 s">${ad && ed.fora ? 'Quando as rotas desse dia forem publicadas, escolha a rota em Para decidir.' : 'Toque no número da rota ou arraste a parada para a posição desejada.'}</div></section>${vis.map(coluna).join('')}</div>
      <div class="qf">${ad ? adAvisos() : alerta(ed.listas, adia)}${falhaTxt()}<span class="s" style="flex:1 1 240px">${ad ? (f.length ? (ed.fora ? 'Deixe a parada na fila desse dia ou escolha outro dia.' : 'Escolha a rota de destino.') : adia.length ? `A parada aparece em Para decidir, no dia ${esc(ed.fora ? ed.fora.t : dia().data.slice(0, 5))}, para escolher a rota.` : 'A parada entra na rota escolhida assim que você salvar.') : f.length ? `Falta escolher o destino de ${f.length === 1 ? '1 parada' : f.length + ' paradas'}.` : en ? 'O pedido entra no Acompanhamento e no celular da equipe assim que você salvar.' : 'Quem assumir entrega ou montagem passa antes no carro para buscar a carga. O horário já conta essa parada.'}</span>${acoes(en ? 'encSalva' : ad ? 'adSalva' : 'sQuebra', f.length > 0)}</div></div>`;
  }
  // Redesenha sem perder a rolagem das colunas.
  function pintar() {
    const pos = {}; document.querySelectorAll('[data-sc]').forEach((e) => { pos[e.dataset.sc] = [e.scrollLeft, e.scrollTop]; }); render();
    document.querySelectorAll('[data-sc]').forEach((e) => { const p = pos[e.dataset.sc]; if (p) { e.scrollLeft = p[0]; e.scrollTop = p[1]; } });
  }

  // ---------- Linhas ----------
  // So avisa: o horario previsto continua sendo o real de chegada.
  const cedo = (p, eta) => !p.sede && min(p.partir) != null && min(eta) != null && min(eta) < min(p.partir) ? `<span class="tg no cd">Chegará antes do horário inicial (${esc(p.partir)})</span>` : '';
  const corrigida = (reg, por) => reg ? ` Hora corrigida ${por ? 'por ' + esc(por) + ' ' : ''}no Painel.` : '';
  const nFotos = (t) => String(t || '').split(',').filter(Boolean).length;
  function linha(r, p, num, q, tot) {
    const x = p.res, ordena = ed && ed.tipo === 'ordem' && ed.rota === r.rota, livre = !ed, i = `data-i="${esc(p.id)}"`, edita = ordena && !x;
    const eta = edita && sim && sim[r.rota] ? sim[r.rota].prev[p.id] : edita && sim ? '...' : p.prev, ru = !x && risco(p, eta);
    const st = !x ? (!outroDia(p) && min(p.evento) != null && min(eta) > min(p.evento) ? ['ru', 'Atrasa o evento'] : ru ? ['ru', 'Menos de 1h antes'] : p.sede ? ['', 'Sede'] : ['pe', 'Pendente']) : x.r === 'sede' ? ['', 'Sede'] : x.r === 'ok' ? ['ok', 'Concluída'] : x.adiada ? ['no', 'Adiada para ' + x.adiada.slice(0, 5)] : ['nf', 'Não realizada'];
    const ped = p.pedido || p.encaixe ? linkPed('ac' + p.id, p, p.pedido ? noPainel(p) : null) : '';
    return `<div class="li ${x ? 'f' : ''}" style="--c:${COR[opClass(p.op)]}">${edita ? `<div style="display:flex;flex-direction:column;gap:3px">${btn('i', 'sobe', '', `${i} aria-label="Subir parada" ${q === 0 ? 'disabled' : ''}`)}${btn('i', 'desce', '', `${i} aria-label="Descer parada" ${q === tot - 1 ? 'disabled' : ''}`)}</div>` : ''}
      <span class="nu">${num}</span><div class="in bk"><div class="hd">${ped}${op(p)}${dedic(p)}${p.encaixe ? `<span class="tg ecx">Encaixe</span>` : ''}${p.repete ? `<span class="tg ru">Também está na planilha, ${esc(diaTxt(p.repete))}</span>` : ''}${p.veioDe ? `<span class="tg">Veio de ${esc(p.veioDe.slice(0, 5))}</span>` : ''}</div><span class="tg ${st[0]}">${st[1]}</span><b class="nm">${esc(titulo(p))}</b>
      ${p.sede ? '' : `<div class="mid">${dados3(p)}<div class="hs"><div><span>A partir</span><b class="mo">${zero(p.partir) ? '-' : esc(p.partir)}</b></div><div><span>Previsto</span><b class="mo">${esc(p.previo || '-')}</b></div><div><span>${x ? (x.r === 'ok' ? 'Conclusão' : 'Tentativa') : edita ? 'Depois' : 'Agora'}</span><b class="mo fo">${esc(x ? (x.quando || '').slice(11) || '-' : eta || '-')}</b></div><div><span>Evento</span><b class="mo">${zero(p.evento) ? '-' : esc(evTxt(p))}</b></div></div></div>
      <div class="ex">${tagTrocas(p, i) || (p.usado || []).length || avisaEq(p) ? `<div class="av2">${avisaEq(p) ? `<button class="tg tr av1" data-ac="troca" ${i} ${livre ? '' : 'disabled style="opacity:1"'}>Falta informar equipamentos</button>` : ''}${tagTrocas(p, i)}${x ? '' : TROCAS.faltando(p.usado, eqLista(p)).map((u) => `<span class="tg ru" style="white-space:normal">${esc(TROCAS.usado(u))}</span>`).join('')}</div>` : ''}${avisos(p)}${x ? '' : cedo(p, eta)}${x && x.por ? `<div class="pq">${x.r === 'ok' ? 'Concluída' : 'Não realizada'} por ${esc(x.por)}${x.registrado ? `, registro feito às ${esc(x.registrado.slice(11))}` : ''}.${x.motivo ? ` ${x.r === 'ok' ? (x.foto || p.op !== 'MONTAGEM' ? 'Observação' : 'Sem foto') : 'Motivo'}: ${esc(x.motivo)}.` : ''}${x.semIda ? ' A equipe não foi ao local.' : ''}${x.foto && /galeria/.test(x.fotoDe) ? ' Foto Galeria.' : ''}${x.foto && /painel/.test(x.fotoDe) ? ' Foto incluída no Painel.' : ''}${corrigida(x.registrado, x.horaPor)}</div>` : ''}${x && x.lacrados ? lacTxt(x.lacrados) : ''}</div>
      <div class="di">${livre && !x ? btn('', 'fechar', 'Fechar pedido', i) : ''}${livre && x ? btn('', 'reabrir', 'Reabrir pedido', i) : ''}${livre && x && x.quando && !x.adiada ? btn('', 'quando', 'Mudar hora', i) : ''}${livre && x && nFotos(x.foto) < 2 && !x.adiada ? btn('', 'fotoArq', x.foto ? 'Outra foto' : 'Incluir foto', i) : ''}${livre && D.troca && ['MONTAGEM', 'ENTREGA', 'RECOLHA'].includes(p.op) && !(x && x.adiada) ? btn('', 'troca', !D.endereco ? (TROCAS.ehAvaria(p) ? 'Informar avaria' : 'Trocar equipam.') : 'Alterações', i) : ''}${livre && !x && p.encaixe && !p.veioDe ? btn('', 'desfEnc', 'Desfazer encaixe', i) : ''}${ordena && x && x.r === 'nao' && !x.adiada ? btn('', 'volta', 'Refazer hoje', i) : ''}${ordena && (!x || (x.r === 'nao' && !x.adiada)) ? `<button class="bt" style="padding:0 6px" data-ac="adiar" ${i}>Mudar rota ou dia</button>` : ''}${x && x.foto ? btn('', 'foto', nFotos(x.foto) > 1 ? 'Ver 2 fotos' : 'Ver foto', `data-i="${esc(x.foto)}"`) : ''}</div>`}</div>
      ${ed && ed.tipo === 'fechar' && ed.id === p.id ? formFechar() : ''}${ed && ed.tipo === 'quando' && ed.id === p.id ? formQuando() : ''}${ed && ed.tipo === 'troca' && ed.id === p.id ? formTroca() : ''}${ed && ed.tipo === 'desfEnc' && ed.id === p.id ? formDesfEnc(p) : ''}</div>`;
  }
  function noPainel(p) { for (const r of DADOS.dias[estado.dia] || []) for (const q of r.paradas) if (q.pedido === p.pedido && String(q.op).toUpperCase().trim() === p.op) return Object.create(q); return null; }

  function cartao(r) {
    const meu = (ed && ed.rota === r.rota), aberta = meu || !!abertas[estado.dia + r.rota], ordena = ed && ed.tipo === 'ordem' && ed.rota === r.rota, livre = !ed, d = `data-r="${esc(r.rota)}"`;
    const uteis = r.paradas.filter((p) => !p.sede), n = uteis.filter((p) => p.res).length, res = D.reservas[dia().data + '|' + r.rota], doOutro = res && res.quem !== quem, semEq = r.paradas.filter(avisaEq).length;
    let ps = r.paradas; if (ordena) { const l = ed.lista.slice(); ps = []; r.paradas.forEach((p) => { if (p.res && !ed.voltar.includes(p.id)) ps.push(p); else if (l.length) ps.push(copia(l.shift())); }); l.forEach((id) => ps.push(copia(id))); }
    const h = min(r.termino) - min(r.inicio), dur = r.termino ? `, total ${Math.floor(h / 60)}h${String(h % 60).padStart(2, '0')}` : '';
    return `<section class="ro"><div class="rh"><button class="rn" data-ac="abre" ${d} aria-expanded="${!!aberta}" aria-label="Recolher ou expandir a Rota ${esc(r.rota)}"><b>${esc(r.rota)}</b><span>${aberta ? '▾' : '▸'}</span></button>
      <div style="flex:1 1 200px"><b style="font-size:16px">${equipe(r)}</b><div class="s">${r.quebrou ? 'Carro quebrado. ' : ''}${r.inicio ? 'Início ' + esc(r.inicio) + '. ' : 'Início não informado. '}${n} de ${uteis.length} informadas. ${r.termino ? 'Término ' + esc(r.termino) + dur + '.' : n < uteis.length && r.fim ? 'Volta à sede por volta de ' + esc(r.fim) + '.' : ''}${r.fechada ? ' <b>Link do freteiro fechado à meia-noite.</b>' : ''}</div>
      ${livre ? `<div class="tb ${aberta ? '' : 'so-ab'}" style="margin-top:9px">${tbt('acesso', 'Enviar Rota', d)}${tbt('hora', 'Início e Término', d)}${tbt('equipe', 'Trocar equipe', d)}${uteis.some((p) => !p.res || (p.res.r === 'nao' && !p.res.adiada)) ? tbt('ordem', 'Reordenar', d) : ''}${pend(r).some((p) => !p.sede) ? tbt('quebra', 'Carro quebrou', d) : ''}${r.termino || r.fechada ? tbt('reabrirRota', 'Reabrir rota', d) : ''}</div>` : ''}</div>${!aberta && semEq ? `<span class="tg ru">${semEq === 1 ? '1 encaixe' : semEq + ' encaixes'} sem equipamentos</span>` : ''}${doOutro ? `<span class="tg no">${esc(res.quem)} está alterando</span>` : ''}</div>
      ${msgs.length && msgR === r.rota ? mensagens() : ''}${ed && ed.rota === r.rota && ed.tipo === 'hora' ? formHora() : ''}${ed && ed.rota === r.rota && ed.tipo === 'equipe' ? formEquipe() : ''}
      ${aberta ? ps.map((p, i) => linha(r, p, i + 1, ordena ? ed.lista.indexOf(p.id) : 0, ordena ? ed.lista.length : 0)).join('') : ''}
      ${ordena ? `<div class="cx" style="margin:0;border-radius:0"><div>${esc(efeito(r, ed.lista))}</div>${alerta({ [r.rota]: ed.lista })}${falhaTxt()}${acoes('sOrdem', ed.lista.join() === pend(r).map((p) => p.id).join())}</div>` : ''}</section>`;
  }
  const copia = (id) => { const p = Object.assign({}, achar(id).p); p.res = null; return p; };
  function mensagens() {
    return `<div class="cx">${msgs.map((m, i) => `<div><b>${esc(m.t)}</b><div class="tx" style="margin:8px 0">${esc(m.txt)}</div><div class="fx"><a class="bt w g" href="https://wa.me/?text=${encodeURIComponent(m.txt)}" target="_blank" rel="noopener">${ic('zap')}Abrir WhatsApp</a>${btn('g', 'copiar', 'Copiar mensagem', `data-i="${i}"`)}</div></div>`).join('')}<div>${btn('', 'fechaMsg', 'Fechar')}</div></div>`;
  }
  // Mensagem de rota alterada: titulo, motivo e a nova ordem.
  const recado = (n, motivo, novos) => ({ t: `Mensagem para o comercial, Rota ${n}`, txt: `*Painel atualizado*\n\nMotivo: ${motivo}\n\n${ordemTxt(n, '', novos)}` });
  const linhaMsg = (p) => `${p.op}${p.pedido ? ' #' + p.pedido : ''}, ${titulo(p)} (${p.local})${zero(p.evento) ? '' : ', evento ' + evTxt(p)}${p.pedido ? `\n    ${[p.empresa, zero(p.vendedor) ? '' : 'vendedor ' + p.vendedor].filter((v) => !zero(v)).join(', ')}` : ''}`;
  function ordemTxt(n, quando, novos) {                     // quando: dia da rota, se nao for o que esta aberto. novos: ids das paradas que chegaram agora
    const r = rota(n); return `*Rota ${n}${quando ? ', ' + quando : ''}. Nova ordem:*\n\n` + r.paradas.filter((p) => !p.res).map((p) => p.sede ? `${p.num}. Parada na sede` : `${p.num}. ${(novos || []).includes(p.id) ? '*NOVO* ' : ''}${linhaMsg(p)}`).join('\n');
  }

  // ---------- Telas ----------
  function tela() {
    if (!D) return '<div class="empty">O Apps Script de teste ainda não tem o arquivo Equipe.gs. Siga o passo a passo de instalação.</div>';
    const d = dia(); if (!d.rotas.length && !d.fila.length) return `<div class="empty"><div class="big">∅</div>Sem rotas para ${DIAS_FULL[estado.dia]}.</div>`;
    const ruins = []; d.rotas.forEach((r) => pend(r).forEach((p) => { if (risco(p, p.prev)) ruins.push(`${titulo(p)} (Rota ${r.rota}, chega ${p.prev}, evento ${p.evento})`); }));
    const dec = []; d.rotas.forEach((r) => r.paradas.forEach((p) => { if (p.res && p.res.r === 'nao' && !p.res.adiada) dec.push({ id: p.id, n: titulo(p), t: `${p.op}, Rota ${r.rota}. ${p.res.motivo ? 'Motivo: ' + p.res.motivo + '. ' : ''}Informado por ${p.res.por}.` }); }));
    d.fila.forEach((f) => dec.push({ id: f.id, n: f.cliente, t: `${f.op}, veio de ${f.deData.slice(0, 5)}. Falta escolher a rota.` }));
    const todas = d.rotas.some((r) => abertas[estado.dia + r.rota]);
    const foram = D.adiadas.filter((a) => a.deData === d.data);
    if (ed && ed.tipo === 'quebra') return `<div class="ac">${quadro()}</div>`;
    return `<div class="ac"><div class="day-meta"><span class="title">${tituloDia(estado.dia)}</span><span class="count">${d.rotas.length} rotas</span></div>
      ${ruins.length ? `<div class="al">Chega com menos de 1h antes do evento: ${esc(ruins.join('; '))}.</div>` : ''}${erro && !ed ? `<div class="al">${esc(erro)}</div>` : ''}${msgs.length && msgR === 'topo' ? `<section class="ro"><div style="padding-top:14px">${mensagens()}</div></section>` : ''}
      <div class="fx" style="justify-content:space-between;margin-bottom:12px"><span></span>${btn('q', 'todas', todas ? 'Recolher todas' : 'Expandir todas')}</div>
      ${d.encFora ? `<div class="al">${d.encFora === 1 ? '1 encaixe ficou' : d.encFora + ' encaixes ficaram'} sem rota depois da última publicação. Decida na aba Encaixes.</div>` : ''}
      ${dec.length ? `<section class="ro" style="border:2px solid var(--amber);padding:14px;display:flex;flex-direction:column;gap:11px"><h2 style="margin:0">Para decidir</h2>${dec.map((x) => `<div class="fx"><div class="in"><b>${esc(x.n)}</b><span class="s">${esc(x.t)}</span></div>${btn('', 'adiar', 'Resolver', `data-i="${esc(x.id)}"`)}</div>`).join('')}</section>` : ''}
      ${d.rotas.map(cartao).join('')}
      ${foram.length ? `<h2>Adiadas</h2>${foram.map((a) => `<div class="lg"><b>${esc(a.cliente)}</b> foi para ${esc(a.paraData.slice(0, 5))}${a.paraRota ? ', Rota ' + esc(a.paraRota) : ', rota a definir'}. Motivo: ${esc(a.motivo)}.</div>`).join('')}<br>` : ''}</div>`;
  }
  const LIG = 'style="background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.1)"';
  function telaHist() {
    if (!hist) { if (!histErro) carregarHist(); return histErro ? `<div class="ac"><div class="al">${esc(histErro)}</div></div>` : '<div class="empty">Carregando o histórico...</div>'; }
    const ab = [['rotas', 'Histórico das rotas'], ['lac', 'Barris lacrados'], ['troca', 'Trocas e avarias'], ['log', 'Alterações do dia']], hoje = D && D.hoje || '';
    return `<div class="ac"><div class="day-meta"><span class="title">Histórico</span></div><div class="tb" style="margin-bottom:12px">${ab.map((x) => `<button data-ac="hAba" data-i="${x[0]}" aria-pressed="${hAba === x[0]}" ${hAba === x[0] ? LIG : ''}>${x[1]}</button>`).join('')}</div>
      <div class="fx" style="align-items:flex-end"><label style="flex:0 1 170px">Dia da rota<input type="date" id="ac-hdia" value="${hDia.split('/').reverse().join('-')}"></label>${hoje ? btn('g', 'hHoje', 'Hoje', hDia === hoje ? 'disabled' : '') : ''}${btn('g', 'hSemDia', 'Todos os dias', hDia ? '' : 'disabled')}
      <label style="flex:1 1 240px">${hAba === 'log' ? 'Buscar por nome, cliente ou rota' : 'Buscar pedido, cliente, vendedor ou equipe'}<input id="ac-busca" type="search" value="${esc(busca)}"></label></div>
      <div class="s" style="margin:8px 0 12px">Últimos ${hist.dias} dias. Limpar o painel não apaga o histórico.</div><div id="ac-hist">${listaHist()}</div></div>`;
  }
  let hAba = 'rotas', hDia = '';                              // hDia: dd/mm/aaaa, vazio = todos
  const hVazio = () => `<div class="empty">Nada encontrado${hDia ? ' em ' + esc(hDia) : ''}.${hDia && busca.trim() ? ' Toque em Todos os dias para buscar em todo o período.' : ''}</div>`;
  const hMais = (n, l) => l.length > n ? `<div class="s">Mostrando os ${n} mais recentes. Escolha um dia ou use a busca para achar os outros.</div>` : '';
  function listaLog(t) {
    const l = (hist.log || D && D.log || []).filter((x) => (!hDia || x.Data === hDia) && (!t || (x.Quem + ' ' + x.Texto).toLowerCase().includes(t)));
    return l.length ? `<div class="ro" style="padding:4px 14px">${l.slice(0, 300).map((x, k) => `<div class="lg fx" ${k ? '' : 'style="border-top:0"'}><span style="flex:1 1 260px"><span class="mo">${esc(x.Quando.slice(0, 5) + ' ' + x.Quando.slice(11))}</span> <b>${esc(x.Quem)}</b> ${esc(x.Texto)}${x.Data !== x.Quando.slice(0, 10) ? ` <span class="s">(rotas de ${esc(x.Data.slice(0, 5))})</span>` : ''}</span></div>`).join('')}</div>` + hMais(300, l) : hVazio();
  }
  // Quadro padrao do Historico: data, pedido e operacao em cima; cliente, empresa e rota embaixo; o detalhe a direita.
  const quadroHist = (h, dt) => `<div class="ro hc"><div class="cl2"><div class="hd"><span class="mo">${esc(h.data.slice(0, 5))}</span>${zero(h.pedido) ? '' : `<span class="mo">${esc(h.pedido)}</span>`}${op({ op: h.op })}</div><b>${esc(h.cliente)}</b><span class="s">${[h.empresa, h.vendedor].filter((v) => !zero(v)).map(esc).concat('Rota ' + esc(h.rota)).join(', ')}</span></div><div class="dt">${dt}</div></div>`;
  function listaTrocas(t) {
    const l = (hist.trocas || []).concat((hist.enderecos || []).map((x) => Object.assign({ end: true }, x))).sort((a, b) => (ordD(b.data) + b.quando.slice(11)).localeCompare(ordD(a.data) + a.quando.slice(11))).filter((x) => (!hDia || x.data === hDia) && (!t || [x.pedido, x.cliente, x.empresa, x.vendedor, x.quem, x.sai, x.entra, x.motivo, TROCAS.NOMES[x.tipo], x.end ? 'endereço ' + x.de + ' ' + x.para : '', 'rota ' + x.rota].join(' ').toLowerCase().includes(t)));
    const g = []; l.forEach((x) => { const u = g.find((q) => q[0].data === x.data && q[0].rota === x.rota && q[0].op === x.op && q[0].cliente === x.cliente && q[0].pedido === x.pedido); if (u) u.push(x); else g.push([x]); });      // um quadro por parada
    return g.length ? g.slice(0, 200).map((v) => quadroHist(v[0], v.map((x) => x.end ? `<div class="s"><b>Endereço da recolha</b></div>${cartaoEnd(x)}</div>` : `${saiu(x)}<div class="s">${qualBarril(x)}${quemTroca(x)}${x.reap ? ' ' + reapTxt(x) : ''}</div></div>`).join(''))).join('') + hMais(200, g) : hVazio();
  }
  function listaHist() {
    const t = busca.trim().toLowerCase(); if (hAba === 'log') return listaLog(t); if (hAba === 'troca') return listaTrocas(t);
    const soLac = hAba === 'lac', l = hist.linhas.filter((h) => (!hDia || h.Data === hDia) && (!t || Object.values(h).join(' ').toLowerCase().includes(t)) && (!soLac || (h.Lacrados && !/^nenhum$/i.test(h.Lacrados))));
    return (l.slice(0, 200).map((h) => quadroHist({ data: h.Data, pedido: h.Pedido, op: h.Operacao, cliente: h.Cliente, empresa: h.Empresa, vendedor: h.Vendedor, rota: h.Rota },
      `<span class="tg ${h.Resultado === 'ok' ? 'ok' : h.Adiada ? 'no' : 'nf'}">${h.Resultado === 'ok' ? 'Concluída' : h.Adiada ? 'Adiada para ' + esc(h.Adiada.slice(0, 5)) : 'Não realizada'}</span><div class="s" style="margin-top:5px">${h.Quando ? 'Às ' + esc(h.Quando.slice(11)) + ', por ' : 'Por '}${esc(h.Por)}.${h.Motivo ? ' ' + esc(h.Motivo) + '.' : ''}${corrigida(h.Registrado, h.HoraPor)}${h.Foto ? '' : ' Sem foto.'}</div>${h.Lacrados ? lacTxt(h.Lacrados) : ''}${h.Foto ? btn('', 'foto', nFotos(h.Foto) > 1 ? 'Ver 2 fotos' : 'Ver foto', `data-i="${esc(h.Foto)}"`) : ''}`)).join('') || hVazio()) + hMais(200, l);
  }
  async function carregarHist() {
    try { const r = await enviarServidor({ acao: 'ler_historico' }); if (!r.linhas) throw 0; hist = r; histErro = ''; } catch (_) { histErro = 'Não consegui carregar o histórico. Verifique a internet e abra a aba de novo.'; }
    if (estado.view === 'hist') render();
  }
  async function verFoto(ids) {
    const v = document.createElement('div'); v.className = 'ac-foto'; v.innerHTML = '<div class="fs"></div><button>Fechar</button>'; v.onclick = () => v.remove(); document.body.appendChild(v);
    const l = String(ids).split(',').filter(Boolean); if (l.length > 1) v.firstChild.classList.add('duas');
    l.forEach(async (id, k) => {
      const t = document.createElement('div'); t.textContent = 'Carregando a foto...'; v.firstChild.appendChild(t);
      try { const r = await enviarServidor({ acao: 'ler_foto', id }); if (!r.ok || !/^data:image\/jpeg;base64,/.test(r.foto)) throw r; const im = new Image(); im.alt = 'Foto ' + (k + 1) + ' da parada'; im.src = r.foto; t.replaceWith(im); } catch (e) { t.textContent = (e && e.mensagem) || 'Não consegui carregar a foto.'; }
    });
  }

  // ---------- Acoes ----------
  // ---------- Encaixes ----------
  const ENC_NAO = ['Rotas cheias', 'Não chega a tempo', 'Região fora das rotas', 'Sem equipamento disponível', 'Outro motivo'];
  let enc = null, encForm = null, encCarrega = false, encErro = '', encEv = '';   // encEv: data do evento, quando nao e a do dia aberto
  const encAlvo = () => encEv || dia().data, encSemRota = () => !Object.values(D.dias).some((d) => d.rotas.some((r) => !r.quebrou));
  const encId = (x) => (x.pedido ? x.pedido : '@enc' + x.chave) + '|' + x.op;
  const semAcento = (t) => String(t || '').toUpperCase().normalize('NFD').replace(/[^A-Z0-9]+/g, ' ').trim();
  async function encCarregar() {
    if (!quem) return; encCarrega = true; encErro = ''; const d = estado.dia, alvo = encEv; if (estado.view === 'enc') render(); let r = null;
    try { r = await enviarServidor({ acao: 'ac_enc_lista', dia: d, data: alvo }); } catch (_) {}
    encCarrega = false; if (d !== estado.dia || alvo !== encEv) return;
    if (r && r.ok) enc = r; else { encErro = r && r.codigo === 'ACAO' ? 'O Apps Script de teste ainda não tem o arquivo Encaixes.gs.' : r ? r.mensagem : 'Sem internet. Tente de novo.'; }
    if (estado.view === 'enc' && !encForm) render();
  }
  // Le a mensagem do espelho do pedido. CPF, e-mail, nascimento e pagamento sao ignorados.
  function lerEspelho(t) {
    const ls = t.replace(/[*_\u200e\u200f]/g, '').split(/\r?\n/).map((l) => l.trim()), o = novoEnc('colado'), v = {}; let sec = '';
    const hora = (s) => { const m = /(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(s || ''); return m ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : ''; };
    const data = (s) => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})/.exec(s || ''); return m ? `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3].length === 2 ? '20' + m[3] : m[3]}` : ''; };
    ls.forEach((l) => {
      if (!l) return; const cab = semAcento(l.split(/[:(]/)[0]), par = /^([^:]{2,30}):\s*(.*)$/.exec(l), k = par ? semAcento(par[1]) : '';
      if (/^PEDIDO /.test(cab) && !par) { const n = /\d{4,6}/.exec(l); if (n) o.pedido = n[0]; o.empresa = cab.replace(/^PEDIDO /, '').replace(/ ?\d+$/, ''); return; }
      if (/^(CONTRATANTE|BARRIS|CHOPEIRA|EVENTO|ENDERECO DO EVENTO|PAGAMENTO|EXTRAS|ADICIONAIS|OBSERVACOES|OBSERVACAO)$/.test(cab) && !(par && par[2])) { sec = cab; return; }
      const b = /(\d+)\s*x\s+(.+?)\s*(\d+)\s*L\b/i.exec(l); if (b && sec === 'BARRIS') { o.barris.push(emLinha(`${b[1]}x ${b[2]} ${b[3]}L`)); return; }
      const it = !/^(CONTRATANTE|EVENTO|ENDERECO DO EVENTO|PAGAMENTO)$/.test(sec) && !/^OBSERVAC/.test(sec) && /^[-•\s]*(\d+\s*x\s+.+)$/i.exec(l); if (it) { o.barris.push(emLinha(it[1].replace(/\s*[-–(]?\s*\+?\s*R\$.*$/, ''))); return; }
      if (sec === 'CHOPEIRA' && !par) { o.eq.txt = [o.eq.txt, 'Chopeira ' + l.replace(/\s*\(.*\)$/, '')].filter(Boolean).join(', '); return; }
      if (/^OBSERVAC/.test(sec) && !par) { v.OBS = [v.OBS, l].filter(Boolean).join('. '); return; }
      if (k) v[k] = par[2];
    });
    o.cliente = v.NOME || v.CLIENTE || ''; o.telefone = v.WHATSAPP || v.TELEFONE || v.CELULAR || ''; o.vendedor = v.VENDEDOR || ''; o.local = v.BAIRRO || '';
    if (!o.pedido) o.pedido = ((v.PEDIDO || v['N PEDIDO'] || v['NUMERO DO PEDIDO'] || '').match(/\d{4,6}/) || [''])[0];
    o.endereco = [v.ENDERECO || v.RUA, [v.BAIRRO, String(v.CIDADE || '').split('/')[0].trim()].filter(Boolean).join(', ')].filter(Boolean).join(' - ');
    o.evento = hora(v.HORARIO || v.HORA || v.INICIO); const e = v.ENTREGA || ''; o.partir = hora((/a partir d[eao]s?\s*(.*)/i.exec(e) || [])[1] || e);
    o.data = data(v.DATA || v['DATA DO EVENTO']); o.recolha = data(v.RECOLHA);
    o.op = /somente o barril|nuvemshop|ifood/i.test(v.MODALIDADE || '') ? 'ENTREGA' : 'MONTAGEM'; o.retira = /retira/i.test(v.ENTREGA || '');
    o.obs = [v['LOCAL DE MONTAGEM'] && 'Local de montagem: ' + v['LOCAL DE MONTAGEM'], v.COMPLEMENTO && 'Complemento: ' + v.COMPLEMENTO, v.OBS || v.OBSERVACAO || v.OBSERVACOES, ...[['ENTREGA', v.ENTREGA], ['RECOLHA', v.RECOLHA]].filter((d) => /dedicada/i.test(d[1] || '')).map((d) => `${d[0]} DEDICADA ${d[1].replace(/dedicada/i, '').replace(/[()]/g, ' ')}`.replace(/\s+/g, ' ').trim())].filter(Boolean).join('. ');
    o.achou = !!(o.cliente && o.endereco); return o;
  }
  const novoEnc = (origem) => ({ chave: Math.random().toString(36).slice(2).padEnd(8, 'x').slice(0, 8), pedido: '', op: 'MONTAGEM', cliente: '', empresa: '', vendedor: '', local: '', endereco: '', partir: '', evento: '', barris: [], eq: { chop: '', chops: [], txt: '', extr: '', cil: '' }, itens: '', telefone: '', recolha: '', obs: '', origem });
  function encLerColado() {
    const o = lerEspelho(encForm.texto || ''); if (!o.achou) { encForm.erro = 'Não encontrei nome e endereço nessa mensagem. Confira se colou o espelho inteiro'; return render(); }
    encForm = { modo: 'form', x: o, avisos: [] }; const abreForm = () => { encForm.x = encEditavel(encForm.x); };
    if (!o.data) encForm.avisos.push('A mensagem não traz a data do evento. Preencha abaixo.');
    const igual = enc.itens.find((i) => semAcento(i.cliente) === semAcento(o.cliente)); if (igual && !o.pedido) { encForm.x = Object.assign({}, igual); encForm.avisos.push(`Este pedido também está na planilha do site, com o número ${igual.pedido}. Usei os dados de lá.`); }
    const feito = enc.feitos.find((i) => semAcento(i.p.cliente) === semAcento(o.cliente)); if (feito) encForm.avisos.push(feito.estado === 'ok' ? `Já existe um encaixe deste cliente na Rota ${feito.rota}.` : 'Um encaixe deste cliente já foi recusado hoje.');
    if (!encForm.x.pedido) encForm.avisos.push('A mensagem não traz o número do pedido. Se souber, preencha: evita duplicar quando ele entrar na planilha de rotas.');
    abreForm(); render();
  }
  // "12x Lata IPA 473ml" -> linha de produto
  function emLinha(t) { const m = /^\s*(\d+)\s*x\s+(.+)$/i.exec(t); return { q: m ? m[1] : 1, p: (m ? m[2] : t).trim().toUpperCase(), n: '' }; }
  // Copia para o formulario: sempre com pelo menos uma linha de barril (pedido antigo so tem as quantidades).
  function encEditavel(x) {
    const b = x.barris && x.barris.length ? x.barris : [10, 20, 30, 50].filter((t) => Number(x['B' + t]) > 0).map((t) => ({ q: x['B' + t], p: '', t, n: '' }));
    const eq = Object.assign({ extr: '', cil: '', txt: '' }, x.eq), its = String(x.itens || '').split(/,\s*/).filter(Boolean);
    its.filter((t) => /^chopeira/i.test(t)).forEach((t) => { if (!eq.txt) eq.txt = t; });       // encaixes salvos antes, com tudo em texto
    const ls = b.map((y) => ({ q: y.q, p: desc(y), n: y.n || '' })).concat(its.filter((t) => !/^chopeira/i.test(t)).map(emLinha));
    const ch = (eq.chops && eq.chops.length ? eq.chops : eq.chop ? nums(eq.chop).map((n) => ({ t: tipoChop(eq.txt), n })) : [{ t: tipoChop(eq.txt), n: '' }]).map((c) => Object.assign({}, c));
    return Object.assign({}, x, { itens: '', eq: Object.assign(eq, { chops: ch }), barris: ls.length ? ls : [{ q: '', p: '', n: '' }] });
  }
  const encTxtItens = (x) => (x.barris || []).map((b) => `${b.q}x ${desc(b)}`).concat(x.itens || [], chopsDe(x.eq).map((c) => [c.t, c.n].filter(Boolean).join(' '))).join(', ') || encQtd(x);
  const encSoltos = (x) => (x.barris || []).filter((b) => !+b.t).map((b) => `${b.q}x ${b.p}`).concat(x.itens || []).join(', ');
  function encAnalisar(x) {                                 // abre as rotas lado a lado com o pedido novo
    const p = Object.assign({}, x, { id: encId(x), res: null, prev: '', sede: false }), listas = {}; dia().rotas.forEach((o) => { if (!o.quebrou) listas[o.rota] = pend(o).map((q) => q.id); });
    ed = { tipo: 'quebra', enc: p, rota: '', listas, dest: {}, oculta: {}, ids: [p.id], sede: {} }; sim = null; erro = ''; render();
  }
  const encQtd = (p) => [10, 20, 30, 50].filter((t) => Number(p['B' + t]) > 0).map((t) => `${p['B' + t]}x ${t}L`).join(', ');
  function encTexto(p, r) {
    return `*Encaixe ${r ? 'confirmado e Painel atualizado' : 'não confirmado'}*\n\n${p.cliente}${p.pedido ? ' #' + p.pedido : ''}\n${[p.local, zero(p.evento) ? '' : 'evento ' + evTxt(p)].filter(Boolean).join(', ')}\n${r ? `Rota ${r.rota}, ${diaTxt(dia().data)}, ${equipeTxt(r)}` : 'Motivo: ' + p.motivo}`;
  }
  const equipeTxt = (r) => [r.motorista, r.ajudante].filter((n) => !zero(n)).join(' / ') || 'sem equipe';
  function encItem(x, k) {
    const i = `data-i="${k}"`, sr = encSemRota(), nao = encForm && encForm.modo === 'nao' && encForm.k === k, livre = !encForm;
    return `<div class="li" style="--c:${COR[opClass(x.op)]}"><div class="in bk"><div class="hd" style="grid-column:1/-1">${linkPed('en' + k, x, null, x)}${op(x)}${dedic(x)}</div><b class="nm" style="grid-column:1">${esc(x.cliente)}</b>
      <div class="mid">${dados3(x)}<div class="hs d2"><div><span>A partir</span><b class="mo">${zero(x.partir) ? '-' : esc(x.partir)}</b></div><div><span>Evento</span><b class="mo">${zero(x.evento) ? '-' : esc(evTxt(x))}</b></div></div></div>
      <div class="ex">${encTxtItens(x) ? `<div class="pq">${esc(encTxtItens(x))}</div>` : ''}${avisos(x)}${x.retira ? '<span class="tg no cd">Cliente retira na sede</span>' : ''}${x.semRota ? '<span class="tg ru cd">Estava em uma rota que saiu do painel</span>' : ''}${x.op === 'RECOLHA' ? '<span class="tg cd">Recolha de um encaixe</span>' : ''}</div>
      <div class="di" style="grid-row:2/span 3"><button class="bt p" data-ac="encVer" ${i} ${livre && !sr ? '' : 'disabled'}>Ver nas rotas</button><button class="bt" data-ac="encEdita" ${i} ${livre ? '' : 'disabled'}>Completar dados</button><button class="bt" data-ac="encNao" ${i} ${livre ? '' : 'disabled'}>Não dá</button></div></div>
      ${nao ? `<div class="cx" style="flex:1 1 100%;margin:0"><div class="fx"><label>Por que não dá?<select data-en="mot">${opt('', 'Escolha o motivo', encForm.mot)}${ENC_NAO.map((m) => opt(m, m, encForm.mot)).join('')}</select></label>${encForm.mot === 'Outro motivo' ? `<label>Escreva em poucas palavras<input type="text" maxlength="80" data-en="txt" value="${esc(encForm.txt)}"></label>` : ''}</div>${falhaTxt()}<div class="ig">${btn('p g', 'encSNao', ocupado ? 'Salvando...' : 'Salvar', ocupado ? 'disabled' : '')}${btn('g', 'encFecha', 'Cancelar')}</div></div>` : ''}</div>`;
  }
  const eqCampos = (x) => `<h3>Equipamentos</h3>${x.eq.txt ? `<div class="s">No pedido: <b>${esc(x.eq.txt)}</b></div>` : ''}
      <div class="gr ch"><span>Tipo da chopeira</span><span>Nº da chopeira</span><span></span>${x.eq.chops.map((q, k) => `<select data-eb="ch${k}:t" aria-label="Tipo da chopeira">${opt('', 'Escolha', q.t)}${CHOPEIRAS.map((t) => opt(t, t, q.t)).join('')}</select><input data-eb="ch${k}:n" maxlength="40" placeholder="E34" aria-label="Número da chopeira" value="${esc(q.n)}">${x.eq.chops.length > 1 ? `<button class="bt i" data-ac="encTiraCh" data-i="${k}" aria-label="Remover chopeira ${k + 1}">${ic('tira')}</button>` : '<span></span>'}`).join('')}</div>
      <div>${btn('', 'encMaisCh', 'Adicionar chopeira')}</div>
      <div class="fx">${[['extr', 'Nº da extratora', '32, 33'], ['cil', 'Nº do cilindro', 'BF 12']].map((q) => `<label>${q[1]}<input data-eb="eq:${q[0]}" maxlength="80" placeholder="${q[2]}" value="${esc(x.eq[q[0]])}"></label>`).join('')}</div>`;
  function encFormHtml() {
    if (encForm.modo === 'colar') return `<section class="ro"><div class="cx" style="margin:0"><label>Cole aqui a mensagem do pedido<textarea data-en="texto" rows="9" placeholder="PEDIDO CHOPP IN&#10;&#10;CONTRATANTE&#10;Nome: ...">${esc(encForm.texto || '')}</textarea></label><div class="s">CPF, e-mail, nascimento e pagamento são descartados.</div>${encForm.erro ? `<div class="al">${esc(encForm.erro)}</div>` : ''}<div class="ig">${btn('p g', 'encLer', 'Ler mensagem')}${btn('g', 'encFecha', 'Cancelar')}</div></div></section>`;
    const x = encForm.x, c = (k, t, o) => `<label style="${o && o.w ? 'flex:1 1 ' + o.w : ''}">${t}<input data-en="${k}" value="${esc(x[k] == null ? '' : x[k])}" ${o && o.n ? 'type="number" min="0" max="99" inputmode="numeric"' : `type="text" maxlength="${o && o.m || 90}"`} ${o && o.p ? `placeholder="${o.p}"` : ''}></label>`;
    return `<section class="ro"><div class="cx enf" style="margin:0"><b style="font-size:15px">Confira os dados</b>${encForm.avisos.map((a) => `<div class="av">${esc(a)}</div>`).join('')}
      <div class="fx">${c('cliente', 'Cliente', { w: '100%' })}${c('endereco', 'Endereço (rua, número - bairro, cidade)', { w: '100%', m: 160 })}${c('local', 'Bairro')}${c('telefone', 'Telefone', { m: 25 })}
      <label>Operação<select data-en="op">${['MONTAGEM', 'ENTREGA', 'RECOLHA'].map((o) => opt(o, o[0] + o.slice(1).toLowerCase(), x.op)).join('')}</select></label>${c('pedido', 'Nº do pedido (se souber)', { m: 8 })}${c('empresa', 'Empresa', { m: 30 })}${c('vendedor', 'Vendedor', { m: 40 })}
      ${x.op === 'RECOLHA' ? '' : c('data', 'Data do evento', { w: '130px', p: 'dd/mm/aaaa', m: 10 })}${c('partir', 'A partir', { w: '110px', p: '08:00', m: 5 })}${c('evento', 'Evento', { w: '110px', p: '17:00', m: 5 })}${x.op === 'RECOLHA' ? '' : c('recolha', 'Data da recolha', { w: '130px', p: 'dd/mm/aaaa', m: 10 })}</div>
      <h3>Produtos</h3><datalist id="enc-prod">${produtos().map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      ${enc && enc.semLista ? '<div class="av">Não encontrei produtos na aba Produtos da planilha do painel. As sugestões vêm dos pedidos do site e dos barris publicados.</div>' : ''}
      <div class="gr pr"><span>Qtd.</span><span>Produto</span><span>Nº do barril</span><span></span>${x.barris.map((b, k) => `<input data-eb="${k}:q" type="number" min="1" max="99" inputmode="numeric" aria-label="Quantidade" value="${esc(b.q)}"><input data-eb="${k}:p" list="enc-prod" maxlength="80" placeholder="Digite parte do nome e escolha na lista" aria-label="Produto" value="${esc(b.p)}">${tam(b) ? `<input data-eb="${k}:n" maxlength="160" placeholder="FB 50001, FB 50002" aria-label="Número do barril" value="${esc(b.n)}">` : '<span></span>'}${x.barris.length > 1 ? `<button class="bt i" data-ac="encTira" data-i="${k}" aria-label="Remover produto ${k + 1}">${ic('tira')}</button>` : '<span></span>'}`).join('')}</div>
      <div>${btn('', 'encMais', 'Adicionar produto')}</div>
      ${eqCampos(x)}
      <div class="s">Mais de um número no mesmo campo: separe por vírgula. O que ainda não souber, deixe em branco: dá para informar depois, no Acompanhamento.</div>
      <div class="fx">${c('obs', 'Observação para o freteiro', { m: 400, w: '100%' })}</div>
      ${encForm.erro ? `<div class="al">${esc(encForm.erro)}</div>` : ''}<div class="ig">${btn('p g', 'encSegue', 'Ver nas rotas', encSemRota() ? 'disabled' : '')}${btn('g', 'encFecha', 'Cancelar')}</div></div></section>`;
  }
  const produtos = () => (enc && enc.produtos) || [];
  // Aviso, sem travar: o dia da rota nao e o do evento.
  function encDif(x) {
    const ev = x.op === 'RECOLHA' ? '' : x.data, r = dia().data; if (!ev || ev === r || !/^\d{2}\/\d{2}\/\d{4}$/.test(ev)) return '';
    return ordD(ev) < ordD(r) ? `<div class="al" style="margin:0">Atenção: a rota escolhida (${esc(diaTxt(r))}) é depois do evento (${esc(diaTxt(ev))}).</div>` : `<div class="av">Evento: ${esc(diaTxt(ev))}. O pedido vai entrar na rota de <b>${esc(diaTxt(r))}</b>.</div>`;
  }
  // Dias que podem receber o pedido: de hoje ate a data do evento, com rotas publicadas (da para antecipar a montagem).
  // Recolha: da data dela em diante. Evento que ja passou (so acontece no teste): o dia dele e a vespera.
  function encDias(x) {
    const t = Object.keys(D.dias).filter((k) => D.dias[k].rotas.some((r) => !r.quebrou)).sort((a, b) => ordD(D.dias[a].data).localeCompare(ordD(D.dias[b].data)));
    const o = (k) => ordD(D.dias[k].data), hoje = ordD(D.hoje || dia().data), alvo = ordD(x.data || encAlvo()), passou = alvo < hoje;
    if (x.op === 'RECOLHA') return t.filter((k) => o(k) >= (passou ? alvo : hoje));
    const [a, m, d] = [alvo.slice(0, 4), alvo.slice(4, 6), alvo.slice(6)], v = new Date(+a, +m - 1, +d - 1, 12), vesp = `${v.getFullYear()}${String(v.getMonth() + 1).padStart(2, '0')}${String(v.getDate()).padStart(2, '0')}`;
    return t.filter((k) => o(k) <= alvo && o(k) >= (passou ? vesp : hoje));
  }
  // O quadro pode abrir as rotas de outro dia; ao fechar, a tela volta para o dia que estava aberto.
  let encVolta = '';
  function voltaDia() { if (encVolta) { estado.dia = encVolta; encVolta = ''; } }
  function encAbre(x) {
    const ds = encDias(x), falta = `Nenhuma rota publicada ${x.op === 'RECOLHA' ? 'a partir da data da recolha' : 'entre hoje e a data do evento'}. O encaixe libera depois da publicação.`;
    if (!ds.length) { if (encForm) encForm.erro = falta; else erro = falta; return render(); }
    const quer = x.op === 'RECOLHA' ? encAlvo() : x.data || encAlvo(), ate = ds.filter((k) => ordD(D.dias[k].data) <= ordD(quer));
    encVolta = estado.dia; estado.dia = ate[ate.length - 1] || ds[0]; encAnalisar(x);
  }
  function telaEnc() {
    if (!D) return tela(); if (ed && ed.enc) return `<div class="ac">${quadro()}</div>`;
    const topo = `<div class="day-meta"><span class="title">Encaixes</span><span class="count">${enc && enc.dia === estado.dia && enc.data === encAlvo() ? enc.itens.length + ' para decidir' : ''}</span></div><div class="fx" style="margin-bottom:12px"><label style="flex:0 1 210px">Pedidos com evento em<input type="date" id="enc-data" value="${encAlvo().split('/').reverse().join('-')}"></label></div>`;
    if (!enc || enc.dia !== estado.dia || enc.data !== encAlvo()) { if (!encCarrega && !encErro) setTimeout(encCarregar); return `<div class="ac">${topo}${encErro ? `<div class="al">${esc(encErro)}</div>${btn('', 'encAtual', 'Tentar de novo')}` : '<div class="empty">Buscando pedidos...</div>'}</div>`; }
    return `<div class="ac">${topo}<div class="fx" style="margin-bottom:12px"><div class="tb" style="flex:0 1 auto"><button data-ac="encColar">${ic('copiar')}Colar mensagem</button><button data-ac="encAtual">${ic('reabrir')}${encCarrega ? 'Atualizando...' : 'Atualizar'}</button></div></div>
      ${encSemRota() ? '<div class="av" style="margin-bottom:12px">Nenhuma rota publicada no painel. O encaixe libera depois da publicação.</div>' : ''}${encErro || (erro && !encForm) ? `<div class="al">${esc(encErro || erro)}</div>` : ''}${enc.aviso ? `<div class="al">${esc(enc.aviso)}</div>` : ''}${msgs.length && msgR === 'enc' ? `<section class="ro"><div style="padding-top:14px">${mensagens()}</div></section>` : ''}${encForm && encForm.modo !== 'nao' ? encFormHtml() : ''}
      <h2>Para decidir</h2>${enc.itens.length ? `<section class="ro ls">${enc.itens.map(encItem).join('')}</section>` : '<div class="s" style="margin-bottom:16px">Nenhum pedido do site esperando neste dia. Se o pedido veio pelo grupo, use Colar mensagem.</div>'}
      ${enc.feitos.length ? `<h2>Decididos</h2><section class="ro ls">${enc.feitos.map((f) => `<div class="li f" style="--c:${COR[opClass(f.p.op)]}"><div class="in"><div class="hd">${linkPed('ef' + f.p.id, f.p, null, f.p)}${op(f.p)}</div><b>${esc(f.p.cliente)}</b><div class="s">${f.excel ? 'Já veio pela planilha de rotas.' : `${f.estado === 'ok' ? 'Encaixado' : 'Recusado'} por ${esc(f.quem)}${f.quando ? ' às ' + esc(f.quando.slice(11)) : ''}.${f.motivo ? ' Motivo: ' + esc(f.motivo) + '.' : ''}`}</div></div><div class="di"><span class="tg ${f.estado === 'ok' ? 'ok' : 'no'}">${f.estado === 'ok' ? 'Rota ' + esc(f.rota) + (f.data && f.data !== dia().data ? ', ' + esc(f.data.slice(0, 5)) : '') : 'Não encaixado'}</span>${f.excel || encForm || (f.estado === 'ok' && !f.dia) ? '' : btn('', 'encDesf', 'Desfazer', `data-i="${esc(f.p.id)}" data-r="${esc(f.dia || estado.dia)}"`)}</div></div>`).join('')}</section>` : ''}</div>`;
  }
  function encClique(a, i, n) {
    if (a === 'encAtual') return encCarregar(); erro = encErro = '';
    if (a === 'encFecha') { encForm = null; return render(); } if (a === 'encColar') { msgs = []; encForm = { modo: 'colar' }; return render(); } if (a === 'encNovo') { msgs = []; encForm = { modo: 'form', x: encEditavel(Object.assign(novoEnc('digitado'), { data: encAlvo() })), avisos: [] }; return render(); }
    if (a === 'encLer') return encLerColado(); if (a === 'encVer') return encAbre(enc.itens[i]); if (a === 'encQDia') { if (n === estado.dia) return; const x = ed.enc; estado.dia = n; return encAnalisar(x); } if (a === 'encNao') { msgs = []; encForm = { modo: 'nao', k: +i, mot: '', txt: '' }; return render(); }
    if (a === 'encEdita') { msgs = []; encForm = { modo: 'form', x: encEditavel(enc.itens[i]), avisos: [] }; render(); const f = document.querySelector('.ac .cx'); if (f) f.scrollIntoView({ block: 'center' }); return; }
    if (a === 'encMais') { encForm.x.barris.push({ q: '', p: '', n: '' }); return render(); } if (a === 'encTira') { encForm.x.barris.splice(+i, 1); return render(); }
    if (a === 'encMaisCh') { encAlvoEq().eq.chops.push({ t: '', n: '' }); return render(); } if (a === 'encTiraCh') { encAlvoEq().eq.chops.splice(+i, 1); return render(); }
    if (a === 'encSegue') {
      const x = encForm.x, h = (v) => !v || /^\d{1,2}\s*[:hH]\s*(\d{2})?$/.test(v.trim());
      encForm.erro = !x.cliente.trim() || !x.endereco.trim() ? 'Informe cliente e endereço.' : !h(x.partir) || !h(x.evento) ? 'Escreva a hora assim: 08:00.' : x.recolha && !/^\d{1,2}\/\d{1,2}\/(\d{2}|\d{4})$/.test(x.recolha) ? 'Escreva a data da recolha assim: 26/12/2026.' : x.op !== 'RECOLHA' && !/^\d{1,2}\/\d{1,2}\/(\d{2}|\d{4})$/.test(x.data || '') ? 'Escreva a data do evento assim: 26/12/2026.' : x.pedido && !/^\d{3,8}$/.test(x.pedido.trim()) ? 'O número do pedido só tem algarismos.' : '';
      const bs = x.barris.filter((b) => b.q || b.p.trim() || b.n.trim()).map((b) => { const t = tam(b), n = t ? b.n.trim().toUpperCase() : ''; return { q: Math.max(+b.q || 1, nums(n).length), p: b.p.trim().toUpperCase(), t, n }; });
      if (!encForm.erro && bs.some((b) => !b.p)) encForm.erro = 'Escreva o nome do produto.';
      if (encForm.erro) return render(); x.pedido = x.pedido.trim(); const y = Object.assign({}, x, { barris: bs, eq: Object.assign({}, x.eq, { chops: x.eq.chops.map((c) => ({ t: c.t, n: c.n.trim().toUpperCase() })).filter((c) => c.t || c.n), chop: x.eq.chops.map((c) => c.n.trim().toUpperCase()).filter(Boolean).join(', ') }), data: x.op === 'RECOLHA' ? '' : x.data.split('/').map((v, k) => k < 2 ? v.padStart(2, '0') : v.length === 2 ? '20' + v : v).join('/') }); [10, 20, 30, 50].forEach((t) => { y['B' + t] = bs.reduce((s, b) => s + (b.t === t ? b.q : 0), 0); }); return encAbre(y);
    }
    const depois = (txt) => () => { encForm = null; msgR = 'enc'; msgs = txt(); encCarregar(); };
    if (a === 'encSNao') { const x = enc.itens[encForm.k], m = encForm.mot === 'Outro motivo' ? encForm.txt.trim() : encForm.mot; if (!m) { erro = 'Informe o motivo.'; return render(); } return gravar({ acao: 'ac_enc_nao', parada: x, motivo: m, data: encAlvo() }, depois(() => [{ t: 'Mensagem para o comercial', txt: encTexto(Object.assign({}, x, { motivo: m })) }])); }
    if (a === 'encDesf') return gravar({ acao: 'ac_enc_desfazer', id: i, dia: n }, depois(() => []));
  }
  function encSalvar() {
    const x = ed.enc, n = ed.dest[x.id], pos = ed.listas[n].indexOf(x.id);
    gravar({ acao: 'ac_encaixar', rota: n, pos, parada: x }, () => { encForm = null; msgR = 'enc'; msgs = [{ t: 'Mensagem para o comercial', txt: `${encTexto(x, rota(n))}\n\n${ordemTxt(n)}` }]; voltaDia(); encCarregar(); });
  }
  document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.en; if (!k || !encForm) return; if (encForm.x) encForm.x[k] = e.target.value; else encForm[k] = e.target.value; });
  const encAlvoEq = () => ed && ed.q ? ed.q : encForm && encForm.x;      // encaixe ja feito (Alteracoes) ou em preenchimento
  const encBarril = (e) => { const k = e.target.dataset && e.target.dataset.eb, x = encAlvoEq(); if (!k || !x) return; const [a, b] = k.split(':'); (a === 'eq' ? x.eq : a.startsWith('ch') ? x.eq.chops[a.slice(2)] : a.startsWith('be') ? barrisEq()[a.slice(2)] : x.barris[a])[b] = e.target.value; if (b === 'p' && a >= 0) { encForm.x.barris[a].t = 0; if (e.type === 'change') setTimeout(encBarrilTela); } };
  // Trocou o produto: mostra ou esconde o numero do barril, sem perder o campo em que a pessoa esta.
  function encBarrilTela() { if (!encForm || !encForm.x) return; const f = document.activeElement, k = f && f.dataset && f.dataset.eb; render(); const n = k && document.querySelector(`[data-eb="${k}"]`); if (n) n.focus(); }
  document.addEventListener('input', encBarril); document.addEventListener('change', encBarril);
  // Filtro por data do evento. Se a data e de um dia do painel, a aba do dia acompanha.
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'enc-data' || !/^20\d\d-/.test(e.target.value)) return; const v = e.target.value.split('-').reverse().join('/'), k = Object.keys(D.dias).find((x) => D.dias[x].data === v);
    if (k) return setDia(k); if (!podeSair()) return; encEv = v; enc = encForm = null; encErro = erro = ''; msgs = []; render();
  });
  document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.en; if (encForm && (k === 'mot' || k === 'op' || k === 'data')) render(); });

  // Telefone e observacao no detalhe do pedido.
  async function contato(p) {
    const c = document.getElementById('ac-cont'), ped = p.pedido || (/^@enc/.test(p.id || '') ? p.id.split('|')[0] : ''); if (!c || !(ped || p.local)) return;
    let r = p.local ? { ok: true, tel: p.local.telefone, obs: p.local.obs, itens: encSoltos(p.local), pgto: p.local.pgto, consig: p.local.consig } : null;
    if (!r) { c.innerHTML = '<div class="s">Buscando o contato...</div>'; try { r = await enviarServidor({ acao: 'ac_contato', pedido: ped, op: p.op }); } catch (_) {} }
    if (!document.body.contains(c)) return;
    let n = r && r.tel ? r.tel.split(/\/|;|,/)[0].replace(/\D/g, '').replace(/^0+/, '') : ''; if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
    if (/^\d{2}[6-9]\d{7}$/.test(n)) n = n.slice(0, 2) + '9' + n.slice(2);   // celular antigo, sem o 9
    const br = n.length === 10 || n.length === 11, z = br ? '55' + n : n, tel = br ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : r && r.tel;
    c.innerHTML = (r && r.itens ? `<div class="eqm-line"><span class="lbl">Itens</span>${esc(r.itens)}</div>` : '') + (r && avisos(r) ? `<div style="margin-bottom:11px">${avisos(r)}</div>` : '') + (!r || !r.ok ? `<div class="al">${esc(r ? r.mensagem : 'Sem internet.')}</div>` : `<div class="ctl">Contato cliente: ${r.tel ? `<b class="mo">${esc(tel)}</b>` : 'não informado'}</div>${r.tel ? `<div class="ig"><a class="bt" href="tel:+${z}">${ic('fone')}Ligar</a><a class="bt w" href="https://wa.me/${z}" target="_blank" rel="noopener">${ic('zap')}WhatsApp</a></div>` : ''}${r.obs ? `<div class="eqm-eqt" style="margin:15px 0 6px">OBS Pedido</div><div class="tx ob">${esc(r.obs)}</div>` : ''}`);
  }

  function comeca(tipo, x) {
    erro = ''; sim = null; msgs = [];
    if (tipo === 'ordem') ed = { tipo, rota: x.rota, lista: pend(rota(x.rota)).map((p) => p.id), voltar: [] };
    if (tipo === 'hora') { const r = rota(x.rota); ed = { tipo, rota: x.rota, ini: r.inicio, fim: r.termino }; }
    if (tipo === 'fechar') ed = { tipo, rota: achar(x.id).r.rota, id: x.id, r: 'ok', mot: '', txt: '', fotos: [], hora: horaJa(), hora0: horaJa(), foi: (pend(achar(x.id).r).filter((p) => !p.sede)[0] || {}).id === x.id ? '1' : '' };
    if (tipo === 'quando') { const a = achar(x.id); ed = { tipo, rota: a.r.rota, id: x.id, hora: a.p.res.quando.slice(11) }; }
    if (tipo === 'troca') ed = { tipo, rota: achar(x.id).r.rota, id: x.id, l: [TROCAS.nova()], aba: podeEncEq(achar(x.id).p) && faltaEq(achar(x.id).p) ? 'enc' : 'eq', e: endIni(achar(x.id).p), q: podeEncEq(achar(x.id).p) ? encEditavel(achar(x.id).p) : null };
    if (tipo === 'desfEnc') ed = { tipo, rota: achar(x.id).r.rota, id: x.id };
    if (tipo === 'equipe') { const r = rota(x.rota); ed = { tipo, rota: x.rota, mot: zero(r.motorista) ? '' : r.motorista, aju: zero(r.ajudante) ? '' : r.ajudante }; }
    if (tipo === 'adiar') return adAbre(x.id);
    if (tipo === 'quebra') abrirQuadro(x.rota);
    if (tipo === 'ordem' || tipo === 'quebra') reservar(x.rota);
    if (tipo === 'enc') { ed = null; encCarregar(); return; }
    if (tipo === 'reabrir') { ed = null; gravar({ acao: 'ac_reabrir', id: x.id }); return; }
    if (tipo === 'acesso') { ed = null; acesso(x.rota); return; }
    render();
  }
  const horaJa = () => { const d = new Date(); return [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':'); };
  const pede = (tipo, x) => comeca(tipo, x);

  // Nada vem preenchido: quem altera escolhe a rota e a posicao de cada parada.
  function abrirQuadro(n) {
    const r = rota(n), listas = {}; dia().rotas.forEach((o) => { if (o.rota !== r.rota && !o.quebrou) listas[o.rota] = pend(o).map((p) => p.id); });
    ed = { tipo: 'quebra', rota: r.rota, listas, dest: {}, oculta: {}, ids: pend(r).filter((p) => !(p.sede && D.sedeFica)).map((p) => p.id), sede: {} };
  }
  function simQuebra() { const l = {}; dia().rotas.forEach((o) => { if (ed.listas[o.rota] && (ed.listas[o.rota].length !== pend(o).length || ed.listas[o.rota].some((id) => ed.ids.includes(id)))) l[o.rota] = ed.listas[o.rota]; }); if (Object.keys(l).length) pedirSim(l); }

  async function reservar(n) {
    try { const r = await enviarServidor({ acao: 'ac_reservar', dia: estado.dia, rota: n }); if (!r.ok) { ed = null; erro = r.mensagem; render(); } } catch (_) {}
  }
  const pdia = () => estado.dia;
  async function gravar(corpo, fim) {
    if (ocupado) return; ocupado = true; erro = ''; render(); const d = pdia();
    try {
      const r = await enviarServidor(Object.assign({ dia: d }, corpo));
      if (r.ok) { ed = null; sim = null; hist = null; receberTudo(r); if (fim) fim(r); }
      else { erro = r.mensagem || 'Não consegui salvar.'; if (r.codigo === 'MUDOU') { ed = null; await atualizar(true); } }
    } catch (_) { erro = 'Não consegui salvar. Verifique a internet e tente de novo.'; }
    if (!ed) voltaDia(); ocupado = false; render();
  }
  function receberTudo(r) { if (r.acomp) D = r.acomp; if (r.rotas) reconstruir(r.rotas, r.status); }
  async function acesso(n) {
    ocupado = true; render();
    try { const r = await enviarServidor({ acao: 'ac_acesso', dia: estado.dia, rota: n }); if (r.ok) { msgR = n; msgs = [{ t: `Acesso da Rota ${n}`, txt: `*Rota ${n}, ${DIAS_FULL[estado.dia].toLowerCase()} ${r.data.slice(0, 5)}*\n\nAbra o link para ver as paradas e dar baixa:\n${new URL('equipe/', location.href.split('#')[0])}#${r.codigo}\nO link vale só para esta rota.${r.abre ? ` Ele abre às ${r.abre}.` : ''}` }]; } else erro = r.mensagem; } catch (_) { erro = 'Não consegui gerar o acesso. Verifique a internet.'; }
    ocupado = false; render();
  }
  // Tela Rotas: a mesma hora da coluna Agora do Acompanhamento. Parada ja informada mostra a hora em que foi feita.
  function agoraDe(p, num) {
    const r = D && D.dias[estado.dia] && D.dias[estado.dia].rotas.find((o) => String(o.rota) === String(num)), v = (s) => zero(s) ? '' : String(s), vago = { rotulo: 'Agora', hora: '-' }; if (!r) return vago;
    const l = r.paradas.filter((o) => v(o.pedido) === v(p.pedido) && o.op === p.op && o.cliente === p.cliente), q = l.length > 1 ? l.find((o) => v(o.previo) === v(p.previo)) || l[0] : l[0]; if (!q) return vago;
    return q.res ? { rotulo: q.res.r === 'ok' ? 'Conclusão' : 'Tentativa', hora: esc((q.res.quando || '').slice(11) || '-') } : { rotulo: 'Agora', hora: esc(q.prev || '-') };
  }
  const horasDoDia = () => D && D.dias[estado.dia] ? JSON.stringify(D.dias[estado.dia].rotas.map((r) => r.paradas.map((q) => [q.prev, q.res && q.res.quando]))) : '';
  async function atualizar(quieto) {
    try { const t = await lerServidor(); const antes = JSON.stringify(STATUS_MAP) + ULTIMA_ATUALIZACAO + horasDoDia(); D = t.acomp || null; reconstruir(t.rotas, t.status, t); if (!ed && estado.view === 'acomp') render(); if (estado.view === 'rotas' && antes !== JSON.stringify(STATUS_MAP) + ULTIMA_ATUALIZACAO + horasDoDia() && !document.querySelector('.eqm-back.on')) redesenharRotas(); } catch (_) { if (!quieto) { erro = 'Sem internet. Mostrando os dados de antes.'; render(); } }
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ac]'); if (!b) return; const a = b.dataset.ac, i = b.dataset.i, n = b.dataset.r;
    if (a === 'ped') return openPedidoModal(i); if (a === 'foto') return verFoto(i);
    if (a === 'abre') { const k = estado.dia + n; abertas[k] = !abertas[k]; } if (a === 'todas') { const f = !dia().rotas.some((r) => abertas[estado.dia + r.rota]); dia().rotas.forEach((r) => { abertas[estado.dia + r.rota] = f; }); }
    if (a === 'fotoArq') return pedirFoto((f) => { if (i) return gravar({ acao: 'ac_foto', id: i, foto: f }); if (ed && ed.fotos && ed.fotos.length < 2) { ed.fotos.push(f); erro = ''; render(); } });
    if (a === 'fotoTira') { ed.fotos.splice(+i, 1); return render(); }
    if (['ordem', 'quebra', 'hora', 'acesso', 'equipe'].includes(a)) return pede(a, { rota: n }); if (['fechar', 'reabrir', 'adiar', 'quando', 'troca', 'desfEnc'].includes(a)) return pede(a, { id: i });
    if (a === 'fechaMsg') msgs = [];
    if (a === 'cancelar') { if (ed && !ed.enc && (ed.tipo === 'ordem' || ed.tipo === 'quebra')) enviarServidor({ acao: 'ac_liberar', dia: encVolta || estado.dia }).catch(() => {}); ed = sim = null; erro = ''; voltaDia(); }
    if (a === 'copiar') { try { await navigator.clipboard.writeText(msgs[i].txt); b.textContent = 'Copiada'; } catch (_) { b.textContent = 'Selecione o texto e copie'; } return; }
    if (a === 'sobe' || a === 'desce') { const l = ed.lista, k = l.indexOf(i), z = k + (a === 'sobe' ? -1 : 1); l.splice(k, 1); l.splice(z, 0, i); pedirSim({ [ed.rota]: l }); }
    if (a === 'volta') { ed.voltar.push(i); ed.lista.push(i); pedirSim({ [ed.rota]: ed.lista }); }
    if (a === 'sOrdem') { const m = ed.rota, v = ed.voltar.map((id) => titulo(achar(id).p)); return gravar({ acao: 'ac_ordem', rota: m, ordem: ed.lista, voltar: ed.voltar }, () => { msgR = m; msgs = [recado(m, v.length ? `nova tentativa em ${v.join(' e ')}` : 'ordem das paradas alterada')]; }); }
    if (a[0] === 'q' && ed && ed.tipo === 'quebra') {
      if (a === 'qver') ed.oculta[n] = !ed.oculta[n]; if (a === 'qpara') { mover(i, n); delete ed.oculta[n]; pintar(); const c = n && document.querySelector(`.acq [data-drag="${CSS_ESC(i)}"]`); if (c) { const l = c.closest('.cl'); l.scrollTop += c.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom + 12; } return; } if (a === 'qvolta') mover(i, null);
      if (a === 'qsede') { ed.sede[n] = !ed.sede[n]; sim = null; simQuebra(); }
      if (a === 'qsobe' || a === 'qdesce') { const d = ed.dest[i]; mover(i, d, ed.listas[d].indexOf(i) + (a === 'qsobe' ? -1 : 1)); } return pintar();
    }
    if (a === 'encSalva') return encSalvar();
    if (a.startsWith('enc')) return encClique(a, i, n);
    if (a === 'sQuebra') { const m = ed.rota, vao = ed.ids; return gravar({ acao: 'ac_quebra', rota: m, listas: ed.listas, sede: passaSede(), adiar: Object.keys(ed.dest).filter((k) => !ed.dest[k]) }, (r) => { msgR = m; msgs = r.mudaram.map((o) => recado(o, `carro da Rota ${m} quebrou`, vao)); }); }
    if (a === 'adSalva') return adSalvar(); if (a === 'adDia') { if (n !== ed.para) adDia(n); return; }
    if (a === 'hAba') { hAba = i; return render(); } if (a === 'hHoje') { hDia = D.hoje; return render(); } if (a === 'hSemDia') { hDia = ''; return render(); }
    if (a === 'sFechar') return gravar({ acao: 'ac_fechar', id: ed.id, r: ed.r, motivo: ed.r === 'nao' && ed.mot !== 'Outro motivo' ? ed.mot : ed.txt, lacrados: (ed.lac || '').trim(), foto: ed.fotos[0] || '', foto2: ed.fotos[1] || '', foi: !!ed.foi, hora: ed.hora === ed.hora0 ? '' : ed.hora });
    if (a === 'trocas') return janelaTrocas(i); if (a === 'trMais') { ed.l.push(TROCAS.nova()); return render(); } if (a === 'trTira') { ed.l.splice(+i, 1); return render(); }
    if (a === 'trAba') { ed.aba = i; erro = ''; return render(); } if (a === 'endDesfaz') { closeEqModal(); return gravar({ acao: 'ac_endereco_desfaz', id: i }); } if (a === 'sEnd') return gravar(Object.assign({ acao: 'ac_endereco', id: ed.id }, ed.e));
    if (a === 'trDesfaz') { closeEqModal(); return gravar({ acao: 'ac_troca_desfaz', troca: i }); } if (a === 'sTroca') { const p = achar(ed.id).p; return gravar({ acao: 'ac_troca', id: ed.id, itens: TROCAS.envio(ed.l, eqLista(p)) }); }
    if (a === 'sEncEq') return salvaEncEq(); if (a === 'sDesfEnc') { const m = ed.rota, cli = titulo(achar(ed.id).p); return gravar({ acao: 'ac_enc_desfazer', id: ed.id }, () => { enc = null; msgR = m; msgs = rota(m).paradas.some((q) => !q.res) ? [recado(m, `encaixe de ${cli} desfeito`)] : []; }); }
    if (a === 'sQuando') return gravar({ acao: 'ac_quando', id: ed.id, hora: ed.hora });
    if (a === 'sEquipe') return gravar({ acao: 'ac_equipe', rota: ed.rota, motorista: ed.mot, ajudante: ed.aju });
    if (a === 'reabrirRota') return gravar({ acao: 'ac_hora', rota: n, reabrir: 1 });
    if (a === 'sHora') { if (ed.fim && ed.fim <= ed.ini) { erro = 'O término precisa ser depois do início.'; return render(); } return gravar({ acao: 'ac_hora', rota: ed.rota, inicio: ed.ini, termino: ed.fim }); }
    pintar();
  });
  document.addEventListener('change', (e) => { if (e.target.id !== 'ac-hdia' || (e.target.value && !/^20\d\d-/.test(e.target.value))) return; hDia = e.target.value.split('-').reverse().join('/'); render(); });
  document.addEventListener('change', (e) => {
    const c = e.target.dataset && e.target.dataset.ch, v = e.target.value, i = e.target.dataset && e.target.dataset.i; if (!c || !ed) return;
    if (c === 'fr') ed.r = v; if (c === 'fm') ed.mot = v; if (c === 'foi') ed.foi = v;
    if (c === 'adx') { if (v) adDia(v); return; }
    render();
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.in, v = e.target.value; if (k && ed) { if (k === 'ft') ed.txt = v; if (k === 'fl') ed.lac = v; if (k === 'hi') ed.ini = v; if (k === 'hf') ed.fim = v; if (k === 'qh') ed.hora = v; if (k === 'em') ed.mot = v; if (k === 'ej') ed.aju = v; if (k === 'em' || k === 'ej') document.getElementById('ac-eqav').innerHTML = avEquipe(); }
    if (e.target.id === 'ac-busca') { busca = v; document.getElementById('ac-hist').innerHTML = listaHist(); }
  });
  let puxando = '';
  document.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('[data-drag]'); if (!c) return; puxando = c.dataset.drag; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', puxando); c.classList.add('dr'); });
  document.addEventListener('dragover', (e) => { const c = puxando && e.target.closest('[data-col]'); document.querySelectorAll('.co.sobre').forEach((x) => { if (x !== c) x.classList.remove('sobre'); }); if (c) { e.preventDefault(); c.classList.add('sobre'); } });
  document.addEventListener('drop', (e) => {
    const c = puxando && e.target.closest('[data-col]'); if (!c || !ed || ed.tipo !== 'quebra') return; e.preventDefault(); const n = c.dataset.col, id = puxando; puxando = ''; if (n === '*') { mover(id, null); return pintar(); }
    const f = e.target.closest('[data-antes]'), h = e.target.closest('[data-pos]'), resto = ed.listas[n].filter((x) => x !== id); let k = resto.length;
    if (h) { const b = h.getBoundingClientRect(), alvo = ed.listas[n][+h.dataset.pos]; if (alvo === id) return pintar(); k = resto.indexOf(alvo) + (e.clientY > b.top + b.height / 2 ? 1 : 0); }
    if (f) { const alvo = ed.listas[n][+f.dataset.antes]; if (alvo === id) return pintar(); if (alvo) k = resto.indexOf(alvo); }
    mover(id, n, k); pintar();
  });
  document.addEventListener('dragend', () => { puxando = ''; document.querySelectorAll('.dr,.sobre').forEach((x) => x.classList.remove('dr', 'sobre')); });
  setInterval(() => { if ((estado.view === 'acomp' || estado.view === 'rotas') && !document.hidden && !ed && !ocupado && quem) atualizar(true); }, 60000);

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
  return { agoraDe, trocasDe, comTrocas, trocasHtml, sessao(n) { quem = n; ed = sim = enc = encForm = hist = null; msgs = []; }, tela, telaHist, receber(a) { D = a || null; }, refletir, entrou(v) { ed = null; abertas = {}; msgs = []; erro = ''; if ((v === 'acomp' || v === 'rotas') && DADOS) atualizar(true); encForm = null; encErro = encEv = ''; if (v === 'enc' && quem) { enc = null; } if (v === 'hist') { hist = null; histErro = ''; } }, telaEnc, contato, mudouDia() { ed = sim = null; abertas = {}; encErro = ''; encEv = ''; if (encForm && encForm.modo === 'nao') encForm = null; msgs = []; erro = ''; }, ocupado: () => !!ed };
})();
