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
  var barris = { B10: 0, B20: 0, B30: 0, B50: 0 }, itens = [], lista = [];
  try { lista = JSON.parse(l['Itens JSON'] || '[]'); } catch (e) { itens.push(l['Itens JSON']); }
  lista.forEach(function (i) {
    if (i.tipo === 'barril') { var b = 'B' + i.litros; if (b in barris) barris[b] += Number(i.qtd) || 0; itens.push((i.qtd || 1) + 'x ' + i.nome + ' ' + i.litros + 'L'); }
    else if (i.tipo === 'produto_bs') itens.push((i.qtdLoja || i.qtd || 1) + 'x ' + (i.nome || String(i.chave || '').split('|').pop().trim()));
    else if (i.tipo === 'copos_extras') itens.push(i.nome || 'Copos');
  });
  if (l.Equipamento) itens.push(l.Equipamento);
  var obs = l['Observações'] || '', op = l.Modalidade === 'Delivery Completo' || l.Modalidade === 'Aluguel de Chopeira' ? 'MONTAGEM' : 'ENTREGA';
  return { pedido: l['Pedido BS'], op: op, cliente: l.Cliente, empresa: l.Empresa, vendedor: l.Vendedor, local: l.Bairro,
    endereco: [[l.Rua, l.Numero].filter(String).join(', '), [l.Bairro, l.Cidade].filter(String).join(', ')].filter(String).join(' - '),
    partir: encHora(l['Hora Entrega Dedicada'] || l['Entrega a Partir']), evento: encHora(l['Hora do Evento']),
    B10: barris.B10, B20: barris.B20, B30: barris.B30, B50: barris.B50, itens: itens.join(', '),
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
  return { id: ped ? ped + '|' + op : chave ? '@enc' + chave + '|' + op : '', pedido: ped, op: op, cliente: M(x.cliente, 90), empresa: M(x.empresa, 30), vendedor: M(x.vendedor, 40),
    local: M(x.local, 50), regiao: '', endereco: M(x.endereco, 160), previo: '', partir: encHora(x.partir), evento: encHora(x.evento),
    B10: n(x.B10), B20: n(x.B20), B30: n(x.B30), B50: n(x.B50), itens: eqLivre(x.itens, 300) };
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

// Chamado pelo eqMontarDia: encaixes aprovados do dia que o Excel ainda nao trouxe.
function encDoDia(ctx, data, pool) {
  var out = [];
  ctx.encaixes.forEach(function (e) {
    if (e.Estado !== 'ok' || e.Data !== data) return;
    var p = JSON.parse(e.Parada), ex = encNoExcel(pool, e.Id, p);
    if (!ex) { p.id = e.Id; p.encaixe = true; out.push({ Id: e.Id, Pos: Number(e.Pos) || 0, ParaRota: e.Rota, parada: p }); return; }
    var de = data + '|' + e.Id, para = data + '|' + ex;          // baixa dada antes acompanha o pedido do Excel
    if (ex !== e.Id && ctx.hist[de] && !ctx.hist[para]) ctx.hist[para] = ctx.hist[de];
  });
  return out;
}

// ---------------------------------------------------------------------------
// Acoes do painel (todas com login)
// ---------------------------------------------------------------------------
function acEncLista(p) {
  var ctx = eqContexto(), data = ctx.datas[p.dia], d = eqMontarDia(ctx, p.dia), site = [], aviso = '';
  try { site = encLerSite(); } catch (e) { Logger.log('Site: ' + e); aviso = 'Não consegui abrir a planilha de pedidos do site. Use Colar mensagem ou Digitar.'; }
  var naRota = {}; ctx.rotas.forEach(function (r) { if (String(r.Operacao).toUpperCase().trim() !== 'RECOLHA') naRota[r.Pedido] = 1; });
  var meus = {}; ctx.encaixes.forEach(function (e) { var q = JSON.parse(e.Parada); if (q.pedido && q.op !== 'RECOLHA') meus[q.pedido] = 1; });
  var itens = site.map(encDoSite).filter(function (x) { return x.data === data && !(x.pedido && (naRota[x.pedido] || meus[x.pedido])); });
  var pool = {}, onde = {}; d.rotas.forEach(function (r) { r.paradas.forEach(function (q) { onde[q.id] = r.rota; if (!q.encaixe) pool[q.id] = q; }); });
  var feitos = [];
  ctx.encaixes.forEach(function (e) {
    if (e.Data !== data) return;
    var q = JSON.parse(e.Parada), ex = encNoExcel(pool, e.Id, q), o = q; o.id = e.Id; o.telefone = e.Telefone; o.obs = e.Obs; o.recolha = e.Recolha; o.origem = e.Origem;
    if (e.Id.indexOf('@enc') === 0) o.chave = e.Id.slice(4).split('|')[0];
    if (ex) { if (e.Estado === 'ok') feitos.push({ p: o, estado: 'ok', rota: onde[ex], quem: e.Quem, excel: true }); return; }
    if (e.Estado === 'aguarda' || (e.Estado === 'ok' && !onde[e.Id])) { o.semRota = e.Estado === 'ok'; itens.unshift(o); return; }
    feitos.push({ p: o, estado: e.Estado, rota: onde[e.Id] || '', motivo: e.Motivo, quem: e.Quem, quando: e.Quando });
  });
  return { ok: true, dia: p.dia, data: data, itens: itens, feitos: feitos.reverse(), aviso: aviso };
}

function acEncaixar(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), x = encLimpa(p.parada), oc = eqOcupada(d.data, [String(p.rota)], p.quemNome);
  if (oc) return oc;
  if (!x.id || !x.cliente || !x.endereco) return erroObj('DADOS', 'Informe cliente e endereço.');
  var r = eqAcharRota(d, p.rota); if (!r || r.quebrou) return erroObj('DADOS', 'Rota não encontrada.');
  var pool = {}; d.rotas.forEach(function (o) { o.paradas.forEach(function (q) { pool[q.id] = q; }); });
  var ja = encNoExcel(pool, x.id, x); if (ja) return erroObj('JA', 'Este pedido já está na Rota ' + eqAcharParada(d, ja).rota.rota + '.');
  var pend = eqPendentes(r).map(function (q) { return q.id; }); pend.splice(Math.max(0, Math.min(Number(p.pos) || 0, pend.length)), 0, x.id);
  var aj = eqAjusteAtual(ctx, d); aj.ordem[r.rota] = eqMesclar(r.paradas, pend);
  var recolha = x.op === 'RECOLHA' ? '' : encData((p.parada || {}).recolha);
  encGravar(x, p, { Data: d.data, Rota: r.rota, Pos: aj.ordem[r.rota].indexOf(x.id), Estado: 'ok', Recolha: recolha });
  eqGravarAjuste(d, aj, p.quemNome);
  if (r.termino || r.fechada) eqReabrirRota(d, r, p.quemNome);
  if (recolha) {                                        // a recolha espera a vez dela no dia certo
    var rc = {}; Object.keys(x).forEach(function (k) { rc[k] = x[k]; }); rc.op = 'RECOLHA'; rc.id = x.id.split('|')[0] + '|RECOLHA'; rc.partir = rc.evento = '';
    var tem = ctx.rotas.some(function (l) { return x.pedido && l.Pedido === x.pedido && String(l.Operacao).toUpperCase().trim() === 'RECOLHA'; }) ||
              ctx.encaixes.some(function (e) { return e.Id === rc.id && e.Estado === 'ok'; });
    if (!tem) encGravar(rc, p, { Data: recolha, Rota: '', Pos: '', Estado: 'aguarda', Recolha: '' });
  }
  eqLog(d.data, p.quemNome, 'encaixou ' + x.cliente + ' (' + x.op + (x.pedido ? ' #' + x.pedido : '') + ') na Rota ' + r.rota);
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
  var ctx = eqContexto(), data = ctx.datas[p.dia], x = encLimpa(p.parada), motivo = eqLivre(p.motivo);
  if (!x.id || !motivo) return erroObj('DADOS', 'Informe o motivo.');
  encGravar(x, p, { Data: data, Rota: '', Pos: '', Estado: 'nao', Motivo: motivo, Recolha: encData((p.parada || {}).recolha) });
  eqLog(data, p.quemNome, 'recusou o encaixe de ' + x.cliente + ': ' + motivo);
  return eqResposta();
}

function acEncDesfazer(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), e = ctx.encaixes.filter(function (y) { return y.Id === p.id; })[0];
  if (!e) return erroObj('MUDOU', EQ_VELHO);
  var x = JSON.parse(e.Parada), a = eqAcharParada(d, p.id), rid = p.id.split('|')[0] + '|RECOLHA';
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
  return { ok: true, tel: c.tel || '', obs: c.obs || '', itens: e ? JSON.parse(e.Parada).itens || '' : '' };
}
