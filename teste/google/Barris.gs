/**********************************************************************
 * BARRIS e ALOCACAO  -  segundo arquivo do mesmo projeto Apps Script.
 *
 * Abas:
 *   PEDIDOS     uma linha por item de pedido            (macro)
 *   PED_QTD     quantidades por pedido                  (macro)
 *   EQUIP_ALOC  chopeiras, extratoras e cilindros       (macro)
 *   BARRIS      numeros informados no painel            (so o painel grava)
 *   BARRIS_ANTIGOS  numeros de semanas anteriores       (limparSemana)
 *   ALOCACAO    tabela unica, refeita automaticamente   (o agente le)
 **********************************************************************/

var CAB_BARRIS = ['Chave', 'Pedido', 'Empresa', 'CodProduto', 'Produto', 'Tamanho', 'Seq',
                  'Barril', 'Quem', 'Quando'];
var CAB_ALOC = ['Empresa', 'Pedido', 'Cliente', 'Entrega', 'Recolha', 'StatusPedido', 'Tipo',
                'CodProduto', 'Descricao', 'Tamanho', 'Seq', 'Numero', 'SituacaoItem',
                'SituacaoPedido', 'AtualizadoEm'];
var TAMANHOS = [50, 30, 20, 10];

// ---------------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------------
function lerAba(nome) {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!aba || aba.getLastRow() < 2) return [];
  var v = aba.getRange(1, 1, aba.getLastRow(), aba.getLastColumn()).getValues();
  var cab = v[0].map(function (h) { return String(h).trim(); });
  return v.slice(1).map(function (linha) {
    var o = {};
    cab.forEach(function (h, i) { o[h] = String(linha[i] == null ? '' : linha[i]).trim(); });
    return o;
  });
}

function lerTudo() {
  var barris = lerAba('BARRIS');
  var ctx = eqContexto(), acomp = eqAcompanhamento(ctx);   // Equipe.gs
  return {
    ok: true,
    rotas: eqRotasAjustadas(ctx, acomp), acomp: acomp, equip_det: lerAba('EQUIP_DET'), equip: lerAba('EQUIP'),
    status: lerStatus(),
    barris: barris,
    alocacao: montarAlocacao(lerAba('PEDIDOS'), lerAba('PED_QTD'), lerAba('EQUIP_ALOC'), barris)
  };
}

// ---------------------------------------------------------------------------
// Regra: quais barris cada pedido precisa (cerveja + tamanho)
// ---------------------------------------------------------------------------

// Distribui os barris do pedido (pool, ex.: [50,30]) entre as cervejas vendidas
// em litros. Devolve {partes:[[50],[30]], unica:true} ou null se nao fechar.
function distribuir(litros, pool) {
  var achadas = {}, primeira = null, passos = 0;
  var partes = litros.map(function () { return []; });
  function passo(i, resta) {
    if (++passos > 50000) return;
    if (i === pool.length) {
      if (!resta.every(function (r) { return Math.abs(r) < 0.1; })) return;
      var chave = JSON.stringify(partes);
      if (!achadas[chave]) { achadas[chave] = 1; if (!primeira) primeira = JSON.parse(chave); }
      return;
    }
    for (var j = 0; j < litros.length; j++) {
      if (resta[j] + 0.1 < pool[i]) continue;
      resta[j] -= pool[i]; partes[j].push(pool[i]);
      passo(i + 1, resta);
      resta[j] += pool[i]; partes[j].pop();
    }
  }
  passo(0, litros.slice());
  if (!primeira) return null;
  return { partes: primeira, unica: Object.keys(achadas).length === 1 && passos <= 50000 };
}

function barrisDoPedido(linhas, qtd) {
  var vagas = [], seqs = {};
  function vaga(l, tam, conferir) {
    var base = [l.Pedido, l.CodProduto, tam].join('|');
    seqs[base] = (seqs[base] || 0) + 1;
    vagas.push({ chave: base + '|' + seqs[base], cod: l.CodProduto, produto: l.Produto,
                 tam: tam, seq: seqs[base], conferir: !!conferir });
  }
  var emLitros = [];
  linhas.forEach(function (l) {
    var grupo = l.Grupo.toUpperCase();
    if (grupo === 'BARRIL') {                       // Farra: tamanho no nome
      var m = /(\d+)\s*L\b/i.exec(l.Produto);
      for (var i = 0; i < Math.round(Number(l.Qtde) || 0); i++) vaga(l, m ? m[1] + 'L' : '?', !m);
    } else if (grupo === 'CHOPP' && l.Unidade.toUpperCase() === 'L') {   // Beer Flow: litros
      emLitros.push(l);
    }
  });
  if (!emLitros.length) return vagas;

  var pool = [];
  TAMANHOS.forEach(function (t) {
    for (var i = 0; i < (Number(qtd['B' + t]) || 0); i++) pool.push(t);
  });
  var litros = emLitros.map(function (l) { return Number(l.Qtde) || 0; });
  var d = pool.length ? distribuir(litros, pool) : null;
  emLitros.forEach(function (l, j) {
    if (d) { d.partes[j].forEach(function (t) { vaga(l, t + 'L', !d.unica); }); return; }
    // As quantidades nao fecham: sugere pelo volume e pede conferencia.
    var resta = litros[j], sug = [];
    TAMANHOS.forEach(function (t) { while (resta >= t) { sug.push(t); resta -= t; } });
    if (resta > 0.1 || !sug.length) vaga(l, '?', true);
    else sug.forEach(function (t) { vaga(l, t + 'L', true); });
  });
  return vagas;
}

// ---------------------------------------------------------------------------
// ALOCACAO: uma linha por barril ou equipamento
// ---------------------------------------------------------------------------
function agrupar(lista, campo) {
  var m = {};
  lista.forEach(function (x) { (m[x[campo]] = m[x[campo]] || []).push(x); });
  return m;
}

function montarAlocacao(pedidos, qtds, equips, barris) {
  var porPedido = agrupar(pedidos, 'Pedido'), qtdPor = agrupar(qtds, 'Pedido');
  var eqPor = agrupar(equips, 'Pedido'), barPor = agrupar(barris, 'Pedido');
  var agora = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
  var saida = [];

  Object.keys(porPedido).forEach(function (ped) {
    var linhas = porPedido[ped], p = linhas[0], qtd = (qtdPor[ped] || [{}])[0], itens = [];
    function item(tipo, cod, desc, tam, seq, num, sit, chave) {
      itens.push({ Empresa: p.Empresa, Pedido: ped, Cliente: p.Cliente, Entrega: p.Entrega,
        Recolha: p.Recolha, StatusPedido: p.Status, Tipo: tipo, CodProduto: cod, Descricao: desc,
        Tamanho: tam, Seq: seq, Numero: num, SituacaoItem: sit, SituacaoPedido: '',
        AtualizadoEm: agora, Chave: chave || '' });
    }

    var salvos = {};
    (barPor[ped] || []).forEach(function (b) { salvos[b.Chave] = b; });
    barrisDoPedido(linhas, qtd).forEach(function (v) {
      var b = salvos[v.chave]; delete salvos[v.chave];
      var num = b ? b.Barril : '';
      item('BARRIL', v.cod, v.produto, v.tam, v.seq, num,
           !num ? 'PENDENTE' : (v.conferir ? 'REVISAR' : 'OK'), v.chave);
    });
    // Barril salvo cujo item mudou ou saiu do pedido.
    Object.keys(salvos).forEach(function (k) {
      var b = salvos[k];
      item('BARRIL', b.CodProduto, b.Produto, b.Tamanho, b.Seq, b.Barril, 'REVISAR', k);
    });

    ['CHOPEIRA', 'EXTRATORA', 'CILINDRO'].forEach(function (cat) {
      var tem = (eqPor[ped] || []).filter(function (e) { return e.Categoria === cat; });
      tem.forEach(function (e, i) { item(cat, '', e.Descricao || cat, '', i + 1, e.Numero, 'OK'); });
      for (var i = tem.length; i < (Number(qtd[cat]) || 0); i++) {
        item(cat, '', cat, '', i + 1, '', 'PENDENTE');
      }
    });

    var completo = itens.every(function (i) { return i.SituacaoItem === 'OK'; });
    itens.forEach(function (i) { i.SituacaoPedido = completo ? 'COMPLETO' : 'PENDENTE'; saida.push(i); });
  });
  return saida;
}

function refazerAlocacao() {
  return escreverAlocacao(montarAlocacao(lerAba('PEDIDOS'), lerAba('PED_QTD'), lerAba('EQUIP_ALOC'), lerAba('BARRIS')));
}

function escreverAlocacao(lista) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName('ALOCACAO') || ss.insertSheet('ALOCACAO');
  var linhas = [CAB_ALOC].concat(lista.map(function (o) {
    return CAB_ALOC.map(function (c) { return String(o[c]); });
  }));
  aba.clearContents();
  var faixa = aba.getRange(1, 1, linhas.length, CAB_ALOC.length);
  faixa.setNumberFormat('@');
  faixa.setValues(linhas);
  return lista;
}

// ---------------------------------------------------------------------------
// Envio por dia (macro EnviarAlocacao)
// ---------------------------------------------------------------------------
var DIAS_GUARDADOS = 7;   // dias nao enviados e mais antigos que isso saem da lista

function diaDaData(iso) {                       // "2026-12-24" -> "QUI"
  var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso);
  if (!m) return '';
  return ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'][new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).getUTCDay()];
}

/* Troca so os dias enviados. Os outros dias ficam como estavam, e a aba
   BARRIS nao e tocada: se o pedido voltar, os numeros dele reaparecem.      */
function receberDias(p) {
  var dias = {};
  (p.DIAS || []).forEach(function (d) { dias[String(d)] = true; });
  if (!Object.keys(dias).length || !p.PEDIDOS || p.PEDIDOS.length < 2) {
    return resposta(false, 'Dias ou pedidos ausentes.');
  }
  var trava = LockService.getScriptLock();
  trava.waitLock(30000);
  try {
    var cab = p.PEDIDOS[0], cPed = cab.indexOf('Pedido'), novos = {}, ficam = {};
    p.PEDIDOS.slice(1).forEach(function (l) { novos[String(l[cPed])] = true; });
    var limite = Utilities.formatDate(new Date(Date.now() - DIAS_GUARDADOS * 86400000), TZ, 'yyyy-MM-dd');

    lerAba('PEDIDOS').forEach(function (l) {
      if (!novos[l.Pedido] && !dias[diaDaData(l.Entrega)] && l.Entrega > limite) ficam[l.Pedido] = true;
    });
    var dados = {};
    ['PEDIDOS', 'PED_QTD', 'EQUIP_ALOC'].forEach(function (nome) {
      var novo = p[nome] || [], c = novo[0] || [];
      if (!c.length) throw new Error('Aba ausente no envio: ' + nome);
      var antigos = lerAba(nome).filter(function (l) { return ficam[l.Pedido]; })
        .map(function (l) { return c.map(function (h) { return l[h] == null ? '' : l[h]; }); });
      dados[nome] = [c].concat(antigos, novo.slice(1));
    });
    return publicarComTrava(dados);
  } finally {
    trava.releaseLock();
  }
}

// ---------------------------------------------------------------------------
// Troca de semana (macro LimparPainelTeste)
// ---------------------------------------------------------------------------
/* Limpa os dados da semana que passou.
   Sai tudo: ROTAS, EQUIP_DET, EQUIP, CONTATOS (a macro manda de novo ao publicar).
   Sai o que e de dia anterior a hoje: AJUSTES, PREVISOES, ACESSOS.
   Pedidos e barris: fica quem ainda esta com o cliente (recolha nao concluida).
   Numeros de barril que saem vao para BARRIS_ANTIGOS. Nada mais e tocado:
   HISTORICO, STATUS, ENCAIXES, ADIADAS, HORAS_ROTA, LOG_PAINEL, USUARIOS, PRODUTOS. */
var DIAS_SEM_DATA = 15;   // barril de pedido sem data conhecida: fica por esse prazo

function limparSemana() {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(30000)) return resposta(false, 'Outra gravacao em andamento. Tente de novo.');
  try {
    var hoje = eqHoje(), hojeIso = hoje.split('/').reverse().join('-'), ord = eqOrd(hoje);
    var pedidos = lerAba('PEDIDOS'), barris = lerAba('BARRIS'), ficha = {}, voltou = {}, falhou = {}, adiada = {};
    pedidos.forEach(function (p) { ficha[p.Pedido] = p; });
    lerStatus().forEach(function (s) { if (s.operacao === 'RECOLHA') (s.status === 'ok' ? voltou : falhou)[s.pedido] = true; });
    lerAba('HISTORICO').forEach(function (h) { if (h.Operacao === 'RECOLHA' && h.Resultado) (h.Resultado === 'ok' ? voltou : falhou)[h.Pedido] = true; });
    lerAba('ADIADAS').forEach(function (a) { if (eqOrd(a.ParaData) >= ord) adiada[a.Id.split('|')[0]] = true; });

    var fica = function (ped, quando) {
      if (voltou[ped]) return false;
      if (falhou[ped] || adiada[ped]) return true;
      var p = ficha[ped], iso = /^\d{4}-\d\d-\d\d$/;
      if (p && p.Entrega >= hojeIso) return true;
      if (p && iso.test(p.Recolha)) return p.Recolha >= hojeIso;
      var base = p && iso.test(p.Entrega) ? p.Entrega.split('-').reverse().join('/') : String(quando || '').slice(0, 10);
      return /^\d{2}\/\d{2}\/\d{4}$/.test(base) && eqOrd(base) >= eqOrd(eqMais(hoje, -DIAS_SEM_DATA));
    };

    // 1) Guarda os numeros que vao sair, antes de tirar qualquer coisa.
    var saem = barris.filter(function (b) { return !fica(b.Pedido, b.Quando); }), agora = eqAgora();
    guardarBarris(saem.filter(function (b) { return b.Barril; }).map(function (b) {
      var p = ficha[b.Pedido] || {}; b.Cliente = p.Cliente || ''; b.Entrega = p.Entrega || ''; b.Recolha = p.Recolha || ''; b.ArquivadoEm = agora; return b;
    }));
    // 2) Limpa.
    var ficam = barris.filter(function (b) { return saem.indexOf(b) < 0; });
    manterLinhas('BARRIS', function (b) { return fica(b.Pedido, b.Quando); });
    ['PEDIDOS', 'PED_QTD', 'EQUIP_ALOC'].forEach(function (n) { manterLinhas(n, function (l) { return fica(l.Pedido, ''); }); });
    ['ROTAS', 'EQUIP_DET', 'EQUIP', 'CONTATOS'].forEach(function (n) { manterLinhas(n, function () { return false; }); });
    ['AJUSTES', 'ACESSOS'].forEach(function (n) { manterLinhas(n, function (l) { return eqOrd(l.Data) >= ord; }); });
    manterLinhas('PREVISOES', function (l) { return eqOrd(l.Chave.slice(0, 10)) >= ord; });
    refazerAlocacao();
    SpreadsheetApp.flush();
    var comNum = function (l) { return l.filter(function (b) { return b.Barril; }).length; };
    return resposta(true, 'Barris liberados: ' + comNum(saem) + '. Barris que continuam com clientes: ' + comNum(ficam) + '.');
  } finally { trava.releaseLock(); }
}

function manterLinhas(nome, testa) {                    // regrava a aba so com o cabecalho e as linhas que passam
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!aba || aba.getLastRow() < 2) return;
  var nC = aba.getLastColumn(), v = aba.getRange(1, 1, aba.getLastRow(), nC).getValues();
  var objs = lerAba(nome), novo = [v[0]].concat(v.slice(1).filter(function (l, i) { return testa(objs[i]); }))
    .map(function (l) { return l.map(function (c) { return c == null ? '' : String(c); }); });
  if (novo.length === v.length) return;
  aba.clearContents();
  aba.getRange(1, 1, novo.length, nC).setNumberFormat('@').setValues(novo);
}

function guardarBarris(lista) {
  if (!lista.length) return;
  var ss = SpreadsheetApp.getActiveSpreadsheet(), aba = ss.getSheetByName('BARRIS_ANTIGOS'), cab = CAB_BARRIS.concat(['Cliente', 'Entrega', 'Recolha', 'ArquivadoEm']);
  if (!aba) { aba = ss.insertSheet('BARRIS_ANTIGOS'); aba.getRange(1, 1, 1, cab.length).setNumberFormat('@').setValues([cab]); }
  var ini = aba.getLastRow() + 1, falta = ini + lista.length - 1 - aba.getMaxRows();
  if (falta > 0) aba.insertRowsAfter(aba.getMaxRows(), falta);
  aba.getRange(ini, 1, lista.length, cab.length).setNumberFormat('@').setValues(lista.map(function (b) { return cab.map(function (c) { return String(b[c] == null ? '' : b[c]); }); }));
}

// ---------------------------------------------------------------------------
// Gravacao dos barris
// ---------------------------------------------------------------------------
function normalizarBarril(s) {
  var t = String(s || '').trim().toUpperCase().replace(/[\s\-.]+/g, ' ');
  var m = /^([A-Z]+) ?(\d+)$/.exec(t);
  return m ? m[1] + ' ' + m[2] : t;
}

function erroObj(codigo, msg, extra) {
  var o = { ok: false, codigo: codigo, mensagem: msg };
  if (extra) o.conflitos = extra;
  return o;
}

// Quem esta gravando: vem do login, conferido no doPost (Login.gs).
function quemGrava(p) { return p.usuario ? { nome: p.usuario.nome } : { codigo: 'LOGIN', mensagem: 'Entre com seu nome e senha.' }; }

/* { acao:"salvar_barris", token, pedido, confirmar:true|false,
     itens:[ {chave, barril, antes} ] }                                      */
function salvarBarris(p) {
  var r = gravar(p, [p]);
  if (r.codigo) return jsonOut(r);
  var x = r.resultados[0];
  if (x.ok) { x.barris = r.barris; x.mensagem = 'salvo'; }
  return jsonOut(x);
}

/* { acao:"salvar_lote", token, pedidos:[ {pedido, itens:[...]} ] }
   Um pedido com erro nao impede os outros.                                  */
function salvarLote(p) {
  return jsonOut(gravar(p, p.pedidos || []));
}

function gravar(p, lista) {
  var quem = quemGrava(p);
  if (quem.codigo) return erroObj(quem.codigo, quem.mensagem);
  if (!lista.length) return erroObj('DADOS', 'Nenhum pedido enviado.');

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return erroObj('OCUPADO', 'Outra gravacao em andamento. Tente de novo.');
  try {
    // Le cada aba uma vez so: e o que mais demora no Google.
    var pedidos = lerAba('PEDIDOS'), qtds = lerAba('PED_QTD'), equips = lerAba('EQUIP_ALOC');
    var barris = lerAba('BARRIS'), nAntes = barris.length;
    var vagas = {}, posicao = {}, recolhido = {}, mudou = {};
    montarAlocacao(pedidos, qtds, [], barris).forEach(function (v) { if (v.Chave) vagas[v.Chave] = v; });
    barris.forEach(function (b, i) { posicao[b.Chave] = i; });
    // Barril volta a ficar livre quando a recolha do pedido e marcada como feita.
    lerStatus().forEach(function (s) {
      if (s.operacao === 'RECOLHA' && s.status === 'ok') recolhido[s.pedido] = true;
    });

    var ctx = { vagas: vagas, barris: barris, posicao: posicao, recolhido: recolhido, mudou: mudou,
                quem: quem.nome, quando: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') };
    var resultados = lista.map(function (x) { return gravarPedido(ctx, x); });

    var linhas = Object.keys(mudou).map(Number).sort(function (a, b) { return a - b; });
    var aloc = montarAlocacao(pedidos, qtds, equips, barris);
    if (linhas.length) {
      escreverBarris(barris, linhas, nAntes);
      escreverAlocacao(aloc);
    }
    aloc.forEach(function (a) {
      resultados.forEach(function (r) { if (r.ok && r.pedido === a.Pedido) r.alocacao.push(a); });
    });
    SpreadsheetApp.flush();
    return { ok: true, resultados: resultados, barris: barris };
  } finally {
    trava.releaseLock();
  }
}

// Confere um pedido e altera ctx.barris na memoria. Com erro, nao altera nada.
function gravarPedido(ctx, p) {
  var pedido = String(p.pedido || '').trim(), itens = p.itens || [];
  function falha(codigo, msg, extra) { var o = erroObj(codigo, msg, extra); o.pedido = pedido; return o; }
  if (!pedido || !itens.length) return falha('DADOS', 'Pedido ou itens ausentes.');

  var novos = {}, usados = {}, conflitos = [], mesmoPedido = '';
  for (var i = 0; i < itens.length; i++) {
    var it = itens[i], chave = String(it.chave || ''), v = ctx.vagas[chave];
    if (!v || v.Pedido !== pedido) return falha('ITEM', 'O pedido mudou. Atualize o painel e tente de novo.');
    var num = normalizarBarril(it.barril);
    if (num && !/^[A-Z0-9 \/]{1,20}$/.test(num)) return falha('FORMATO', 'Numero invalido: ' + num);
    if (num && usados[num]) return falha('REPETIDO', num + ' aparece duas vezes neste pedido.');
    if (num) usados[num] = true;
    var atual = ctx.posicao[chave] === undefined ? '' : ctx.barris[ctx.posicao[chave]].Barril;
    if (atual !== normalizarBarril(it.antes) && atual !== num) {
      return falha('MUDOU', 'Outra pessoa ja gravou ' + (atual || 'uma alteracao') + ' neste item. Atualize o painel.');
    }
    novos[chave] = { num: num, v: v };
  }
  ctx.barris.forEach(function (b) {
    if (!b.Barril || novos[b.Chave] || !usados[b.Barril]) return;
    if (b.Pedido === pedido) mesmoPedido = b.Barril;
    else if (!ctx.recolhido[b.Pedido]) conflitos.push({ barril: b.Barril, pedido: b.Pedido });
  });
  if (mesmoPedido) return falha('REPETIDO', mesmoPedido + ' ja esta em outro item deste pedido.');
  if (conflitos.length && !p.confirmar) {
    return falha('CONFLITO', 'Barril ja informado em outro pedido em aberto.', conflitos);
  }

  Object.keys(novos).forEach(function (chave) {
    var n = novos[chave], v = n.v, pos = ctx.posicao[chave];
    if (pos === undefined) {
      if (!n.num) return;
      pos = ctx.posicao[chave] = ctx.barris.length;
      ctx.barris.push({});
    } else if (ctx.barris[pos].Barril === n.num) return;
    ctx.barris[pos] = { Chave: chave, Pedido: pedido, Empresa: v.Empresa, CodProduto: v.CodProduto,
      Produto: v.Descricao, Tamanho: v.Tamanho, Seq: String(v.Seq), Barril: n.num,
      Quem: ctx.quem, Quando: ctx.quando };
    ctx.mudou[pos] = true;
  });
  return { ok: true, pedido: pedido, alocacao: [] };
}

// Grava so as linhas alteradas; as novas vao em um bloco unico no fim.
function escreverBarris(barris, linhas, nAntes) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName('BARRIS');
  if (!aba) {
    aba = ss.insertSheet('BARRIS');
    aba.getRange(1, 1, 1, CAB_BARRIS.length).setValues([CAB_BARRIS]);
  }
  function valores(i) { return CAB_BARRIS.map(function (c) { return barris[i][c]; }); }
  function por(inicio, dados) {
    var faixa = aba.getRange(inicio + 2, 1, dados.length, CAB_BARRIS.length);
    faixa.setNumberFormat('@');
    faixa.setValues(dados);
  }
  linhas.filter(function (i) { return i < nAntes; }).forEach(function (i) { por(i, [valores(i)]); });
  var novas = linhas.filter(function (i) { return i >= nAntes; });
  if (novas.length) por(nAntes, novas.map(valores));
}
