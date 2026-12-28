/**
 * ENCAIXES - pedidos que entram depois da publicacao (Apps Script de TESTE)
 * ---------------------------------------------------------------------------
 * Arquivo novo, ao lado de Codigo.gs, Barris.gs e Equipe.gs.
 *
 *  - Lista os pedidos do site (planilha "Pedidos -> BeerSales", so leitura) com
 *    evento no dia aberto e que nao estao em nenhuma rota.
 *  - Recebe tambem pedidos colados da mensagem do WhatsApp ou digitados.
 *  - Guarda a decisao na aba ENCAIXES. NAO mexe na planilha de rotas do Excel,
 *    na roteirizacao nem na simulacao.
 *  - Se o pedido entrar depois pela planilha de rotas, vale o Excel; baixa,
 *    foto e motivo continuam.
 *  - CPF, e-mail, nascimento e valores nunca saem daqui. Telefone e observacao
 *    so saem com login ou pelo link do freteiro.
 */
var ENC_SITE = '1yDFaKhbE359lywv5v8a91vdZ5j0LBEHG2U3rQ8t8ydA';
var ENC_SITE_ABA = 'Pedidos';

// ---------------------------------------------------------------------------
// Leitura da planilha do site
// ---------------------------------------------------------------------------
function encLerSite() {
  var v = SpreadsheetApp.openById(ENC_SITE).getSheetByName(ENC_SITE_ABA).getDataRange().getDisplayValues();
  var cab = v[0].map(function (h) { return String(h).trim(); });
  return v.slice(1).map(function (l) { var o = {}; cab.forEach(function (h, i) { o[h] = String(l[i] == null ? '' : l[i]).trim(); }); return o; })
    .filter(function (o) { return o['Pedido BS'] || o.Cliente; });
}

function encData(s) {                                   // 24/12/26 ou 24/12/2026 -> 24/12/2026
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(String(s || '').trim());
  return m ? ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + (m[3].length === 2 ? '20' + m[3] : m[3]) : '';
}
function encHora(s) { var m = eqMin(s); return m == null ? '' : ('0' + Math.floor(m / 60)).slice(-2) + 'H' + (m % 60 ? ('0' + m % 60).slice(-2) : ''); }

function encDoSite(l) {
  var barris = { B10: 0, B20: 0, B30: 0, B50: 0 }, cervejas = [], itens = [], lista = [];
  // O tamanho vem na descricao: 10L, 20L, 30L ou 50L e barril. Lata, garrafa, growler e outros: t = 0.
  var solto = function (q, nome) {
    nome = String(nome || '').toUpperCase().trim(); q = Number(q) || 1; var t = encTam(nome);
    if (t) barris['B' + t] += q; cervejas.push({ q: q, p: nome, t: t, n: '' });
  };
  try { lista = JSON.parse(l['Itens JSON'] || '[]'); } catch (e) { itens.push(l['Itens JSON']); }
  lista.forEach(function (i) {
    if (i.tipo === 'barril') { var b = 'B' + i.litros, q = Number(i.qtd) || 1; if (b in barris) { barris[b] += q; cervejas.push({ q: q, p: String(i.nome || '').toUpperCase() + ' ' + i.litros + 'L', t: Number(i.litros), n: '' }); } else solto(q, i.nome + ' ' + i.litros + 'L'); }
    else if (i.tipo === 'produto_bs') solto(i.qtdLoja || i.qtd, i.nome || String(i.chave || '').split('|').pop().trim());
    else if (i.tipo === 'copos_extras') solto(i.qtd, i.nome || 'Copos');
  });
  var obs = l['Observações'] || '', hE = encHora(l['Hora Entrega Dedicada']), dR = l['Dia Recolha Dedicada'] || '', hR = encHora(l['Hora Recolha Dedicada']);
  if (hE && !/entrega dedicada/i.test(obs)) obs += (obs && '. ') + 'ENTREGA DEDICADA AS ' + hE;
  if ((dR || hR) && !/recolha dedicada/i.test(obs)) obs += (obs && '. ') + ('RECOLHA DEDICADA ' + dR + (hR ? ' AS ' + hR : '')).replace(/ +/g, ' ');
  var op = l.Modalidade === 'Delivery Completo' || l.Modalidade === 'Aluguel de Chopeira' ? 'MONTAGEM' : 'ENTREGA';
  return { pedido: l['Pedido BS'], op: op, cliente: l.Cliente, empresa: l.Empresa, vendedor: l.Vendedor, local: l.Bairro,
    endereco: [[l.Rua, l.Numero].filter(String).join(', '), [l.Bairro, l.Cidade].filter(String).join(', ')].filter(String).join(' - '),
    partir: encHora(l['Hora Entrega Dedicada'] || l['Entrega a Partir']), evento: encHora(l['Hora do Evento']),
    B10: barris.B10, B20: barris.B20, B30: barris.B30, B50: barris.B50, barris: cervejas, eq: { chop: '', chops: [], txt: l.Equipamento || '', extr: '', cil: '' }, itens: itens.join(', '),
    telefone: l['Telefone do Responsavel'] || l['Telefone Numerico'], recolha: /DEVOLUÇÃO NA SEDE/i.test(obs) ? '' : encData(l['Data Recolha']),
    retira: /RETIRADA NA SEDE/i.test(obs), origem: 'site', data: encData(l['Data Evento']),
    obs: [l['Local de Montagem'] && 'Local de montagem: ' + l['Local de Montagem'], l.Complemento && 'Complemento: ' + l.Complemento,
      l['Responsavel no Local'] && 'Responsável: ' + l['Responsavel no Local'], obs].filter(Boolean).join('. ') };
}

// ---------------------------------------------------------------------------
// Limpeza do que vem do painel
// ---------------------------------------------------------------------------
function encLimpa(x) {
  x = x || {};
  var op = ['MONTAGEM', 'ENTREGA', 'RECOLHA'].indexOf(x.op) >= 0 ? x.op : 'MONTAGEM', ped = /^\d{3,8}$/.test(String(x.pedido || '').trim()) ? String(x.pedido).trim() : '';
  var chave = /^[a-z0-9]{6,12}$/.test(String(x.chave || '')) ? x.chave : '', n = function (v) { return Math.max(0, Math.min(99, parseInt(v, 10) || 0)); };
  var M = function (v, t) { return eqLivre(v, t).toUpperCase(); };
  // Produtos: uma linha por item { q, p: descricao, t: litros do barril (0 = nao e barril), n: numeros separados por virgula }.
  var barris = (Array.isArray(x.barris) ? x.barris : []).slice(0, 40).map(function (b) { return { q: n(b.q), p: M(b.p, 80), t: encTam(b.p) || Number(b.t) || 0, n: encTam(b.p) || Number(b.t) ? M(b.n, 160) : '' }; })
    .filter(function (b) { return b.q && ([10, 20, 30, 50].indexOf(b.t) >= 0 || (b.t === 0 && b.p)); });
  var tot = function (t) { return barris.length ? barris.reduce(function (s, b) { return s + (b.t === t ? b.q : 0); }, 0) : n(x['B' + t]); }, eq = x.eq || {};
  var chops = (Array.isArray(eq.chops) ? eq.chops : []).slice(0, 10).map(function (c) { return { t: M(c.t, 50), n: M(c.n, 40) }; }).filter(function (c) { return c.t || c.n; });
  return { id: ped ? ped + '|' + op : chave ? '@enc' + chave + '|' + op : '', pedido: ped, op: op, cliente: M(x.cliente, 90), empresa: M(x.empresa, 30), vendedor: M(x.vendedor, 40),
    local: M(x.local, 50), regiao: '', endereco: M(x.endereco, 160), previo: '', partir: encHora(x.partir), evento: encHora(x.evento), data: op === 'RECOLHA' ? '' : encData(x.data),   // data do evento
    B10: tot(10), B20: tot(20), B30: tot(30), B50: tot(50), barris: barris, eq: { chop: chops.length ? chops.map(function (c) { return c.n; }).filter(String).join(', ') : M(eq.chop, 80), chops: chops, txt: eqLivre(eq.txt, 80), extr: M(eq.extr, 80), cil: M(eq.cil, 80) }, itens: eqLivre(x.itens, 300) };
}
function encNums(s) { return String(s || '').split(/[,;]/).map(function (v) { return v.trim(); }).filter(String); }
function encTam(s) { var m = /\b(10|20|30|50)\s*(?:L|LTS?|LITROS)\b/i.exec(String(s || '')); return m ? Number(m[1]) : 0; }
// Lista de produtos: aba "Produtos", mantida a mao. Acha sozinha a coluna do nome.
function encProdutos() {
  var limpa = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim(); };
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheets().filter(function (a) { return limpa(a.getName()) === 'PRODUTOS'; })[0];
  if (!aba || !aba.getLastRow()) return [];
  var v = aba.getRange(1, 1, aba.getLastRow(), aba.getLastColumn()).getValues(), cab = v[0].map(limpa), col = -1;
  [/^(PRODUTO|DESCRICAO)S?$/, /^(NOME|DESCRICAO|PRODUTO)\b(?!.*(COD|GRUPO|TIPO))/, /DESCRICAO|NOME/].forEach(function (r) { cab.forEach(function (h, i) { if (col < 0 && r.test(h)) col = i; }); });
  var temCab = col >= 0;
  if (!temCab) {                                        // sem cabecalho conhecido: a coluna com os textos mais longos
    var soma = cab.map(function (h, i) { return v.reduce(function (s, l) { return s + (/[A-Z]/i.test(l[i]) ? String(l[i]).length : 0); }, 0); });
    col = soma.indexOf(Math.max.apply(null, soma));
  }
  var visto = {};
  v.slice(temCab ? 1 : 0).forEach(function (l) { var n = String(l[col] == null ? '' : l[col]).replace(/\s+/g, ' ').trim().toUpperCase(); if (n) visto[n] = 1; });
  return Object.keys(visto).sort();
}
function encDesc(b) { return ((b.p || '') + (b.t && !encTam(b.p) ? ' ' + b.t + 'L' : '')).trim(); }
function encTxtItens(x) { return (x.barris || []).map(function (b) { return b.q + 'x ' + encDesc(b); }).concat(x.itens || []).join(', '); }
// Tudo o que nao e barril: vai em texto no detalhe do pedido.
function encSoltos(x) { return encTxtItens({ barris: (x.barris || []).filter(function (b) { return !b.t; }), itens: x.itens }); }
// Equipamentos do encaixe no mesmo formato dos que vem do Excel, para o celular da equipe.
function encEquip(x) {
  var out = [], e = x.eq || {}, por = function (cat, s) { encNums(s).forEach(function (n) { out.push({ cat: cat, n: n, d: '' }); }); };
  if ((e.chops || []).length) e.chops.forEach(function (c) { var n = encNums(c.n); (n.length ? n : ['']).forEach(function (v) { out.push({ cat: 'CHOPEIRA', n: v, d: c.t }); }); });
  else if (e.chop) por('CHOPEIRA', e.chop); else if (e.txt) out.push({ cat: 'CHOPEIRA', n: '', d: e.txt });
  por('EXTRATORA', e.extr); por('CILINDRO', e.cil);
  (x.barris || []).filter(function (b) { return b.t; }).forEach(function (b) { var n = encNums(b.n); for (var i = 0; i < Math.max(b.q, n.length); i++) out.push({ cat: 'BARRIL', n: n[i] || '', d: b.t + 'L', produto: b.p }); });
  return out;
}
// "ENTREGA DEDICADA: 19/12/2026 AS 10H", "RECOLHA DEDICADA EM 20/12/2026 AS 14H", "RECOLHA DEDICADA SABADO AS 22H".
// A data so aparece quando nao e a do dia da rota.
function encDedicada(t, op, data) {
  if (['MONTAGEM', 'ENTREGA', 'RECOLHA'].indexOf(op) < 0) return '';
  var m = new RegExp('\\b' + (op === 'RECOLHA' ? 'RECOLHA' : '(?:ENTREGA|MONTAGEM)') + '\\s+DEDICADA\\b([^\\n]{0,60})', 'i').exec(t);
  if (!m || /\b(nao|sem)\s*$/i.test(t.slice(0, m.index)) || /^\W*nao\b/i.test(m[1])) return '';
  var r = m[1].split(/\b(?:ENTREGA|RECOLHA|MONTAGEM)\b/i)[0], h = /\b(\d{1,2})\s*(?:H|:)\s*(\d{2})?/i.exec(r), d = /\b(\d{1,2})\/(\d{1,2})\b/.exec(r);
  var dia = d ? ('0' + d[1]).slice(-2) + '/' + ('0' + d[2]).slice(-2) : '';
  return 'Dedicada' + (dia && data && dia !== data.slice(0, 5) ? ' ' + dia : '') + (h ? ' às ' + ('0' + h[1]).slice(-2) + 'H' + (h[2] && h[2] !== '00' ? h[2] : '') : '');
}
// Avisos lidos da observacao. As mesmas regras estao em equipe/index.html (pagamento e consignado).
function encAvisos(obs, op, data) {
  var t = String(obs || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), out = { pgto: '', consig: op === 'RECOLHA' && /consigna/i.test(t), ded: encDedicada(t, op, data) };
  if (op !== 'MONTAGEM' && op !== 'ENTREGA') return out;
  var m = /\b(?:paga|pagar|pagara|pagamento|pgto)\b[^\n.]{0,30}?\b(?:no dia|na entrega|no local|na hora)\b|\bcobrar\b(?=[^\n]{0,30}R\$)/i.exec(t);
  if (!m || /\b(nao|ja)\s+(?:foi\s+|vai\s+|precisa\s+)?$/i.test(t.slice(0, m.index))) return out;
  var v = /^[^\n]{0,40}?R\$\s*(\d[\d.]*(?:,\d{2})?)/i.exec(t.slice(m.index + m[0].length));
  out.pgto = 'Pagamento no dia' + (v ? ': R$ ' + v[1] : ''); return out;
}
function encObs(ctx) {                                  // numero -> observacao, sem abrir a planilha do site
  if (ctx.obs) return ctx.obs;
  ctx.obs = {}; ctx.encaixes.forEach(function (e) { ctx.obs[e.Id.split('|')[0]] = e.Obs; });
  lerAba('CONTATOS').forEach(function (c) { if (c.Obs) ctx.obs[c.Pedido] = c.Obs; });
  return ctx.obs;
}
function encNome(s) { return String(s || '').toUpperCase().normalize('NFD').replace(/[^A-Z0-9]+/g, ' ').trim(); }

// O mesmo pedido ja veio pelo Excel? Compara o numero; sem numero, o nome do cliente.
function encNoExcel(pool, id, p) {
  if (pool[id]) return id;
  var rec = p.op === 'RECOLHA';
  return Object.keys(pool).filter(function (k) {
    var q = pool[k]; if ((q.op === 'RECOLHA') !== rec || ['MONTAGEM', 'ENTREGA', 'RECOLHA'].indexOf(q.op) < 0) return false;
    return p.pedido ? q.pedido === p.pedido : encNome(q.cliente) === encNome(p.cliente);
  })[0] || '';
}

// Rota em um dia diferente do evento (montagem na vespera): a hora vem com a data do evento.
function encEvento(q, data) { return q.data && q.data !== data && q.evento ? q.data.slice(0, 5) + ' ' + q.evento : q.evento; }
// Encaixado em um dia e publicado depois pelo Excel em outro: vale o Excel e o encaixe sai.
// So fica (com aviso) se ja teve baixa, para nao perder o registro.
function encOutroDia(ctx, p, dia) {
  var l = p.pedido && ctx.rotas.filter(function (r) { return r.Pedido === p.pedido && r.Dia !== dia && (String(r.Operacao).toUpperCase().trim() === 'RECOLHA') === (p.op === 'RECOLHA'); })[0];
  return l ? ctx.datas[l.Dia] || '' : '';
}

// Chamado pelo eqMontarDia: encaixes aprovados do dia que o Excel ainda nao trouxe.
function encDoDia(ctx, data, pool) {
  var out = [];
  ctx.encaixes.forEach(function (e) {
    if (e.Estado !== 'ok' || e.Data !== data) return;
    var p = JSON.parse(e.Parada), ex = encNoExcel(pool, e.Id, p);
    if (!ex) { p.id = e.Id; p.encaixe = true; p.repete = encOutroDia(ctx, p, Object.keys(ctx.datas).filter(function (k) { return ctx.datas[k] === data; })[0]);
      if (p.repete && !(ctx.hist[data + '|' + e.Id] || {}).Resultado) return;
      out.push({ Id: e.Id, Pos: Number(e.Pos) || 0, ParaRota: e.Rota, parada: p }); return; }
    var de = data + '|' + e.Id, para = data + '|' + ex;          // baixa dada antes acompanha o pedido do Excel
    if (ex !== e.Id && ctx.hist[de] && !ctx.hist[para]) ctx.hist[para] = ctx.hist[de];
  });
  return out;
}

// ---------------------------------------------------------------------------
// Acoes do painel (todas com login)
// ---------------------------------------------------------------------------
function acEncLista(p) {
  // p.data: data do evento (vazio = a do dia aberto). A lista e so por ela; a rota e escolhida depois, no quadro.
  var ctx = eqContexto(), data = encData(p.data) || ctx.datas[p.dia], site = [], aviso = '';
  try { site = encLerSite(); } catch (e) { Logger.log('Site: ' + e); aviso = 'Não consegui abrir a planilha de pedidos do site. Use Colar mensagem.'; }
  var naRota = {}; ctx.rotas.forEach(function (r) { if (String(r.Operacao).toUpperCase().trim() !== 'RECOLHA') naRota[r.Pedido] = 1; });
  var meus = {}; ctx.encaixes.forEach(function (e) { var q = JSON.parse(e.Parada); if (q.pedido && q.op !== 'RECOLHA') meus[q.pedido] = 1; });
  var todos = site.map(encDoSite), nomes = {};
  var lista = encProdutos();
  if (!lista.length) todos.forEach(function (x) { x.barris.forEach(function (b) { if (b.p) nomes[b.p] = 1; }); });
  if (!lista.length) lerAba('ALOCACAO').forEach(function (e) { var n = String(e.Descricao || '').toUpperCase().trim(); if (e.Tipo === 'BARRIL' && n) nomes[encDesc({ p: n, t: parseInt(e.Tamanho, 10) || 0 })] = 1; });
  var itens = todos.filter(function (x) { return x.data === data && !(x.pedido && (naRota[x.pedido] || meus[x.pedido])); });
  var dias = {}, doDia = function (dt) {                 // rotas do dia de cada encaixe
    if (dias[dt]) return dias[dt];
    var k = Object.keys(ctx.datas).filter(function (x) { return ctx.datas[x] === dt; })[0], o = { dia: k || '', pool: {}, onde: {} };
    if (k) eqMontarDia(ctx, k).rotas.forEach(function (r) { r.paradas.forEach(function (q) { o.onde[q.id] = r.rota; if (!q.encaixe) o.pool[q.id] = q; }); });
    return (dias[dt] = o);
  };
  var feitos = [];
  ctx.encaixes.forEach(function (e) {
    var q = JSON.parse(e.Parada); if ((q.data || e.Data) !== data) return;
    var m = doDia(e.Data), pool = m.pool, onde = m.onde, ex = encNoExcel(pool, e.Id, q), o = q; o.id = e.Id; o.telefone = e.Telefone; o.obs = e.Obs; o.recolha = e.Recolha; o.origem = e.Origem;
    if (e.Id.indexOf('@enc') === 0) o.chave = e.Id.slice(4).split('|')[0];
    if (ex) { if (e.Estado === 'ok') feitos.push({ p: o, estado: 'ok', rota: onde[ex], dia: m.dia, data: e.Data, quem: e.Quem, excel: true }); return; }
    var rep = e.Estado === 'ok' && !onde[e.Id] ? encOutroDia(ctx, q, m.dia) : '';
    if (rep) { feitos.push({ p: o, estado: 'ok', rota: doDia(rep).onde[encNoExcel(doDia(rep).pool, e.Id, q)] || '', dia: '', data: rep, quem: e.Quem, excel: true }); return; }
    if (e.Estado === 'aguarda' || (e.Estado === 'ok' && m.dia && !onde[e.Id])) { o.semRota = e.Estado === 'ok'; itens.unshift(o); return; }
    feitos.push({ p: o, estado: e.Estado, rota: onde[e.Id] || (e.Estado === 'ok' ? e.Rota : ''), dia: m.dia, data: e.Data, motivo: e.Motivo, quem: e.Quem, quando: e.Quando });
  });
  itens.concat(feitos.map(function (f) { return f.p; })).forEach(function (x) { var a = encAvisos(x.obs, x.op, data); x.pgto = a.pgto; x.consig = a.consig; x.ded = a.ded; });
  return { ok: true, dia: p.dia, data: data, itens: itens, feitos: feitos.reverse(), aviso: aviso, produtos: lista.length ? lista : Object.keys(nomes).sort().slice(0, 500), semLista: !lista.length };
}

function acEncaixar(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), x = encLimpa(p.parada), oc = eqOcupada(d.data, [String(p.rota)], p.quemNome);
  if (oc) return oc;
  if (!x.id || !x.cliente || !x.endereco) return erroObj('DADOS', 'Informe cliente e endereço.');
  var r = eqAcharRota(d, p.rota); if (!r || r.quebrou) return erroObj('DADOS', 'Rota não encontrada.');
  var pool = {}; d.rotas.forEach(function (o) { o.paradas.forEach(function (q) { pool[q.id] = q; }); });
  var ja = encNoExcel(pool, x.id, x); if (ja) return erroObj('JA', 'Este pedido já está na Rota ' + eqAcharParada(d, ja).rota.rota + '.');
  var antes = ctx.encaixes.filter(function (e) { return e.Id === x.id && e.Estado === 'ok' && e.Data !== d.data && Object.keys(ctx.datas).some(function (k) { return ctx.datas[k] === e.Data; }); })[0];
  if (antes) return erroObj('JA', 'Este pedido já foi encaixado na Rota ' + antes.Rota + ' de ' + antes.Data.slice(0, 5) + '. Desfaça lá antes de trocar o dia.');
  var pend = eqPendentes(r).map(function (q) { return q.id; }); pend.splice(Math.max(0, Math.min(Number(p.pos) || 0, pend.length)), 0, x.id);
  var aj = eqAjusteAtual(ctx, d); aj.ordem[r.rota] = eqMesclar(r.paradas, pend);
  var recolha = x.op === 'RECOLHA' ? '' : encData((p.parada || {}).recolha);
  encGravar(x, p, { Data: d.data, Rota: r.rota, Pos: aj.ordem[r.rota].indexOf(x.id), Estado: 'ok', Recolha: recolha });
  eqGravarAjuste(d, aj, p.quemNome);
  if (r.termino || r.fechada) eqReabrirRota(d, r, p.quemNome);
  if (recolha) {                                        // a recolha espera a vez dela no dia certo
    var rc = {}; Object.keys(x).forEach(function (k) { rc[k] = x[k]; }); rc.op = 'RECOLHA'; rc.id = x.id.split('|')[0] + '|RECOLHA'; rc.partir = rc.evento = rc.data = ''; rc.barris = x.barris.filter(function (b) { return b.t; });
    var tem = ctx.rotas.some(function (l) { return x.pedido && l.Pedido === x.pedido && String(l.Operacao).toUpperCase().trim() === 'RECOLHA'; }) ||
              ctx.encaixes.some(function (e) { return e.Id === rc.id && e.Estado === 'ok'; });
    if (!tem) encGravar(rc, p, { Data: recolha, Rota: '', Pos: '', Estado: 'aguarda', Recolha: '' });
  }
  eqLog(d.data, p.quemNome, 'encaixou ' + x.cliente + ' (' + x.op + (x.pedido ? ' #' + x.pedido : '') + ') na Rota ' + r.rota + (x.data && x.data !== d.data ? ', com evento em ' + x.data.slice(0, 5) : ''));
  eqSoltar(d.data, p.quemNome);
  eqRecalcular(p.dia, r.rota);
  return eqResposta();
}
function encGravar(x, p, o) {
  var q = p.parada || {}, l = { Id: x.id, Parada: JSON.stringify(x), Telefone: String(q.telefone || '').replace(/[^\d ()+-]/g, '').trim().slice(0, 25).replace(/^\+/, ''),
    Obs: eqLivre(q.obs, 400), Origem: eqLivre(q.origem, 12), Quem: p.quemNome, Quando: eqAgora() };
  Object.keys(o).forEach(function (k) { l[k] = o[k]; });
  eqGravar('ENCAIXES', 'Id', x.id, l);
}

function acEncNao(p) {
  var ctx = eqContexto(), data = encData(p.data) || ctx.datas[p.dia], x = encLimpa(p.parada), motivo = eqLivre(p.motivo);
  if (!x.id || !motivo) return erroObj('DADOS', 'Informe o motivo.');
  encGravar(x, p, { Data: data, Rota: '', Pos: '', Estado: 'nao', Motivo: motivo, Recolha: encData((p.parada || {}).recolha) });
  eqLog(data, p.quemNome, 'recusou o encaixe de ' + x.cliente + ': ' + motivo);
  return eqResposta();
}

// Equipamentos informados depois do encaixe. { acao:"ac_enc_equip", id, eq:{chops:[{t,n}],extr,cil}, barris:[numeros de cada linha de barril] }
// Vale para o pedido inteiro: a montagem e a recolha que espera a vez dela.
function acEncEquip(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id); if (!a) return erroObj('MUDOU', EQ_VELHO);
  var ped = eqPedDe(p.id), l = ctx.encaixes.filter(function (e) { return eqPedDe(e.Id) === ped && e.Estado !== 'nao'; }), meu = l.filter(function (e) { return e.Id === p.id; })[0];
  if (!a.parada.encaixe || !meu) return erroObj('DADOS', 'Os equipamentos deste pedido vêm da planilha de rotas.');
  var ns = Array.isArray(p.barris) ? p.barris : [], erro = '', com = function (x) {
    var k = 0, bs = (x.barris || []).length ? x.barris : [10, 20, 30, 50].filter(function (t) { return Number(x['B' + t]) > 0; }).map(function (t) { return { q: x['B' + t], p: '', t: t, n: '' }; });
    var e = p.eq || {}, y = encLimpa({ op: x.op, eq: { chops: e.chops, extr: e.extr, cil: e.cil, txt: (x.eq || {}).txt }, barris: bs.map(function (b) { return { q: b.q, p: b.p, t: b.t, n: b.t ? ns[k++] || '' : '' }; }) });
    y.barris.forEach(function (b) { if (encNums(b.n).length > b.q) erro = 'Há mais números do que barris em ' + encDesc(b) + '.'; });
    x.eq = y.eq; x.barris = y.barris; return x;
  };
  l.forEach(function (e) { e.novo = com(JSON.parse(e.Parada)); });
  if (erro) return erroObj('DADOS', erro);
  l.forEach(function (e) { e.Parada = JSON.stringify(e.novo); eqGravar('ENCAIXES', 'Id', e.Id, e); });
  var txt = encEquip(meu.novo).filter(function (e) { return e.n; }).map(function (e) { return EQ_TROCA[e.cat] + ' ' + e.n; }).join(', ');
  eqLog(d.data, p.quemNome, (txt ? 'informou os equipamentos do encaixe de ' : 'retirou os números dos equipamentos do encaixe de ') + a.parada.cliente + ', Rota ' + a.rota.rota + (txt ? ': ' + txt : ''));
  return eqResposta();
}
// Parada adiada ou guardada no ajuste do dia e uma copia: os equipamentos sao sempre os da aba ENCAIXES.
function encAtual(ctx, p) {
  var e = p.encaixe && ctx.encaixes.filter(function (x) { return x.Id === p.id; })[0]; if (!e) return;
  var x = JSON.parse(e.Parada); p.eq = x.eq; p.barris = x.barris;
}

function acEncDesfazer(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), e = ctx.encaixes.filter(function (y) { return y.Id === p.id; })[0];
  if (!e) return erroObj('MUDOU', EQ_VELHO);
  var x = JSON.parse(e.Parada), a = eqAcharParada(d, p.id), rid = p.id.split('|')[0] + '|RECOLHA';
  if (a && a.parada.veioDe) return erroObj('DADOS', 'Este encaixe foi adiado de ' + a.parada.veioDe.slice(0, 5) + '. Não dá para desfazer por aqui.');
  if (a && a.parada.res) return erroObj('BAIXA', 'Este pedido já tem baixa. Reabra o pedido antes de desfazer.');
  if (a) {
    var oc = eqOcupada(d.data, [String(a.rota.rota)], p.quemNome); if (oc) return oc;
    var aj = eqAjusteAtual(ctx, d); aj.ordem[a.rota.rota] = aj.ordem[a.rota.rota].filter(function (id) { return id !== p.id; });
    eqGravarAjuste(d, aj, p.quemNome); eqRecalcular(p.dia, a.rota.rota);
  }
  if (e.Origem === 'site' && x.op !== 'RECOLHA') eqApagar('ENCAIXES', function (y) { return y.Id === p.id; });
  else { e.Estado = 'aguarda'; e.Rota = e.Pos = e.Motivo = ''; eqGravar('ENCAIXES', 'Id', p.id, e); }
  if (x.op !== 'RECOLHA') eqApagar('ENCAIXES', function (y) { return y.Id === rid && y.Estado === 'aguarda'; });
  eqLog(d.data, p.quemNome, 'desfez o encaixe de ' + x.cliente);
  return eqResposta();
}

// ---------------------------------------------------------------------------
// Telefone e observacao (iguais aos da comanda): Excel, encaixe e, se faltar, site
// ---------------------------------------------------------------------------
function encContatos(ctx, peds) {                       // peds: { numero: 1 } -> { numero: {tel, obs} }
  var out = {}, cache = CacheService.getScriptCache(), faltam = [];
  lerAba('CONTATOS').forEach(function (c) { if (peds[c.Pedido]) out[c.Pedido] = { tel: c.Telefone, obs: c.Obs }; });
  ctx.encaixes.forEach(function (e) { var k = e.Id.split('|')[0]; if (peds[k] && !(out[k] && out[k].tel)) out[k] = { tel: e.Telefone, obs: (out[k] && out[k].obs) || e.Obs }; });
  Object.keys(peds).forEach(function (k) {
    if ((out[k] && out[k].tel) || !eqReal(k)) return;
    var c = cache.get('ct' + k); if (c == null) { faltam.push(k); return; }
    if (c !== '-') { var v = JSON.parse(c); out[k] = { tel: v.tel, obs: (out[k] && out[k].obs) || v.obs }; }
  });
  if (faltam.length) {
    var site = null; try { site = {}; encLerSite().forEach(function (l) { site[l['Pedido BS']] = l; }); } catch (e) { Logger.log('Site: ' + e); site = null; }
    faltam.forEach(function (k) {
      var x = site && site[k] ? encDoSite(site[k]) : null;
      cache.put('ct' + k, x ? JSON.stringify({ tel: x.telefone, obs: x.obs }) : '-', site ? 3600 : 300);
      if (x) out[k] = { tel: x.telefone, obs: (out[k] && out[k].obs) || x.obs };
    });
  }
  return out;
}
function acContato(p) {
  var k = String(p.pedido || ''); if (!/^(\d{1,8}|@enc[a-z0-9]+)$/.test(k)) return erroObj('DADOS', 'Pedido inválido.');
  var q = {}; q[k] = 1; var ctx = eqContexto(), c = encContatos(ctx, q)[k] || {};
  var e = ctx.encaixes.filter(function (x) { return x.Id.split('|')[0] === k; })[0];
  var a = encAvisos(c.obs, String(p.op || ''));
  return { ok: true, tel: c.tel || '', obs: c.obs || '', itens: e ? encSoltos(JSON.parse(e.Parada)) : '', pgto: a.pgto, consig: a.consig };
}
