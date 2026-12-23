/**********************************************************************
 * BARRIS e ALOCACAO  -  segundo arquivo do mesmo projeto Apps Script.
 *
 * Abas:
 *   PEDIDOS     uma linha por item de pedido            (macro)
 *   PED_QTD     quantidades por pedido                  (macro)
 *   EQUIP_ALOC  chopeiras, extratoras e cilindros       (macro)
 *   BARRIS      numeros informados no painel            (so o painel grava)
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
  return {
    ok: true,
    rotas: lerAba('ROTAS'), equip_det: lerAba('EQUIP_DET'), equip: lerAba('EQUIP'),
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
  var lista = montarAlocacao(lerAba('PEDIDOS'), lerAba('PED_QTD'), lerAba('EQUIP_ALOC'), lerAba('BARRIS'));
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
// Gravacao dos barris
// ---------------------------------------------------------------------------
function normalizarBarril(s) {
  var t = String(s || '').trim().toUpperCase().replace(/[\s\-.]+/g, ' ');
  var m = /^([A-Z]+) ?(\d+)$/.exec(t);
  return m ? m[1] + ' ' + m[2] : t;
}

function erro(codigo, msg, extra) {
  var o = { ok: false, codigo: codigo, mensagem: msg };
  if (extra) o.conflitos = extra;
  return jsonOut(o);
}

// Propriedade PINS, um por funcionario: "Ana=4821; Beto=7310"
function quemGrava(p) {
  var pins = PropertiesService.getScriptProperties().getProperty('PINS');
  if (!pins) {
    var nome = String(p.quem || '').replace(/[^\wÀ-ÿ .]/g, '').trim().slice(0, 40);
    return nome ? { nome: nome } : { codigo: 'NOME', mensagem: 'Informe seu nome.' };
  }
  var dado = String(p.pin || '').trim(), achou = '';
  pins.split(';').forEach(function (par) {
    var x = par.split('=');
    if (dado && x.length === 2 && x[1].trim() === dado) achou = x[0].trim();
  });
  return achou ? { nome: achou } : { codigo: 'PIN', mensagem: 'PIN incorreto.' };
}

/* { acao, pin, quem, pedido, confirmar:true|false,
     itens:[ {chave, barril, antes} ] }                              */
function salvarBarris(p) {
  // Com a propriedade PINS, o nome gravado vem do PIN. Sem ela, do nome digitado.
  var quem = quemGrava(p);
  if (quem.codigo) return erro(quem.codigo, quem.mensagem);

  var pedido = String(p.pedido || '').trim();
  var itens = p.itens || [];
  if (!pedido || !itens.length) return erro('DADOS', 'Pedido ou itens ausentes.');

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return erro('OCUPADO', 'Outra gravacao em andamento. Tente de novo.');
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var aba = ss.getSheetByName('BARRIS');
    if (!aba) {
      aba = ss.insertSheet('BARRIS');
      aba.getRange(1, 1, 1, CAB_BARRIS.length).setValues([CAB_BARRIS]);
    }
    var salvos = lerAba('BARRIS');
    var posicao = {};
    salvos.forEach(function (b, i) { posicao[b.Chave] = i; });

    var vagas = {};
    montarAlocacao(lerAba('PEDIDOS').filter(function (l) { return l.Pedido === pedido; }),
                   lerAba('PED_QTD'), [], salvos)
      .forEach(function (v) { if (v.Chave) vagas[v.Chave] = v; });

    // Barril volta a ficar livre quando a recolha do pedido e marcada como feita.
    var recolhido = {};
    lerStatus().forEach(function (s) {
      if (s.operacao === 'RECOLHA' && s.status === 'ok') recolhido[s.pedido] = true;
    });

    var novos = {}, usados = {}, conflitos = [], mesmoPedido = '';
    for (var i = 0; i < itens.length; i++) {
      var it = itens[i], chave = String(it.chave || ''), v = vagas[chave];
      if (!v) return erro('ITEM', 'O pedido mudou. Atualize o painel e tente de novo.');
      var num = normalizarBarril(it.barril);
      if (num && !/^[A-Z0-9 ]{1,20}$/.test(num)) return erro('FORMATO', 'Numero invalido: ' + num);
      if (num && usados[num]) return erro('REPETIDO', num + ' aparece duas vezes neste pedido.');
      if (num) usados[num] = true;
      var atual = posicao[chave] === undefined ? '' : salvos[posicao[chave]].Barril;
      if (atual !== normalizarBarril(it.antes) && atual !== num) {
        return erro('MUDOU', 'Outra pessoa ja gravou ' + (atual || 'uma alteracao') + ' neste item. Atualize o painel.');
      }
      novos[chave] = { num: num, v: v };
    }
    salvos.forEach(function (b) {
      if (!b.Barril || novos[b.Chave] || !usados[b.Barril]) return;
      if (b.Pedido === pedido) mesmoPedido = b.Barril;
      else if (!recolhido[b.Pedido]) conflitos.push({ barril: b.Barril, pedido: b.Pedido });
    });
    if (mesmoPedido) return erro('REPETIDO', mesmoPedido + ' ja esta em outro item deste pedido.');
    if (conflitos.length && !p.confirmar) {
      return erro('CONFLITO', 'Barril ja informado em outro pedido em aberto.', conflitos);
    }

    var quando = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    Object.keys(novos).forEach(function (chave) {
      var n = novos[chave], v = n.v, linha;
      if (posicao[chave] === undefined) {
        if (!n.num) return;
        linha = salvos.length + 2; posicao[chave] = salvos.length; salvos.push({});
      } else {
        if (salvos[posicao[chave]].Barril === n.num) return;
        linha = posicao[chave] + 2;
      }
      var faixa = aba.getRange(linha, 1, 1, CAB_BARRIS.length);
      faixa.setNumberFormat('@');
      faixa.setValues([[chave, pedido, v.Empresa, v.CodProduto, v.Descricao, v.Tamanho,
                        String(v.Seq), n.num, quem.nome, quando]]);
    });
    SpreadsheetApp.flush();
    var aloc = refazerAlocacao();
    return jsonOut({ ok: true, mensagem: 'salvo', barris: lerAba('BARRIS'),
      alocacao: aloc.filter(function (a) { return a.Pedido === pedido; }) });
  } finally {
    trava.releaseLock();
  }
}
