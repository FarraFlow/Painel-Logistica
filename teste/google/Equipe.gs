/**********************************************************************
 * EQUIPE e ACOMPANHAMENTO  -  terceiro arquivo do mesmo projeto Apps Script.
 *
 * O que faz:
 *   - pagina da equipe (freteiro/ajudante): le so a rota do link e da baixa;
 *   - aba Acompanhamento: reordenar, carro quebrado, adiar, fechar, reabrir,
 *     inicio e termino da rota;
 *   - aba Historico: baixas e fotos dos ultimos 60 dias.
 *
 * NAO mexe nas abas da macro (ROTAS, EQUIP...), nem na roteirizacao e
 * simulacao da planilha do Excel.
 *
 * Abas proprias (criadas sozinhas):
 *   HISTORICO    uma linha por parada informada (data + dia + pedido + operacao)
 *   AJUSTES      ordem alterada no painel, uma linha por data
 *   ADIADAS      paradas passadas para outro dia
 *   HORAS_ROTA   inicio e termino informados pelo plantonista
 *   ACESSOS      codigo do link de cada rota
 *   PREVISOES    ultima previsao calculada de cada rota
 *   LOG_PAINEL   quem mudou o que
 *   ENDERECOS    endereco da recolha alterado no painel
 *   TROCAS       equipamentos trocados na montagem ou entrega e avarias vistas na recolha (Entra vazio)
 *
 * PRIMEIRA VEZ: escolha a funcao instalarEquipe no editor e clique em
 * Executar. Ela cria as abas, a pasta de fotos e a limpeza diaria.
 *
 * Propriedades do script (Configuracoes do projeto > Propriedades do script):
 *   SEGREDO_LOGIN   criada sozinha; assina os acessos (Login.gs). Nao apague nem compartilhe.
 *   LIMITE_TRANSITO opcional: consultas de transito por mes (padrao 1500)
 *
 * TRANSITO: usa o mesmo servico /simular que a planilha do Excel chama. Nao
 * precisa de chave aqui, e nada muda no servico nem na planilha. Se ele falhar
 * ou o limite for atingido, a previsao usa os horarios previos da planilha.
 **********************************************************************/

// true = ambiente de teste: o link da equipe nao vence e a previsao trata
// qualquer dia publicado como se fosse hoje. Em producao, mudar para false.
var EQ_TESTE = true;

var EQ_DIAS_FOTOS = 60;
var EQ_SEDE = 'RUA MAXWELL, 418 - ANDARAÍ, RIO DE JANEIRO';
var EQ_ABRE = '07:00';                                // o link do freteiro so abre a partir desta hora, no dia da rota
var EQ_PASTA = 'Fotos Painel Farra Flow' + (EQ_TESTE ? ' (teste)' : '');
// Servico de simulacao de rota (Cloud Run). So consulta; cada trecho gasta uma consulta do Google.
var EQ_SIMULAR = 'https://roteirizacao-api-farra-325538840848.us-central1.run.app/simular';
var EQ_DOW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
var EQ_PARADA_MIN = { ENTREGA: 15, MONTAGEM: 30, RECOLHA: 30, RECARREGAR: 20, DESCARREGAR: 20,
                      CARREGAR: 20, DESCARGA: 20, 'BUSCAR CARGA': 30 };
var EQ_ABAS = {
  HISTORICO: ['Chave', 'Data', 'Dia', 'Rota', 'Num', 'Pedido', 'Operacao', 'Cliente', 'Empresa',
              'Vendedor', 'Resultado', 'Quando', 'Por', 'Motivo', 'Foto', 'Adiada', 'Lacrados',
              'SemIda', 'Registrado', 'FotoDe', 'HoraPor'],   // Foto: ate 2, separadas por virgula. SemIda: caiu sem a equipe ir ao local.
              // Registrado e HoraPor: quando a baixa foi feita e quem corrigiu a hora no painel
  EQUIPE_ROTA: ['Chave', 'Data', 'Rota', 'Motorista', 'Ajudante', 'DeMotorista', 'DeAjudante', 'Quem', 'Quando'],
  AJUSTES: ['Data', 'Ajuste', 'Quem', 'Quando'],
  ADIADAS: ['Id', 'DeData', 'DeRota', 'ParaData', 'ParaDia', 'ParaRota', 'Pos', 'Parada',
            'Motivo', 'Quem', 'Quando'],
  HORAS_ROTA: ['Chave', 'Data', 'Rota', 'Inicio', 'Termino', 'Quem', 'Quando'],
  ACESSOS: ['Codigo', 'Data', 'Dia', 'Rota', 'CriadoEm'],
  PREVISOES: ['Chave', 'Previsao', 'Quando'],
  ENCAIXES: ['Id', 'Data', 'Rota', 'Pos', 'Estado', 'Parada', 'Telefone', 'Obs', 'Recolha', 'Motivo', 'Origem', 'Quem', 'Quando'],
  USUARIOS: ['Nome', 'Senha', 'Funcao', 'Ativo', 'Chave', 'UltimoAcesso'],
  LOG_PAINEL: ['Id', 'Quando', 'Data', 'Quem', 'Texto', 'Ciente'],
  ENDERECOS: ['Id', 'Data', 'Rota', 'Parada', 'Pedido', 'Operacao', 'Cliente', 'Empresa', 'Vendedor', 'De', 'DeBairro', 'Para', 'Bairro', 'Complemento', 'Quem', 'Quando', 'Desfeito'],
  TROCAS: ['Id', 'Data', 'Rota', 'Parada', 'Pedido', 'Operacao', 'Cliente', 'Empresa', 'Vendedor', 'Tipo', 'Sai', 'Entra', 'Descricao',
           'Produto', 'Motivo', 'Quem', 'Quando', 'Origem', 'Reaproveita', 'Fora', 'Desfeita']
           // Reaproveita: pedidos da mesma rota que iam usar o que entrou. Fora: o que saiu nao estava na lista do pedido.
};

// ---------------------------------------------------------------------------
// Entrada: chamado pelo doPost do Codigo.gs para acoes que comecam com
// "equipe_" ou "ac_". Devolve um objeto; o Codigo.gs transforma em JSON.
// ---------------------------------------------------------------------------
function tratarEquipe(p) {
  var acao = String(p.acao);
  EQ_FILA = [];
  if (acao === 'equipe_ler') return equipeLer(p);
  if (acao === 'equipe_baixa') return eqConcluir(comTrava(function () { return equipeBaixa(p); }));
  if (acao === 'equipe_troca_desfaz') return eqConcluir(comTrava(function () { return equipeTrocaDesfaz(p); }));
  if (acao === 'equipe_troca') return eqConcluir(comTrava(function () { return equipeTroca(p); }));

  var quem = quemGrava(p);
  if (quem.codigo) return erroObj(quem.codigo, quem.mensagem);
  p.quemNome = quem.nome;
  if (acao === 'ac_simular') return acSimular(p);
  if (acao === 'ac_enc_lista') return acEncLista(p);         // Encaixes.gs
  if (acao === 'ac_contato') return acContato(p);

  var mapa = { ac_reservar: acReservar, ac_liberar: acLiberar, ac_ordem: acOrdem, ac_quebra: acQuebra,
               ac_adiar: acAdiar, ac_fechar: acFechar, ac_foto: acFoto, ac_quando: acQuando, ac_equipe: acEquipe, ac_reabrir: acReabrir, ac_hora: acHora,
               ac_ciente: acCiente, ac_acesso: acAcesso, ac_troca: acTroca, ac_troca_desfaz: acTrocaDesfaz, ac_endereco: acEndereco, ac_endereco_desfaz: acEnderecoDesfaz,
               ac_encaixar: acEncaixar, ac_enc_nao: acEncNao, ac_enc_desfazer: acEncDesfazer, ac_enc_equip: acEncEquip };
  if (!mapa[acao]) return erroObj('ACAO', 'acao desconhecida');
  return eqConcluir(comTrava(function () { return mapa[acao](p); }));
}

// Depois de gravar e soltar a trava: consulta o transito das rotas alteradas e
// monta a resposta. Assim ninguem espera a consulta de outra pessoa.
var EQ_FILA = [];
function eqConcluir(o) {
  if (!o || !o.ok) return o;
  EQ_FILA.forEach(function (x) { eqCalcularPrevisao(x.dia, x.rota); });
  EQ_FILA = [];
  if (o.equipe) { var l = equipeLer(o.equipe); if (!l.ok) l.gravou = true; return l; }
  return o.montar ? eqMontarResposta(o.extra) : o;
}

function comTrava(fn) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return erroObj('OCUPADO', 'Outra gravacao em andamento. Tente de novo.');
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { trava.releaseLock(); }
}

// Plantonista ou supervisor, pela coluna Funcao da aba USUARIOS. Se ninguem tem funcao, vale para todos.
function ehPlantonista(nome) {
  var f = loginUsuarios(false).filter(function (u) { return /plantonista|supervisor/i.test(u.Funcao); });
  return !f.length || f.some(function (u) { return loginNome(u.Nome) === loginNome(nome); });
}

// ---------------------------------------------------------------------------
// Abas proprias
// ---------------------------------------------------------------------------
function eqAba(nome) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), aba = ss.getSheetByName(nome), cab = EQ_ABAS[nome];
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.getRange(1, 1, 1, cab.length).setNumberFormat('@').setValues([cab]);
  } else if (aba.getLastColumn() < cab.length) aba.getRange(1, 1, 1, cab.length).setValues([cab]);      // coluna nova no fim
  return aba;
}

function eqGravar(nome, campo, valor, obj) {          // atualiza a linha ou cria uma nova
  var aba = eqAba(nome), cab = EQ_ABAS[nome], n = aba.getLastRow(), linha = 0;
  if (campo && n >= 2) {
    var col = aba.getRange(2, cab.indexOf(campo) + 1, n - 1, 1).getValues();
    for (var i = 0; i < col.length; i++) if (String(col[i][0]) === String(valor)) { linha = i + 2; break; }
  }
  if (!linha) linha = n + 1;
  if (linha > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 200);
  aba.getRange(linha, 1, 1, cab.length).setNumberFormat('@').setValues([cab.map(function (c) {
    return obj[c] == null ? '' : String(obj[c]);
  })]);
}

function eqApagar(nome, testa) {
  var aba = eqAba(nome), linhas = lerAba(nome);
  for (var i = linhas.length - 1; i >= 0; i--) if (testa(linhas[i])) aba.deleteRow(i + 2);
}

// ---------------------------------------------------------------------------
// Datas e horas
// ---------------------------------------------------------------------------
function eqAgora() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'); }
function eqHoje() { return eqAgora().slice(0, 10); }
function eqOrd(data) { return data.slice(6, 10) + data.slice(3, 5) + data.slice(0, 2); }     // dd/MM/yyyy -> yyyyMMdd
function eqDate(data) { return new Date(+data.slice(6, 10), +data.slice(3, 5) - 1, +data.slice(0, 2), 12); }
function eqMais(data, n) {
  var d = eqDate(data); d.setDate(d.getDate() + n);
  return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
}
function eqDiaDe(data) { return EQ_DOW[eqDate(data).getDay()]; }

function eqMin(h) {                                    // "09:30", "13H", "11H30" -> minutos
  var m = /^\s*(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(String(h == null ? '' : h));
  if (m) return +m[1] * 60 + (+m[2] || 0);
  var f = parseFloat(String(h || '').replace(',', '.'));
  return f > 0 && f < 1 ? Math.round(f * 1440) : null;
}
function eqHm(m) {
  if (m == null) return '';
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
}

// Data de cada dia publicado: vem da aba EQUIP (Controle_Equip da planilha).
// Se faltar, usa a semana de terca a segunda da ultima publicacao.
function eqDatas(ctx) {
  var out = {};
  ctx.equip.forEach(function (e) {
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(e.Data) && eqDiaDe(e.Data) === e.Dia) out[e.Dia] = e.Data;
  });
  var pub = ctx.rotas.length ? String(ctx.rotas[0].PublicadoEm).slice(0, 10) : '';
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(pub)) pub = eqHoje();
  var terca = eqMais(pub, -((eqDate(pub).getDay() + 5) % 7));
  for (var i = 0; i < 7; i++) { var d = eqMais(terca, i), s = eqDiaDe(d); if (!out[s]) out[s] = d; }
  return out;
}

// ---------------------------------------------------------------------------
// Contexto: cada aba e lida uma vez so por chamada
// ---------------------------------------------------------------------------
function eqContexto() {
  var ctx = { rotas: lerAba('ROTAS'), equip: lerAba('EQUIP'), hist: {}, ajustes: {}, adiadas: lerAba('ADIADAS'), encaixes: lerAba('ENCAIXES'),
              horas: {}, equipes: {}, prev: {}, status: {}, agora: eqAgora() };
  lerAba('HISTORICO').forEach(function (h) { ctx.hist[h.Chave] = h; });
  lerAba('AJUSTES').forEach(function (a) { try { ctx.ajustes[a.Data] = JSON.parse(a.Ajuste); } catch (e) {} });
  lerAba('HORAS_ROTA').forEach(function (h) { ctx.horas[h.Chave] = h; });
  lerAba('EQUIPE_ROTA').forEach(function (h) { ctx.equipes[h.Chave] = h; });
  lerAba('PREVISOES').forEach(function (h) { try { ctx.prev[h.Chave] = JSON.parse(h.Previsao); } catch (e) {} });
  lerStatus().forEach(function (s) { ctx.status[s.dia + '|' + s.pedido + '|' + s.operacao] = s; });
  ctx.ends = lerAba('ENDERECOS').filter(function (t) { return t.Id && !t.Desfeito; });
  ctx.trocas = lerAba('TROCAS').filter(function (t) { return t.Id && !t.Desfeita; });
  ctx.datas = eqDatas(ctx);
  return ctx;
}

function eqReal(ped) { return /^\d+$/.test(String(ped)) && Number(ped) > 0; }

function eqParada(r, n) {
  var op = String(r.Operacao || '').toUpperCase().trim(), real = eqReal(r.Pedido);
  return { id: real ? r.Pedido + '|' + op : '@' + r.RotaNum + '.' + n + '|' + op, pedido: real ? r.Pedido : '',
    op: op, cliente: r.Cliente, empresa: r.Empresa, vendedor: r.Vendedor, local: r.Local, regiao: r.Regiao,
    endereco: r.Endereco, previo: eqMin(r.HrPrevio) ? eqHm(eqMin(r.HrPrevio)) : '', partir: r.APartirDe,
    evento: r.Evento, B10: r.B10, B20: r.B20, B30: r.B30, B50: r.B50 };
}

function eqAssinatura(linhas) {
  var txt = linhas.map(function (r) { return [r.RotaNum, r.Pedido, r.Operacao, r.Cliente].join('|'); }).join('\n');
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, txt, Utilities.Charset.UTF_8));
}

// Monta um dia com os ajustes do painel por cima do que a macro publicou.
//  - se o dia foi republicado com alteracao, vale a ordem do Excel;
//  - baixas, fotos, motivos e adiadas nunca se perdem.
function eqMontarDia(ctx, dia) {
  var data = ctx.datas[dia], linhas = ctx.rotas.filter(function (r) { return r.Dia === dia; });
  var rotas = [], porNum = {}, pool = {}, conta = {};
  linhas.forEach(function (r) {
    if (!porNum[r.RotaNum]) {
      porNum[r.RotaNum] = { rota: r.RotaNum, motorista: r.Motorista, ajudante: r.Ajudante, link: r.LinkMaps, ids: [] };
      rotas.push(porNum[r.RotaNum]);
    }
    conta[r.RotaNum] = (conta[r.RotaNum] || 0) + 1;
    var p = eqParada(r, conta[r.RotaNum]);
    if (pool[p.id]) p.id += '#' + conta[r.RotaNum];
    pool[p.id] = p; porNum[r.RotaNum].ids.push(p.id);
  });
  // Troca de equipe feita no painel. Vale enquanto a planilha trouxer os mesmos nomes de quando foi trocada.
  rotas.forEach(function (r) {
    var e = ctx.equipes[data + '|' + r.rota]; r.deMot = r.motorista; r.deAju = r.ajudante;
    if (e && e.DeMotorista === r.motorista && e.DeAjudante === r.ajudante) { r.motorista = e.Motorista; r.ajudante = e.Ajudante; r.trocou = true; }
  });
  rotas.forEach(function (r) { r.pub = r.ids.slice(); r.pubIni = (pool[r.pub[0]] || {}).previo || ''; });   // como saiu da planilha

  var assin = eqAssinatura(linhas), aj = ctx.ajustes[data], valido = !!aj && aj.assin === assin, fila = [];
  var chegam = ctx.adiadas.filter(function (a) { return a.ParaData === data && !pool[a.Id]; });
  chegam.forEach(function (a) { var p = JSON.parse(a.Parada); p.id = a.Id; p.veioDe = a.DeData; p.previo = ''; pool[a.Id] = p; });

  var enc = encDoDia(ctx, data, pool), encFora = 0;      // Encaixes.gs
  enc.forEach(function (a) { pool[a.Id] = a.parada; });

  if (valido) {
    Object.keys(aj.extras || {}).forEach(function (id) { pool[id] = aj.extras[id]; });
    var usados = {};
    rotas.forEach(function (r) {
      r.ids = (aj.ordem[r.rota] || []).filter(function (id) { var ok = pool[id] && !usados[id]; usados[id] = 1; return ok; });
      r.quebrou = (aj.quebrou || []).indexOf(r.rota) >= 0;
    });
    linhas.length && rotas.forEach(function (r) { r.usados = usados; });
  }
  chegam.sort(function (a, b) { return a.Pos - b.Pos; }).forEach(function (a) {
    if (rotas.some(function (r) { return r.ids.indexOf(a.Id) >= 0; })) return;
    var r = porNum[a.ParaRota];
    if (r) r.ids.splice(Math.min(Number(a.Pos) || 0, r.ids.length), 0, a.Id);
    else fila.push({ id: a.Id, cliente: pool[a.Id].cliente, op: pool[a.Id].op, pedido: pool[a.Id].pedido, motivo: a.Motivo, deData: a.DeData });
  });

  enc.forEach(function (a) {
    if (rotas.some(function (r) { return r.ids.indexOf(a.Id) >= 0; })) return;
    var r = porNum[a.ParaRota]; if (r) r.ids.splice(Math.min(a.Pos, r.ids.length), 0, a.Id); else encFora++;
  });

  rotas.forEach(function (r) {
    delete r.usados;
    var h = ctx.horas[data + '|' + r.rota];
    r.inicio = h ? h.Inicio : ''; r.termino = h ? h.Termino : '';
    r.fechada = !r.termino && eqOrd(ctx.agora.slice(0, 10)) > eqOrd(eqUltimoDia(ctx, data, r.rota));
    r.paradas = r.ids.map(function (id, i) {
      var p = {}, o = pool[id]; Object.keys(o).forEach(function (k) { p[k] = o[k]; });
      p.num = i + 1; p.res = eqResultado(ctx, data, dia, p);
      eqAplicarEndereco(ctx, data, p); encAtual(ctx, p);   // Encaixes.gs
      p.trocas = eqTrocasDe(ctx, data, id); p.usado = eqUsadoAntes(ctx, data, p);
      var av = encAvisos(encObs(ctx)[id.split('|')[0]], p.op, data); p.pgto = av.pgto; p.consig = av.consig; p.ded = av.ded;   // Encaixes.gs
      return p;
    });
    delete r.ids;
    eqMarcarSede(r);
    eqAplicarPrevisao(ctx, data, r);
  });
  return { dia: dia, data: data, assin: assin, alterado: valido, rotas: rotas, fila: fila, encFora: encFora };
}

// Passagem pela sede nao recebe baixa: conta como feita quando uma parada
// posterior ja foi informada, ou quando nao resta mais nada na rota.
function eqMarcarSede(r) {
  var falta = r.paradas.some(function (p) { return !p.res && !eqEhSede(p); }), depois = false;
  for (var i = r.paradas.length - 1; i >= 0; i--) {
    var p = r.paradas[i]; p.sede = eqEhSede(p);
    if (p.sede && !p.res && (depois || !falta)) p.res = { r: 'sede', quando: '', por: '', motivo: '', foto: '', adiada: '' };
    if (!p.sede && p.res) depois = true;
  }
}

function eqResultado(ctx, data, dia, p) {
  var h = ctx.hist[data + '|' + p.id];
  if (h && h.Resultado) return { r: h.Resultado, quando: h.Quando, por: h.Por, motivo: h.Motivo, foto: h.Foto, adiada: h.Adiada, lacrados: h.Lacrados || '', semIda: h.SemIda || '', registrado: h.Registrado || '', fotoDe: h.FotoDe || '', horaPor: h.HoraPor || '' };
  var s = p.pedido ? ctx.status[dia + '|' + p.pedido + '|' + p.op] : null;     // marcado direto na aba Rotas
  if (s && s.status) {
    var dif = (eqDate(s.quando.slice(0, 10)) - eqDate(data)) / 864e5;
    if (dif > -4 && dif < 7) return { r: s.status, quando: s.quando, por: 'aba Rotas', motivo: '', foto: '', adiada: '' };
  }
  return null;
}

function eqAcharRota(d, rota) {
  for (var i = 0; i < d.rotas.length; i++) if (String(d.rotas[i].rota) === String(rota)) return d.rotas[i];
  return null;
}
function eqAcharParada(d, id) {
  for (var i = 0; i < d.rotas.length; i++) for (var j = 0; j < d.rotas[i].paradas.length; j++)
    if (d.rotas[i].paradas[j].id === id) return { rota: d.rotas[i], parada: d.rotas[i].paradas[j] };
  return null;
}
function eqPendentes(r) { return r.paradas.filter(function (p) { return !p.res; }); }

// ---------------------------------------------------------------------------
// Leitura do painel (usado pelo lerTudo do Barris.gs)
// ---------------------------------------------------------------------------
function eqAcompanhamento(ctx) {
  ctx = ctx || eqContexto();
  var dias = {};
  EQ_DOW.forEach(function (d) { dias[d] = eqMontarDia(ctx, d); });
  var datas = {}; EQ_DOW.forEach(function (d) { datas[ctx.datas[d]] = 1; });
  return { dias: dias, hoje: ctx.agora.slice(0, 10), reservas: eqReservas(), sedeFica: true, troca: true, endereco: true, encEquip: true, fotosDias: EQ_DIAS_FOTOS,
    adiadas: ctx.adiadas.filter(function (a) { return datas[a.DeData]; }).map(function (a) {
      var p = JSON.parse(a.Parada);
      return { id: a.Id, cliente: p.cliente, op: p.op, pedido: p.pedido, deData: a.DeData, paraData: a.ParaData, paraDia: a.ParaDia, paraRota: a.ParaRota, pos: a.Pos, motivo: a.Motivo };
    }),
    log: lerAba('LOG_PAINEL').filter(function (l) { return datas[l.Data]; }).slice(-60).reverse() };
}

// As outras abas do painel passam a mostrar a mesma ordem do Acompanhamento.
function eqRotasAjustadas(ctx, ac) {
  var orig = {};
  ctx.rotas.forEach(function (r) { (orig[r.Dia] = orig[r.Dia] || []).push(r); });
  var out = [], pub = ctx.rotas.length ? ctx.rotas[0].PublicadoEm : '';
  Object.keys(orig).forEach(function (dia) {
    var d = ac.dias[dia], mudou = d.alterado || d.rotas.some(function (r) { return r.trocou || r.paradas.some(function (p) { return p.veioDe || p.encaixe || p.endAlt; }); });
    if (!mudou) { out = out.concat(orig[dia]); return; }
    d.rotas.forEach(function (r) {
      var link = 'https://www.google.com/maps/dir/' + [EQ_SEDE].concat(r.paradas.map(function (p) { return p.endereco; }).filter(String)).map(encodeURIComponent).join('/');
      r.link = link;
      r.paradas.forEach(function (p) {
        out.push({ Dia: dia, RotaNum: r.rota, Motorista: r.motorista, Ajudante: r.ajudante, LinkMaps: link, Pedido: p.pedido || '0',
          Vendedor: p.vendedor, Operacao: p.op, Empresa: p.empresa, Local: p.local, Regiao: p.regiao, Cliente: p.cliente, HrPrevio: p.previo,
          APartirDe: p.partir, Evento: p.evento, Endereco: p.endereco, B10: p.B10, B20: p.B20, B30: p.B30, B50: p.B50, PublicadoEm: pub });
      });
    });
  });
  return out;
}

function eqResposta(extra) { return { ok: true, montar: true, extra: extra }; }
function eqMontarResposta(extra) {                      // depois de cada alteracao, o painel recebe tudo atualizado
  SpreadsheetApp.flush();
  var ctx = eqContexto(), ac = eqAcompanhamento(ctx);
  var o = { ok: true, acomp: ac, rotas: eqRotasAjustadas(ctx, ac), status: lerStatus() };
  Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
  return o;
}

function eqLog(data, quem, texto) {
  eqGravar('LOG_PAINEL', null, null, { Id: Utilities.getUuid(), Quando: eqAgora(), Data: data, Quem: quem, Texto: texto,
    Ciente: ehPlantonista(quem) ? quem : '' });
}

// ---------------------------------------------------------------------------
// Baixa: HISTORICO + check da aba Rotas (STATUS)
// ---------------------------------------------------------------------------
function eqSalvarBaixa(ctx, d, a, b) {
  var p = a.parada, chave = d.data + '|' + p.id, ant = ctx.hist[chave] || {};
  if (p.res && p.res.adiada && b.r !== 'nao') eqApagar('ADIADAS', function (x) { return x.Id === p.id && x.DeData === d.data; });
  if (b.guarda && ant.Resultado === 'nao') {              // pedido refeito: a tentativa anterior continua no Historico
    var velha = {}; Object.keys(ant).forEach(function (k) { velha[k] = ant[k]; });
    velha.Chave = chave + '|tentativa ' + ant.Quando; velha.Adiada = ''; velha.Motivo = ant.Motivo + ' (reaberto depois)';
    eqGravar('HISTORICO', 'Chave', velha.Chave, velha);
  }
  eqGravar('HISTORICO', 'Chave', chave, { Chave: chave, Data: d.data, Dia: d.dia, Rota: a.rota.rota, Num: p.num, Pedido: p.pedido,
    Operacao: p.op, Cliente: p.cliente, Empresa: p.empresa, Vendedor: p.vendedor, Resultado: b.r, Quando: b.r ? (b.quando || eqAgora()) : '',
    Por: b.r ? b.por : '', Motivo: b.r ? b.motivo || '' : '', Foto: b.foto != null ? b.foto : ant.Foto || '', Adiada: b.adiada || '',
    Lacrados: b.r === 'ok' && p.op === 'RECOLHA' ? b.lacrados || '' : '',
    SemIda: b.r !== 'nao' ? '' : b.semIda != null ? b.semIda : b.adiada ? ant.SemIda : '', Registrado: b.registrado != null ? b.registrado : b.adiada ? ant.Registrado : '',
    HoraPor: b.horaPor != null ? b.horaPor : b.adiada ? ant.HoraPor : '', FotoDe: b.foto != null ? b.fotoDe || '' : ant.FotoDe || '' });      // barris que voltaram fechados
  if (p.pedido && p.op) salvarStatus({ dia: d.dia, pedido: p.pedido, operacao: p.op, status: b.r });
}

function eqTexto(s, n) { return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n || 80); }

// Texto digitado que comeca com = + - @ viraria formula na planilha.
function eqLivre(s, n) { return eqTexto(s, n).replace(/^[=+\-@]+/, ''); }

// ---------------------------------------------------------------------------
// Pagina da equipe
// ---------------------------------------------------------------------------
function eqAcesso(p) {
  var cod = String(p.codigo || '').trim();
  if (!/^[A-Za-z0-9]{20,40}$/.test(cod)) return null;
  var a = lerAba('ACESSOS').filter(function (x) { return x.Codigo === cod; })[0];
  if (!a) return null;
  return a;
}

function equipeRota(ctx, a) {
  if (ctx.datas[a.Dia] !== a.Data) return null;         // a semana ja foi substituida
  var d = eqMontarDia(ctx, a.Dia), r = eqAcharRota(d, a.Rota);
  return r ? { d: d, r: r } : null;
}

// Antes da hora, o link nao mostra nem recebe nada. Devolve o aviso, ou '' quando ja pode abrir.
function eqCedo(ctx, data) {
  if (eqOrd(ctx.agora.slice(0, 10)) + ctx.agora.slice(11, 16) >= eqOrd(data) + EQ_ABRE) return '';
  return EQ_ABRE.replace(/^0/, '').replace(/:00$/, 'h').replace(':', 'h') + ' do dia ' + data.slice(0, 5);
}

// Equipamentos de cada parada, ja com as trocas feitas na rua. { id: [{cat, n, d, produto, antes}] }
function eqEquips(ctx, data, paradas) {
  var peds = {}; paradas.forEach(function (q) { if (q.pedido) peds[q.pedido] = 1; });
  var eq = {};
  lerAba('EQUIP_DET').forEach(function (e) { if (peds[e.Pedido]) (eq[e.Pedido] = eq[e.Pedido] || []).push({ cat: e.Categoria, n: e.Numero, d: e.Descricao }); });
  lerAba('ALOCACAO').forEach(function (e) {
    if (peds[e.Pedido] && e.Tipo === 'BARRIL') (eq[e.Pedido] = eq[e.Pedido] || []).push({ cat: 'BARRIL', n: e.Numero, d: e.Tamanho, produto: e.Descricao });
  });
  // Recolha de pedido que saiu na troca de semana: usa os numeros guardados.
  var semB = paradas.filter(function (q) { return q.op === 'RECOLHA' && q.pedido && !(eq[q.pedido] || []).some(function (e) { return e.cat === 'BARRIL'; }); });
  if (semB.length) {
    var velhos = lerAba('BARRIS_ANTIGOS');
    semB.forEach(function (q) {
      var l = velhos.filter(function (b) { return b.Pedido === q.pedido && b.Barril; }), vez = l.length ? l[l.length - 1].ArquivadoEm : '';
      l = l.filter(function (b) { return b.ArquivadoEm === vez; }).map(function (b) { return { cat: 'BARRIL', n: b.Barril, d: b.Tamanho, produto: b.Produto }; });
      if (!l.length) return;
      [10, 20, 30, 50].forEach(function (t) { for (var n = (Number(q['B' + t]) || 0) - l.filter(function (b) { return parseInt(b.d, 10) === t; }).length; n > 0; n--) l.push({ cat: 'BARRIL', n: '', d: t + 'L', produto: '' }); });
      eq[q.pedido] = (eq[q.pedido] || []).concat(l);
    });
  }
  var out = {};
  paradas.forEach(function (q) { out[q.id] = eqAplicarTrocas(eq[q.pedido] || encEquip(q), q.trocas || eqTrocasDe(ctx, data, q.id), q); });
  return out;
}

function equipeLer(p, jaCtx) {
  var a = eqAcesso(p);
  if (!a) return erroObj('LINK', 'Link inválido. Peça um novo ao plantonista.');
  var ctx = jaCtx || eqContexto(), x = equipeRota(ctx, a);
  if (!x) return erroObj('LINK', 'Esta rota não está mais publicada.');
  var cedo = eqCedo(ctx, x.d.data); if (cedo) return erroObj('CEDO', 'Esta rota abre às ' + cedo + '.');
  if (x.r.termino || x.r.fechada) return erroObj('ENCERRADA', 'Rota encerrada');
  var peds = {}, eq = eqEquips(ctx, x.d.data, x.r.paradas); x.r.paradas.forEach(function (q) { if (q.pedido) peds[q.pedido] = 1; });
  x.r.paradas.forEach(function (q) { if (q.encaixe) peds[q.id.split('|')[0]] = 1; });
  var ct = encContatos(ctx, peds);
  return { ok: true, dia: x.d.dia, data: x.d.data, rota: x.r.rota, motorista: x.r.motorista, ajudante: x.r.ajudante, quebrou: !!x.r.quebrou, fonte: x.r.fonte || '', troca: true, desfaz: true,
    paradas: x.r.paradas.map(function (q) {
      var c = ct[q.id.split('|')[0]] || {};
      return { tel: c.tel || '', obs: c.obs || '', itens: encTxtItens(q), ded: q.ded || '', id: q.id, num: q.num, pedido: q.pedido, op: q.op, cliente: q.cliente, empresa: q.empresa, vendedor: q.vendedor, local: q.local,
        endereco: q.endereco, endAlt: !!q.endAlt, endCompl: q.endAlt ? q.endR.compl : '', evento: encEvento(q, x.d.data), partir: q.partir, prev: q.res ? '' : q.prev || '', sede: eqEhSede(q), B10: q.B10, B20: q.B20, B30: q.B30, B50: q.B50,
        res: q.res ? { r: q.res.r, quando: q.res.quando, por: q.res.por, motivo: q.res.motivo, foto: q.res.foto ? q.res.foto.split(',').length : 0, horaPor: q.res.registrado ? q.res.horaPor || 'plantonista' : '', semIda: q.res.semIda || '', adiada: q.res.adiada, lacrados: q.res.lacrados || '' } : null,
        temFoto: !!(ctx.hist[x.d.data + '|' + q.id] || {}).Foto, equip: eq[q.id], trocas: q.trocas, usado: q.usado };
    }) };
}

// Passagem pela sede: aparece para a equipe, mas nao pede foto nem baixa.
function eqEhSede(p) { return !p.pedido && p.op !== 'BUSCAR CARGA' && /SEDE|MAXWELL/i.test(p.cliente + ' ' + p.local + ' ' + p.endereco); }

/* { acao:"equipe_baixa", codigo, id, r:"ok"|"nao"|"", por, motivo, foto:"data:image/jpeg;base64,..." , quando } */
function equipeBaixa(p) {
  var a = eqAcesso(p);
  if (!a) return erroObj('LINK', 'Link inválido ou vencido.');
  var ctx = eqContexto(), x = equipeRota(ctx, a);
  if (!x) return erroObj('LINK', 'Esta rota não está mais publicada.');
  var cedo = eqCedo(ctx, x.d.data); if (cedo) return erroObj('CEDO', 'Esta rota abre às ' + cedo + '.');
  var alvo = eqAcharParada(x.d, String(p.id));
  if (!alvo || alvo.rota.rota !== x.r.rota) return erroObj('MUDOU', 'Esta parada saiu da sua rota.');
  var q = alvo.parada, r = String(p.r || ''), atrasada = false;
  if (x.r.termino || x.r.fechada) {                     // encerrada: so entra baixa salva sem sinal antes do encerramento
    atrasada = !!r && !q.res && eqAntesDoFim(ctx, x, p.quando);
    if (!atrasada) return erroObj('ENCERRADA', 'Rota encerrada');
  }
  if (['ok', 'nao', ''].indexOf(r) < 0) return erroObj('DADOS', 'Resultado inválido.');
  if (q.res && q.res.adiada) return erroObj('MUDOU', 'Esta parada já foi passada para outro dia. Fale com o plantonista.');
  var jaTem = (ctx.hist[x.d.data + '|' + q.id] || {}).Foto || '';
  if (r === 'ok' && q.op === 'MONTAGEM' && !p.foto && !jaTem) return erroObj('FOTO', 'A foto é obrigatória.');
  var motivo = r === 'nao' ? eqLivre(p.motivo) : '';
  if (r === 'nao' && !motivo) return erroObj('MOTIVO', 'Informe o motivo.');
  var foto = p.foto && r ? eqGuardarFotos(p, x.d.data, x.r.rota, q) : null;
  // Baixa guardada sem sinal: usa a hora em que a pessoa salvou, se for de hoje e nao futura (ou de antes do encerramento).
  var quando = atrasada ? p.quando : eqQuandoApp(ctx, p.quando);
  eqSalvarBaixa(ctx, x.d, alvo, { r: r, por: eqLivre(p.por, 40) || 'equipe', motivo: motivo, foto: foto, fotoDe: p.fotoDe === 'galeria' ? 'galeria' : '', quando: quando, semIda: r === 'nao' && p.foi === false ? '1' : '', lacrados: eqLivre(p.lacrados, 400) });
  SpreadsheetApp.flush();
  eqRecalcular(x.d.dia, x.r.rota);
  return { ok: true, equipe: p };                       // eqConcluir le de novo, ja com o transito recalculado
}

// ---------------------------------------------------------------------------
// Fotos: pasta privada no Drive, por mes e dia
// ---------------------------------------------------------------------------
function eqPastaFotos() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('PASTA_FOTOS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var pasta = DriveApp.createFolder(EQ_PASTA);
  props.setProperty('PASTA_FOTOS', pasta.getId());
  return pasta;
}
function eqSub(pai, nome) { var it = pai.getFoldersByName(nome); return it.hasNext() ? it.next() : pai.createFolder(nome); }

function eqGuardarFotos(p, data, rota, q) {             // p.foto e, se houver, p.foto2
  return [p.foto, p.foto2].filter(Boolean).map(function (f) { return eqGuardarFoto(f, data, rota, q); }).join(',');
}
function eqGuardarFoto(txt, data, rota, p) {
  var m = /^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/.exec(String(txt));
  if (!m || m[1].length > 4000000) throw new Error('Foto inválida ou grande demais.');
  var pasta = eqSub(eqSub(eqPastaFotos(), data.slice(6, 10) + '-' + data.slice(3, 5)), data.slice(0, 2));
  var nome = [p.pedido || 'sem pedido', p.op, 'rota ' + rota, eqTexto(p.cliente, 40).replace(/[\\\/:*?"<>|]/g, ' ')].join(' - ') + ' - ' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
  return pasta.createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', nome)).getId();
}

// GET ?acao=foto&id=...  -> so devolve foto registrada no HISTORICO
function eqLerFoto(id) {
  id = String(id || '');
  if (!id || !lerAba('HISTORICO').some(function (h) { return String(h.Foto || '').split(',').indexOf(id) >= 0; })) return erroObj('FOTO', 'Foto não encontrada.');
  try { return { ok: true, foto: 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()) }; }
  catch (e) { return erroObj('FOTO', 'A foto não está mais no Drive.'); }
}

// GET ?acao=historico
function eqHistorico() {
  var corte = eqOrd(eqMais(eqHoje(), -EQ_DIAS_FOTOS));
  return { ok: true, dias: EQ_DIAS_FOTOS, linhas: lerAba('HISTORICO').filter(function (h) { return h.Resultado && eqOrd(h.Data) >= corte; })
    .sort(function (a, b) { return (eqOrd(b.Data) + b.Quando.slice(11)).localeCompare(eqOrd(a.Data) + a.Quando.slice(11)); })
    .map(function (h) { delete h.Chave; return h; }),
    enderecos: lerAba('ENDERECOS').filter(function (t) { return t.Id && !t.Desfeito && eqOrd(t.Data) >= corte; }).reverse().map(eqEndPub),
    trocas: lerAba('TROCAS').filter(function (t) { return t.Id && !t.Desfeita && eqOrd(t.Data) >= corte; })
      .sort(function (a, b) { return (eqOrd(b.Data) + b.Quando.slice(11)).localeCompare(eqOrd(a.Data) + a.Quando.slice(11)); }).map(eqTrocaPub),
    log: lerAba('LOG_PAINEL').filter(function (l) { return l.Texto && eqOrd(l.Data) >= corte; }).reverse()
      .map(function (l) { return { Quando: l.Quando, Data: l.Data, Quem: l.Quem, Texto: l.Texto }; }) };
}

// Roda todo dia. Manda para a lixeira do Drive so as fotos registradas aqui e com mais de 60 dias.
function limparFotosAntigas() {
  return comTrava(function () {
    var corte = eqOrd(eqMais(eqHoje(), -EQ_DIAS_FOTOS)), n = 0;
    lerAba('HISTORICO').forEach(function (h) {
      if (!h.Foto || eqOrd(h.Data) >= corte) return;
      h.Foto.split(',').forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} });
      h.Foto = ''; eqGravar('HISTORICO', 'Chave', h.Chave, h); n++;
    });
    return { ok: true, fotos: n };
  });
}

function instalarEquipe() {
  Object.keys(EQ_ABAS).forEach(eqAba);
  loginInstalar();                      // Login.gs
  eqPastaFotos();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'limparFotosAntigas') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('limparFotosAntigas').timeBased().everyDays(1).atHour(4).create();
  try { Logger.log('Pedidos do site: ' + encLerSite().length); } catch (e) { Logger.log('Planilha do site sem acesso: ' + e); }
  UrlFetchApp.getRequest(EQ_SIMULAR);   // pede a permissao de acesso externo ja na instalacao
  Logger.log('Pronto. Pasta de fotos: ' + EQ_PASTA);
}

// ---------------------------------------------------------------------------
// Reserva: uma pessoa por vez altera cada rota (5 minutos)
// ---------------------------------------------------------------------------
function eqReservas() {
  var v = {}; try { v = JSON.parse(CacheService.getScriptCache().get('reservas') || '{}'); } catch (e) {}
  Object.keys(v).forEach(function (k) { if (v[k].ate < Date.now()) delete v[k]; });
  return v;
}
function eqSalvarReservas(v) { CacheService.getScriptCache().put('reservas', JSON.stringify(v), 600); }
function eqOcupada(data, rotas, quem) {
  var v = eqReservas(), r = null;
  rotas.forEach(function (n) { var x = v[data + '|' + n]; if (x && x.quem !== quem) r = erroObj('RESERVADA', x.quem + ' está alterando a Rota ' + n + '. Tente em alguns minutos.'); });
  return r;
}
function eqSoltar(data, quem) {
  var v = eqReservas(); Object.keys(v).forEach(function (k) { if (v[k].quem === quem && k.indexOf(data + '|') === 0) delete v[k]; }); eqSalvarReservas(v);
}
function acReservar(p) {
  var data = eqContexto().datas[p.dia], rotas = [String(p.rota)], oc = eqOcupada(data, rotas, p.quemNome);
  if (oc) return oc;
  var v = eqReservas(); v[data + '|' + p.rota] = { quem: p.quemNome, ate: Date.now() + 300000 }; eqSalvarReservas(v);
  return { ok: true, reservas: v };
}
function acLiberar(p) { eqSoltar(eqContexto().datas[p.dia], p.quemNome); return { ok: true, reservas: eqReservas() }; }

// ---------------------------------------------------------------------------
// Alteracoes de rota
// ---------------------------------------------------------------------------
function eqAjusteAtual(ctx, d) {                        // fotografia da ordem atual do dia
  var ant = d.alterado ? ctx.ajustes[d.data] : null;
  var aj = { assin: d.assin, ordem: {}, quebrou: ant ? ant.quebrou || [] : [], extras: ant ? ant.extras || {} : {} };
  d.rotas.forEach(function (r) { aj.ordem[r.rota] = r.paradas.map(function (p) { return p.id; }); });
  return aj;
}
function eqGravarAjuste(d, aj, quem) { eqGravar('AJUSTES', 'Data', d.data, { Data: d.data, Ajuste: JSON.stringify(aj), Quem: quem, Quando: eqAgora() }); }

// Troca so a ordem das pendentes; as ja informadas ficam onde estao.
function eqMesclar(paradas, novas) {
  var n = novas.slice(), out = [];
  paradas.forEach(function (p) { if (p.res) out.push(p.id); else if (n.length) out.push(n.shift()); });
  return out.concat(n);
}
function eqMesmos(a, b) { return a.slice().sort().join('\n') === b.slice().sort().join('\n'); }
var EQ_VELHO = 'A rota mudou enquanto você editava. Confira de novo.';

/* { acao:"ac_ordem", dia, rota, ordem:[ids pendentes], voltar:[ids "nao" que serao refeitos hoje] } */
function acOrdem(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), oc = eqOcupada(d.data, [String(p.rota)], p.quemNome);
  if (oc) return oc;
  var r = eqAcharRota(d, p.rota); if (!r) return erroObj('DADOS', 'Rota não encontrada.');
  var voltar = p.voltar || [];
  r.paradas.forEach(function (q) {
    if (voltar.indexOf(q.id) >= 0 && q.res && q.res.r === 'nao' && !q.res.adiada) { eqSalvarBaixa(ctx, d, { rota: r, parada: q }, { r: '', guarda: true }); q.res = null; }
  });
  var pend = eqPendentes(r).map(function (q) { return q.id; });
  if (!eqMesmos(pend, p.ordem || [])) return erroObj('MUDOU', EQ_VELHO);
  var aj = eqAjusteAtual(ctx, d); aj.ordem[r.rota] = eqMesclar(r.paradas, p.ordem);
  eqGravarAjuste(d, aj, p.quemNome);
  if (r.termino || r.fechada) eqReabrirRota(d, r, p.quemNome);
  eqLog(d.data, p.quemNome, 'mudou a ordem da Rota ' + r.rota);
  eqSoltar(d.data, p.quemNome);
  eqRecalcular(p.dia, r.rota);
  return eqResposta();
}

/* { acao:"ac_quebra", dia, rota, listas:{ "2":[ids pendentes na nova ordem], ... }, adiar:[ids] } */
// Paradas que entram na rota que socorre: (sede para descarregar) + buscar a carga no carro quebrado.
function eqSocorro(r, n, lista, novas, sede) {
  var ult = eqUltima(r), carga = -1, extras = [], out = lista.slice(), nada = { pedido: '', empresa: '', vendedor: '', regiao: '', previo: '', partir: '', evento: '' };
  function cria(id, op, cliente, local, end) { var x = { id: id, op: op, cliente: cliente, local: local, endereco: end }; Object.keys(nada).forEach(function (k) { x[k] = nada[k]; }); extras.push(x); }
  lista.forEach(function (id, i) { if (carga < 0 && novas.indexOf(id) >= 0 && !/\|RECOLHA/.test(id)) carga = i; });
  var onde = carga; if (onde < 0) lista.some(function (id, i) { if (novas.indexOf(id) >= 0) { onde = i; return true; } });
  if (onde < 0) return { lista: out, extras: extras };
  if (sede) cria('@sede' + r.rota + '.' + n + '|DESCARREGAR', 'DESCARREGAR', 'SEDE', 'SEDE', EQ_SEDE);
  if (carga >= 0) cria('@carga' + r.rota + '.' + n + '|BUSCAR CARGA', 'BUSCAR CARGA', 'Carga do carro da Rota ' + r.rota, ult ? ult.local : 'SEDE', ult ? ult.endereco : EQ_SEDE);
  Array.prototype.splice.apply(out, [onde, 0].concat(extras.map(function (x) { return x.id; })));
  return { lista: out, extras: extras };
}
function acQuebra(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), alvo = Object.keys(p.listas || {}), oc = eqOcupada(d.data, alvo.concat(String(p.rota)), p.quemNome);
  if (oc) return oc;
  var r = eqAcharRota(d, p.rota); if (!r) return erroObj('DADOS', 'Rota não encontrada.');
  var pend = eqPendentes(r).filter(function (q) { return !q.sede; }), ids = pend.map(function (q) { return q.id; }), adiar = p.adiar || [], recebidas = [], aj = eqAjusteAtual(ctx, d), mudaram = [];
  var ruim = false;
  alvo.forEach(function (n) {
    var o = eqAcharRota(d, n); if (!o || o === r) { ruim = true; return; }
    var meus = eqPendentes(o).map(function (q) { return q.id; }), novas = p.listas[n].filter(function (id) { return ids.indexOf(id) >= 0; });
    if (!eqMesmos(meus.concat(novas), p.listas[n])) { ruim = true; return; }
    if (!novas.length) return;
    recebidas = recebidas.concat(novas); mudaram.push(o);
    var s = eqSocorro(r, n, p.listas[n], novas, (p.sede || []).indexOf(n) >= 0), lista = s.lista;
    s.extras.forEach(function (x) { aj.extras[x.id] = x; });
    aj.ordem[n] = eqMesclar(o.paradas, lista);
  });
  if (ruim || !eqMesmos(ids, recebidas.concat(adiar))) return erroObj('MUDOU', EQ_VELHO);
  aj.ordem[r.rota] = r.paradas.filter(function (q) { return q.res || q.sede || adiar.indexOf(q.id) >= 0; }).map(function (q) { return q.id; });
  if (aj.quebrou.indexOf(r.rota) < 0) aj.quebrou.push(r.rota);
  pend.forEach(function (q) { if (adiar.indexOf(q.id) >= 0) eqSalvarBaixa(ctx, d, { rota: r, parada: q }, { r: 'nao', por: p.quemNome, motivo: 'Carro quebrado' }); });
  eqGravarAjuste(d, aj, p.quemNome);
  mudaram.forEach(function (o) { if (o.termino || o.fechada) eqReabrirRota(d, o, p.quemNome); });
  eqLog(d.data, p.quemNome, 'redistribuiu as paradas da Rota ' + r.rota + ' (carro quebrado)');
  eqSoltar(d.data, p.quemNome);
  mudaram.forEach(function (o) { eqRecalcular(p.dia, o.rota); });
  return eqResposta({ mudaram: mudaram.map(function (o) { return o.rota; }) });
}

// Sem termino informado, o link fecha a meia-noite do dia da rota. Reaberta depois disso, vale ate a meia-noite do dia em que reabriu.
function eqUltimoDia(ctx, data, rota) {
  var h = ctx.horas[data + '|' + rota], q = h && !h.Termino ? String(h.Quando || '').slice(0, 10) : '';
  return q && eqOrd(q) > eqOrd(data) ? q : data;
}
function eqReabrirRota(d, r, quem) {
  eqGravar('HORAS_ROTA', 'Chave', d.data + '|' + r.rota, { Chave: d.data + '|' + r.rota, Data: d.data, Rota: r.rota, Inicio: r.inicio, Termino: '', Quem: quem, Quando: eqAgora() });
}

/* { acao:"ac_adiar", dia, id, para:"HOJE"|"DOM"|..., rota:"1"|"" , pos } */
function acAdiar(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id), naFila = null;
  if (!a) naFila = ctx.adiadas.filter(function (x) { return x.Id === p.id && x.ParaData === d.data; })[0];
  if (!a && !naFila) return erroObj('MUDOU', EQ_VELHO);
  var hoje = p.para === 'HOJE', pos = Math.max(0, Number(p.pos) || 0), nome = a ? a.parada.cliente : JSON.parse(naFila.Parada).cliente;

  if (hoje || (naFila && p.para === p.dia)) {
    var alvo = eqAcharRota(d, p.rota); if (!alvo) return erroObj('DADOS', 'Rota não encontrada.');
    var oc = eqOcupada(d.data, [String(p.rota)], p.quemNome); if (oc) return oc;
    if (naFila) { eqApagar('ADIADAS', function (x) { return x.Id === p.id && x.ParaData === d.data; }); naFila.ParaRota = String(p.rota); eqGravar('ADIADAS', null, null, naFila); }
    if (a && a.parada.res) { eqSalvarBaixa(ctx, d, a, { r: '', guarda: true }); a.parada.res = null; }
    var aj = eqAjusteAtual(ctx, d), pend = eqPendentes(alvo).map(function (q) { return q.id; }).filter(function (id) { return id !== p.id; });
    if (a) aj.ordem[a.rota.rota] = aj.ordem[a.rota.rota].filter(function (id) { return id !== p.id; });
    pend.splice(Math.min(pos, pend.length), 0, p.id);
    aj.ordem[alvo.rota] = eqMesclar(alvo.paradas.filter(function (q) { return q.id !== p.id; }), pend);
    eqGravarAjuste(d, aj, p.quemNome);
    if (alvo.termino || alvo.fechada) eqReabrirRota(d, alvo, p.quemNome);
    eqLog(d.data, p.quemNome, 'colocou ' + nome + ' na Rota ' + p.rota + ', mais tarde no mesmo dia');
    eqSoltar(d.data, p.quemNome); eqRecalcular(p.dia, p.rota);
    return eqResposta();
  }

  // Outro dia: a proxima ocorrencia do dia escolhido, depois da data de origem.
  var data = d.data, i = 0; do { data = eqMais(data, 1); i++; } while (eqDiaDe(data) !== p.para && i < 8);
  if (i > 7) return erroObj('DADOS', 'Dia inválido.');
  var dest = ctx.datas[p.para] === data ? eqMontarDia(ctx, p.para) : null, ra = dest && p.rota ? eqAcharRota(dest, p.rota) : null, posFinal = pos;
  if (ra) {
    var pd = eqPendentes(ra), ref = pd[Math.min(pos, pd.length) - 1];
    posFinal = pos === 0 ? (pd[0] ? pd[0].num - 1 : ra.paradas.length) : ref ? ref.num : ra.paradas.length;
  }
  var motivo = a && a.parada.res ? a.parada.res.motivo : naFila ? naFila.Motivo : 'decisão de ' + p.quemNome;
  var snap = a ? a.parada : JSON.parse(naFila.Parada), copia = {};
  Object.keys(snap).forEach(function (k) { if (['res', 'num', 'prev', 'veioDe'].indexOf(k) < 0) copia[k] = snap[k]; });
  eqApagar('ADIADAS', function (x) { return x.Id === p.id && (x.DeData === d.data || x.ParaData === d.data); });
  eqGravar('ADIADAS', null, null, { Id: p.id, DeData: naFila ? naFila.DeData : d.data, DeRota: a ? a.rota.rota : naFila.DeRota, ParaData: data, ParaDia: p.para,
    ParaRota: ra ? ra.rota : '', Pos: posFinal, Parada: JSON.stringify(copia), Motivo: motivo, Quem: p.quemNome, Quando: eqAgora() });
  if (a) eqSalvarBaixa(ctx, d, a, { r: 'nao', por: a.parada.res ? a.parada.res.por : p.quemNome, quando: a.parada.res ? a.parada.res.quando : '', motivo: motivo, adiada: data });
  if (dest && dest.alterado && ra) { var aj2 = eqAjusteAtual(ctx, dest); aj2.ordem[ra.rota].splice(posFinal, 0, p.id); eqGravarAjuste(dest, aj2, p.quemNome); }
  eqLog(d.data, p.quemNome, 'passou ' + nome + ' para ' + data.slice(0, 5) + (ra ? ', Rota ' + ra.rota : ', sem rota definida'));
  if (a) eqRecalcular(p.dia, a.rota.rota);
  return eqResposta();
}

/* { acao:"ac_fechar", dia, id, r:"ok"|"nao", motivo } */
function acFechar(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id);
  if (!a) return erroObj('MUDOU', EQ_VELHO);
  if (p.r !== 'ok' && p.r !== 'nao') return erroObj('DADOS', 'Resultado inválido.');
  var foto = p.foto || (ctx.hist[d.data + '|' + p.id] || {}).Foto, motivo = eqLivre(p.motivo), quando = p.hora ? eqQuandoHora(d.data, ctx.agora, p.hora, ctx.agora) : '';
  if (p.hora && !quando) return erroObj('HORA', 'A hora não pode ser depois de agora.');
  if (!motivo && (p.r === 'nao' || (!foto && a.parada.op === 'MONTAGEM'))) return erroObj('MOTIVO', 'Informe o motivo.');
  eqSalvarBaixa(ctx, d, a, { r: p.r, por: p.quemNome, motivo: motivo, foto: p.foto ? eqGuardarFotos(p, d.data, a.rota.rota, a.parada) : null, fotoDe: 'painel', quando: quando,
    registrado: quando ? ctx.agora : '', horaPor: quando ? p.quemNome : '', semIda: p.r === 'nao' && p.foi === false ? '1' : '', lacrados: eqLivre(p.lacrados, 400) });
  eqLog(d.data, p.quemNome, (p.r === 'ok' ? 'informou concluída: ' : 'informou não realizada: ') + a.parada.cliente + ', Rota ' + a.rota.rota);
  eqRecalcular(p.dia, a.rota.rota);
  return eqResposta();
}

// Hora informada depois: escolhe o dia certo e nunca aceita hora futura.
// Baixa dada depois da meia-noite com hora da noite anterior volta para o dia da rota.
function eqQuandoHora(data, ref, hora, agora) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora || '')) return '';
  var dia = ref.slice(0, 10), ord = function (s) { return eqOrd(s.slice(0, 10)) + s.slice(11); }, dias = [dia];
  if (dia === eqMais(data, 1)) dias = hora > ref.slice(11) ? [data, dia] : [dia, data];
  for (var i = 0; i < dias.length; i++) if (ord(dias[i] + ' ' + hora) <= ord(agora)) return dias[i] + ' ' + hora;
  return '';
}
// Regrava uma baixa mudando so o que for passado em "novo".
function eqCorrigirBaixa(ctx, d, a, novo) {
  var x = a.parada.res, b = { r: x.r, por: x.por, motivo: x.motivo, quando: x.quando, lacrados: x.lacrados, adiada: x.adiada, semIda: x.semIda || '', registrado: x.registrado || '', horaPor: x.horaPor || '' };
  Object.keys(novo).forEach(function (k) { b[k] = novo[k]; });
  eqSalvarBaixa(ctx, d, a, b);
}

/* { acao:"ac_quando", dia, id, hora:"HH:mm" }  -> corrige a hora de uma baixa ja dada */
function acQuando(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id);
  if (!a || !a.parada.res || !a.parada.res.quando) return erroObj('MUDOU', EQ_VELHO);
  var x = a.parada.res, q = eqQuandoHora(d.data, x.quando, p.hora, ctx.agora);
  if (!q) return erroObj('HORA', 'A hora não pode ser depois de agora.');
  if (q !== x.quando) {
    eqCorrigirBaixa(ctx, d, a, { quando: q, registrado: x.registrado || x.quando, horaPor: p.quemNome });
    eqLog(d.data, p.quemNome, 'mudou a hora de ' + a.parada.cliente + ', Rota ' + a.rota.rota + ', de ' + x.quando.slice(11) + ' para ' + p.hora);
    eqRecalcular(p.dia, a.rota.rota);
  }
  return eqResposta();
}

/* { acao:"ac_foto", dia, id, foto }  -> inclui foto em uma parada ja fechada, ate o limite de 2 */
function acFoto(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id);
  if (!a || !a.parada.res) return erroObj('MUDOU', EQ_VELHO);
  var tem = a.parada.res.foto ? a.parada.res.foto.split(',') : [], de = a.parada.res.fotoDe || '';
  if (tem.length >= 2) return erroObj('MUDOU', 'Esta parada já tem 2 fotos.');
  eqCorrigirBaixa(ctx, d, a, { foto: tem.concat(eqGuardarFoto(p.foto, d.data, a.rota.rota, a.parada)).join(','), fotoDe: /painel/.test(de) ? de : [de, 'painel'].filter(Boolean).join(',') });
  eqLog(d.data, p.quemNome, 'incluiu a foto de ' + a.parada.cliente + ', Rota ' + a.rota.rota);
  return eqResposta();
}

/* { acao:"ac_equipe", dia, rota, motorista, ajudante }  -> troca quem faz a rota neste dia */
function acEquipe(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), r = eqAcharRota(d, p.rota); if (!r) return erroObj('MUDOU', EQ_VELHO);
  var m = eqLivre(p.motorista, 40).toUpperCase(), j = eqLivre(p.ajudante, 40).toUpperCase(), nomes = function (x, y) { return [x, y].filter(function (n) { return n && n !== '0'; }).join(' / ') || 'sem equipe'; };
  if (!m) return erroObj('DADOS', 'Informe o freteiro.');
  if (m === r.motorista && j === r.ajudante) return eqResposta();
  var chave = d.data + '|' + r.rota;
  if (m === r.deMot && j === r.deAju) eqApagar('EQUIPE_ROTA', function (x) { return x.Chave === chave; });
  else eqGravar('EQUIPE_ROTA', 'Chave', chave, { Chave: chave, Data: d.data, Rota: r.rota, Motorista: m, Ajudante: j, DeMotorista: r.deMot, DeAjudante: r.deAju, Quem: p.quemNome, Quando: ctx.agora });
  eqLog(d.data, p.quemNome, 'trocou a equipe da Rota ' + r.rota + ': ' + nomes(m, j) + ' no lugar de ' + nomes(r.motorista, r.ajudante));
  return eqResposta();
}

function acReabrir(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id);
  if (!a) return erroObj('MUDOU', EQ_VELHO);
  eqSalvarBaixa(ctx, d, a, { r: '', guarda: true });
  eqLog(d.data, p.quemNome, 'reabriu ' + a.parada.cliente + ', Rota ' + a.rota.rota);
  eqRecalcular(p.dia, a.rota.rota);
  return eqResposta();
}

function acHora(p) {
  var ctx = eqContexto(), data = ctx.datas[p.dia], ok = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (p.reabrir) {
    var d = eqMontarDia(ctx, p.dia), r = eqAcharRota(d, p.rota); if (!r) return erroObj('DADOS', 'Rota não encontrada.');
    eqReabrirRota(d, r, p.quemNome); eqLog(data, p.quemNome, 'reabriu a Rota ' + p.rota); eqRecalcular(p.dia, p.rota);
    return eqResposta();
  }
  if (!ok.test(p.inicio || '') || (p.termino && !ok.test(p.termino))) return erroObj('DADOS', 'Horário inválido.');
  var chave = data + '|' + p.rota;
  eqGravar('HORAS_ROTA', 'Chave', chave, { Chave: chave, Data: data, Rota: p.rota, Inicio: p.inicio, Termino: p.termino || '', Quem: p.quemNome, Quando: eqAgora() });
  eqLog(data, p.quemNome, 'informou o horário da Rota ' + p.rota + ': início ' + p.inicio + (p.termino ? ', término ' + p.termino : ''));
  if (!p.termino) eqRecalcular(p.dia, p.rota);
  return eqResposta();
}

function acCiente(p) {
  if (!ehPlantonista(p.quemNome)) return erroObj('PERFIL', 'Só plantonista ou supervisor marca ciente.');
  var l = lerAba('LOG_PAINEL').filter(function (x) { return x.Id === p.id; })[0];
  if (l) { l.Ciente = p.quemNome; eqGravar('LOG_PAINEL', 'Id', l.Id, l); }
  return eqResposta();
}

// Codigo do link: aleatorio, um por rota e data. Republicar nao troca o codigo.
function acAcesso(p) {
  var ctx = eqContexto(), data = ctx.datas[p.dia], rota = String(p.rota);
  if (!eqAcharRota(eqMontarDia(ctx, p.dia), rota)) return erroObj('DADOS', 'Rota não encontrada.');
  var a = lerAba('ACESSOS').filter(function (x) { return x.Data === data && x.Rota === rota; })[0];
  if (!a) { a = { Codigo: Utilities.getUuid().replace(/-/g, ''), Data: data, Dia: p.dia, Rota: rota, CriadoEm: eqAgora() }; eqGravar('ACESSOS', null, null, a); }
  return { ok: true, codigo: a.Codigo, data: data, abre: eqCedo({ agora: eqAgora() }, data) };
}

// ---------------------------------------------------------------------------
// Previsao das proximas paradas
// ---------------------------------------------------------------------------
function eqUltima(r) {                                  // ultima parada visitada, com hora
  var m = null, ord = function (p) { return eqOrd(p.res.quando) + p.res.quando.slice(11); };
  r.paradas.forEach(function (p) { if (p.res && p.res.quando && !p.res.semIda && !(p.res.adiada && p.res.r === 'nao' && /^decisão/.test(p.res.motivo)) && p.res.motivo !== 'Carro quebrado' && (!m || ord(p) >= ord(m))) m = p; });
  return m;
}
function eqTempoParada(p) { return EQ_PARADA_MIN[p.op] || 15; }

// comGoogle=false nunca consulta o Google (usado em toda leitura de tela).
function eqPrever(ctx, data, r, pend, comGoogle) {
  var agora = eqMin(ctx.agora.slice(11)), eHoje = EQ_TESTE || data === ctx.agora.slice(0, 10);
  var ult = eqUltima(r), t = null, de = EQ_SEDE, prev = {}, fonte = 'planilha';
  if (ult) { t = eqMin(ult.res.quando.slice(11)); de = ult.endereco || EQ_SEDE; } else if (r.inicio) t = eqMin(r.inicio);
  if (!eHoje || t == null) {
    // Rota ainda nao comecou: o horario previo da planilha so vale se ela estiver
    // como foi publicada. Mudou ordem ou parada, calcula de novo.
    var ids = pend.map(function (p) { return p.id; }), fez = {}, ini = eqMin(r.pubIni);
    r.paradas.forEach(function (p) { if (p.res) fez[p.id] = 1; });
    var seq = pend.every(function (p) { return p.previo; }) && ids.join() === r.pub.filter(function (id) { return !fez[id]; }).join();
    if (seq) { pend.forEach(function (p) { prev[p.id] = p.previo; }); return { ids: pend.map(function (p) { return p.id; }), prev: prev, fim: '', fonte: 'planilha' }; }
    if (ini == null) pend.some(function (p) { ini = eqMin(p.previo); return ini != null; });
    t = r.inicio ? eqMin(r.inicio) : (ini == null ? 480 : ini) - 30;
  }
  var fim = null, trechos = comGoogle && eHoje ? eqTrechos([de].concat(pend.map(function (p) { return p.endereco || EQ_SEDE; }), [EQ_SEDE])) : null;
  if (trechos) fonte = trechos.fonte;
  var ant = ult;
  pend.forEach(function (p, i) {
    var leg = trechos ? trechos.min[i] : eqTrechoEstimado(ant, p);
    t += leg; if (i === 0 && ult && eHoje && !EQ_TESTE) t = Math.max(t, agora);
    prev[p.id] = eqHm(t); t += eqTempoParada(p); ant = p;
  });
  fim = t + (trechos ? trechos.min[pend.length] : 30);
  return { ids: pend.map(function (p) { return p.id; }), prev: prev, fim: eqHm(fim), fonte: fonte };
}

// Sem Google: diferenca entre os horarios previos, quando os dois existem.
function eqTrechoEstimado(a, b) {
  var x = a ? eqMin(a.previo) : null, y = eqMin(b.previo);
  if (x != null && y != null && y > x) return Math.min(90, Math.max(10, y - x - eqTempoParada(a)));
  return 30;
}

function eqAplicarPrevisao(ctx, data, r) {
  var pend = eqPendentes(r), g = ctx.prev[data + '|' + r.rota], ids = pend.map(function (p) { return p.id; });
  var v = g && g.ids.join() === ids.join() ? g : eqPrever(ctx, data, r, pend, false);
  var atraso = 0, agora = eqMin(ctx.agora.slice(11));
  if (pend[0] && data === ctx.agora.slice(0, 10) && (eqUltima(r) || r.inicio)) atraso = Math.max(0, agora - eqMin(v.prev[pend[0].id]));
  pend.forEach(function (p) { p.prev = v.prev[p.id] ? eqHm(eqMin(v.prev[p.id]) + atraso) : ''; });
  r.fim = pend.length && v.fim ? eqHm(eqMin(v.fim) + atraso) : ''; r.fonte = v.fonte;
}

function eqRecalcular(dia, rota) {                      // so anota; o calculo roda em eqConcluir
  rota = String(rota);
  if (!EQ_FILA.some(function (x) { return x.dia === dia && x.rota === rota; })) EQ_FILA.push({ dia: dia, rota: rota });
}
function eqCalcularPrevisao(dia, rota) {                // falha aqui nunca derruba a baixa
  try {
    SpreadsheetApp.flush();
    var ctx = eqContexto(), d = eqMontarDia(ctx, dia), r = eqAcharRota(d, rota); if (!r) return;
    var chave = d.data + '|' + r.rota;
    var v = eqPrever(ctx, d.data, r, eqPendentes(r), true);
    comTrava(function () { eqGravar('PREVISOES', 'Chave', chave, { Chave: chave, Previsao: JSON.stringify(v), Quando: eqAgora() }); return { ok: true }; });
  } catch (e) { Logger.log('Previsao: ' + e); }
}

/* { acao:"ac_simular", dia, listas:{ "1":[ids...], ... } }  -> horarios se a ordem fosse esta */
function acSimular(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), todas = {}, out = {};
  d.rotas.forEach(function (r) { r.paradas.forEach(function (q) { todas[q.id] = q; }); });
  d.fila.forEach(function (f) { var a = ctx.adiadas.filter(function (x) { return x.Id === f.id && x.ParaData === d.data; })[0]; if (a) { todas[f.id] = JSON.parse(a.Parada); todas[f.id].id = f.id; } });
  if (p.nova) { var nova = encLimpa(p.nova); todas[nova.id] = nova; }      // encaixe em analise
  Object.keys(p.listas || {}).slice(0, 12).forEach(function (n) {
    var r = eqAcharRota(d, n); if (!r) return;
    var lista = p.listas[n], q = p.quebra && eqAcharRota(d, p.quebra), s = null;
    if (q && q !== r) {
      var dela = eqPendentes(q).map(function (x) { return x.id; });
      s = eqSocorro(q, n, lista, lista.filter(function (id) { return dela.indexOf(id) >= 0; }), (p.sede || []).indexOf(n) >= 0);
      lista = s.lista; s.extras.forEach(function (x) { todas[x.id] = x; });
    }
    out[n] = eqPrever(ctx, d.data, r, lista.map(function (id) { return todas[id]; }).filter(Boolean), true);
    if (s) out[n].extras = s.extras.map(function (x) { return { id: x.id, op: x.op, cliente: x.cliente }; });
  });
  return { ok: true, previsoes: out };
}

// Tempo de cada trecho, em minutos, na ordem dada. Para gastar pouco:
//  - o primeiro trecho (ate a proxima parada) vale por 20 minutos;
//  - os demais valem por ate 6 horas e sao renovados quando chega a vez deles;
//  - so os trechos que faltam sao consultados.
// Devolve null quando nao da para calcular: a previsao cai para a planilha.
function eqTrechos(ends) {
  var cache = CacheService.getScriptCache(), chaves = [], min = [], agora = Date.now(), n = ends.length - 1, faltam = 0;
  for (var i = 0; i < n; i++) {
    chaves.push('s' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, ends[i] + '>' + ends[i + 1], Utilities.Charset.UTF_8)));
    if (ends[i] === ends[i + 1]) { min.push(3); continue; }
    var c = String(cache.get(chaves[i]) || '').split('|'), velho = c.length !== 2 || (i === 0 && agora - Number(c[1]) > 1200000);
    min.push(velho ? null : Number(c[0])); if (velho) faltam++;
  }
  if (!faltam) return { min: min, fonte: 'google' };

  var props = PropertiesService.getScriptProperties(), mes = Utilities.formatDate(new Date(), TZ, 'yyyy-MM'), uso = JSON.parse(props.getProperty('USO_TRANSITO') || '{}');
  if (uso.mes !== mes) uso = { mes: mes, total: 0 };
  if (uso.total + faltam > Number(props.getProperty('LIMITE_TRANSITO') || 1500)) return null;
  uso.total += faltam; props.setProperty('USO_TRANSITO', JSON.stringify(uso));

  for (var k = 0; k < n; k++) {
    if (min[k] != null) continue;
    var ate = k; while (ate < n && min[ate] == null) ate++;           // trechos seguidos vao no mesmo pedido
    var tempos = eqSimular(ends.slice(k, ate + 1)); if (!tempos) return null;
    tempos.forEach(function (t, j) { min[k + j] = t; cache.put(chaves[k + j], t + '|' + agora, 21600); });
  }
  return { min: min, fonte: 'google' };
}

// Mesmo pedido que a macro de simulacao faz. Devolve os minutos de cada trecho.
function eqSimular(ends) {
  try {
    var http = UrlFetchApp.fetch(EQ_SIMULAR, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ origem: ends[0], hora_saida: Utilities.formatDate(new Date(), TZ, 'HH:mm') + ':00',
        destinos: ends.slice(1).map(function (e) { return { endereco: e, tempo_parada: 0 }; }) }) });
    if (http.getResponseCode() !== 200) { Logger.log('Simular ' + http.getResponseCode() + ' ' + http.getContentText().slice(0, 300)); return null; }
    var rota = JSON.parse(http.getContentText()).rota_simulada || [];
    if (rota.length !== ends.length - 1) return null;
    var out = rota.map(function (x) { var h = String(x.tempo_deslocamento).split(':').map(Number); return Math.round(h[0] * 60 + h[1] + (h[2] || 0) / 60); });
    return out.every(function (t) { return t >= 0 && t < 600; }) ? out : null;      // endereco sem rota volta com tempo absurdo
  } catch (e) { Logger.log('Simular: ' + e); return null; }
}

// ---------------------------------------------------------------------------
// Troca de equipamento na montagem ou entrega, e avaria vista na recolha (aba TROCAS, com Entra vazio)
// ---------------------------------------------------------------------------
var EQ_TROCA = { CHOPEIRA: 'chopeira', EXTRATORA: 'extratora', CILINDRO: 'cilindro', BARRIL: 'barril' };

function eqNum(s) { var n = String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return n === '0' ? '' : n; }     // "FB 011" = "fb011"
function eqPedDe(id) { return String(id).split('|')[0]; }                 // numero do pedido, ou @enc... no encaixe sem numero
function eqAntesDoFim(ctx, x, quando) {                                  // feito sem sinal, antes de a rota ser encerrada
  var h = ctx.horas[x.d.data + '|' + x.r.rota], ord = function (s) { return eqOrd(s.slice(0, 10)) + s.slice(11); };
  return /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(quando || '') && ord(quando) <= (x.r.termino ? ord(h.Quando) : eqOrd(eqUltimoDia(ctx, x.d.data, x.r.rota)) + '23:59');
}
function eqQuandoApp(ctx, q) { return /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(q || '') && q.slice(0, 10) === ctx.agora.slice(0, 10) && q <= ctx.agora ? q : ctx.agora; }

function eqTrocaPub(t) {
  return { id: t.Id, data: t.Data, rota: t.Rota, pedido: t.Pedido, op: t.Operacao, cliente: t.Cliente, empresa: t.Empresa, vendedor: t.Vendedor, tipo: t.Tipo, sai: t.Sai, entra: t.Entra,
    desc: t.Descricao, produto: t.Produto, motivo: t.Motivo, quem: t.Quem, quando: t.Quando, origem: t.Origem, reap: t.Reaproveita, fora: t.Fora };
}
// A troca segue o pedido: a feita na montagem aparece na recolha. Parada sem numero (@rota.posicao) so vale no proprio dia.
function eqTrocasDe(ctx, data, id) {
  var k = eqPedDe(id), solta = /^@\d/.test(k);
  return ctx.trocas.filter(function (t) { return eqPedDe(t.Parada) === k && (!solta || t.Data === data); }).map(eqTrocaPub);
}
// O que este pedido ia usar e ja foi usado em outro, na mesma data.
function eqUsadoAntes(ctx, data, p) {
  if (p.res || (p.op !== 'MONTAGEM' && p.op !== 'ENTREGA')) return [];
  var k = eqPedDe(p.id);
  return ctx.trocas.filter(function (t) { return t.Data === data && eqPedDe(t.Parada) !== k && t.Reaproveita.split(',').indexOf(k) >= 0; })
    .map(function (t) { return { tipo: t.Tipo, n: t.Entra, pedido: t.Pedido, cliente: t.Cliente }; });
}
function eqAplicarTrocas(lista, trocas, q) {
  var l = lista.map(function (e) { var o = {}; Object.keys(e).forEach(function (k) { o[k] = e[k]; }); return o; });
  trocas.forEach(function (t) {
    if (!eqNum(t.entra)) return;                                          // avaria: nada muda na lista
    var tem = function (n) { return function (e) { return e.cat === t.tipo && eqNum(e.n) === n; }; }, sai = eqNum(t.sai);
    if (t.tipo === 'BARRIL' && !l.some(function (e) { return e.cat === 'BARRIL'; }))        // sem lista de barris: usa as quantidades da rota
      [10, 20, 30, 50].forEach(function (b) { for (var n = Number(q['B' + b]) || 0; n > 0; n--) l.push({ cat: 'BARRIL', n: '', d: b + 'L', produto: '' }); });
    if (l.some(tem(eqNum(t.entra)))) return;                              // a planilha ja veio com o numero novo
    var i = t.fora ? -1 : sai ? l.findIndex(tem(sai)) : l.findIndex(function (e) { return tem('')(e) && eqNum(e.d) === eqNum(t.desc); });
    if (i < 0 && sai && !t.fora) i = l.findIndex(function (e) { return tem('')(e) && eqNum(e.d) === eqNum(t.desc); });     // o numero do que saiu foi digitado na troca
    if (i < 0 && !sai && !t.fora) i = l.findIndex(tem(''));
    if (i >= 0) { l[i].antes = l[i].antes || l[i].n || t.sai || 'sem número'; l[i].n = t.entra; }
    else if (t.fora || !l.some(function (e) { return e.cat === t.tipo; })) l.push({ cat: t.tipo, n: t.entra, d: t.desc, produto: t.produto, antes: t.sai || 'sem número' });
    // Senao, a planilha trouxe outro equipamento depois da troca: vale a planilha.
  });
  return l;
}

/* itens: [ {id, tipo, sai, entra, desc, produto, motivo, fora, branco} ]. branco: o pedido nao tinha o numero do que sai. Devolve o erro, ou null se gravou. */
function eqSalvarTrocas(ctx, d, a, itens, quem, quando, origem) {
  var q = a.parada, r = a.rota, eq = eqEquips(ctx, d.data, r.paradas), l = eq[q.id], ja = {}, av = q.op === 'RECOLHA';     // na recolha nao ha troca, so avaria
  if (['MONTAGEM', 'ENTREGA', 'RECOLHA'].indexOf(q.op) < 0) return erroObj('DADOS', 'Esta parada não tem equipamento.');
  if (!Array.isArray(itens) || !itens.length || itens.length > 20) return erroObj('DADOS', 'Nenhum equipamento informado.');
  lerAba('TROCAS').forEach(function (t) { ja[t.Id] = 1; });
  itens = itens.filter(function (x) { return !ja[String(x.id)]; });        // reenvio da mesma troca nao duplica
  var prontas = [], entram = {}, saem = {};
  for (var i = 0; i < itens.length; i++) {
    var x = itens[i], tipo = String(x.tipo || ''), nome = EQ_TROCA[tipo];
    if (!nome || !/^[A-Za-z0-9-]{8,60}$/.test(String(x.id || ''))) return erroObj('DADOS', 'Equipamento inválido.');
    var lim = function (v) { v = eqLivre(v, 30).toUpperCase(); return tipo === 'BARRIL' ? normalizarBarril(v) : v; };
    var t = { tipo: tipo, sai: lim(x.sai), entra: av ? '' : lim(x.entra), desc: eqLivre(x.desc, 80), produto: eqLivre(x.produto, 80), motivo: eqLivre(x.motivo, 100), fora: x.fora ? '1' : '' }, kE = tipo + eqNum(t.entra), kS = tipo + eqNum(t.sai);
    if (av ? t.fora && !eqNum(t.sai) : !eqNum(t.entra)) return erroObj('DADOS', av ? 'Informe o número do equipamento.' : 'Informe o número do novo equipamento.');
    if (!t.motivo) return erroObj('MOTIVO', av ? 'Informe o problema.' : 'Informe o motivo da troca.');
    if (!av && kE === kS) return erroObj('DADOS', 'O número novo é igual ao que saiu: ' + t.entra + '.');
    if (!av && entram[kE]) return erroObj('DADOS', 'O número ' + t.entra + ' aparece duas vezes.');
    if (eqNum(t.sai) && saem[kS]) return erroObj('DADOS', 'O número ' + t.sai + ' aparece duas vezes.');
    if (eqNum(t.sai) && !t.fora && !x.branco && !l.some(function (e) { return e.cat === tipo && eqNum(e.n) === eqNum(t.sai); })) return erroObj('MUDOU', 'Este equipamento já foi trocado (' + t.sai + '). Confira o pedido.');
    entram[kE] = 1; saem[kS] = 1; t.id = String(x.id); prontas.push(t);
  }
  for (var k = 0; k < prontas.length; k++) {
    var y = prontas[k], kk = y.tipo + eqNum(y.entra);
    if (!av && !saem[kk] && l.some(function (e) { return e.cat === y.tipo && eqNum(e.n) === eqNum(y.entra); })) return erroObj('DADOS', 'O número ' + y.entra + ' já está neste pedido.');
  }
  var pos = r.paradas.indexOf(q);
  prontas.forEach(function (t) {
    var reap = av ? [] : r.paradas.slice(pos + 1).filter(function (o) { return !o.res && (o.op === 'MONTAGEM' || o.op === 'ENTREGA') && eqPedDe(o.id) !== eqPedDe(q.id) &&
      eq[o.id].some(function (e) { return e.cat === t.tipo && eqNum(e.n) === eqNum(t.entra); }); }).map(function (o) { return eqPedDe(o.id); });
    eqGravar('TROCAS', null, null, { Id: t.id, Data: d.data, Rota: r.rota, Parada: q.id, Pedido: q.pedido, Operacao: q.op, Cliente: q.cliente, Empresa: q.empresa, Vendedor: q.vendedor,
      Tipo: t.tipo, Sai: t.sai, Entra: t.entra, Descricao: t.desc, Produto: t.produto, Motivo: t.motivo, Quem: quem, Quando: quando, Origem: origem, Reaproveita: reap.join(','), Fora: t.fora, Desfeita: '' });
    if (origem === 'painel') eqLog(d.data, quem, (av ? 'informou avaria em equipamento de ' : 'trocou equipamento de ') + q.cliente + ', Rota ' + r.rota + ': ' + EQ_TROCA[t.tipo] + ' ' + (t.sai || 'sem número') + (av ? '' : ' por ' + t.entra) + ' (' + t.motivo + ')');
  });
  return null;
}

/* { acao:"equipe_troca", codigo, parada, por, quando, itens } */
function equipeTroca(p) {
  var a = eqAcesso(p); if (!a) return erroObj('LINK', 'Link inválido ou vencido.');
  var ctx = eqContexto(), x = equipeRota(ctx, a); if (!x) return erroObj('LINK', 'Esta rota não está mais publicada.');
  var cedo = eqCedo(ctx, x.d.data); if (cedo) return erroObj('CEDO', 'Esta rota abre às ' + cedo + '.');
  var alvo = eqAcharParada(x.d, String(p.parada)), fim = x.r.termino || x.r.fechada;
  if (!alvo || alvo.rota.rota !== x.r.rota) return erroObj('MUDOU', 'Esta parada saiu da sua rota.');
  if (fim && !eqAntesDoFim(ctx, x, p.quando)) return erroObj('ENCERRADA', 'Rota encerrada');
  return eqSalvarTrocas(ctx, x.d, alvo, p.itens, eqLivre(p.por, 40) || 'equipe', fim ? p.quando : eqQuandoApp(ctx, p.quando), 'app') || { ok: true, equipe: p };
}
/* { acao:"ac_troca", dia, id, itens } */
function acTroca(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id); if (!a) return erroObj('MUDOU', EQ_VELHO);
  return eqSalvarTrocas(ctx, d, a, p.itens, p.quemNome, ctx.agora, 'painel') || eqResposta();
}
/* { acao:"ac_troca_desfaz", troca } */
function acTrocaDesfaz(p) { return eqDesfazTroca(p.troca, p.quemNome, null) || eqResposta(); }
/* { acao:"equipe_troca_desfaz", codigo, troca, por }  -> o freteiro so desfaz o que foi registrado na propria rota, naquele dia */
function equipeTrocaDesfaz(p) {
  var a = eqAcesso(p); if (!a) return erroObj('LINK', 'Link inválido ou vencido.');
  var ctx = eqContexto(), x = equipeRota(ctx, a); if (!x) return erroObj('LINK', 'Esta rota não está mais publicada.');
  var cedo = eqCedo(ctx, x.d.data); if (cedo) return erroObj('CEDO', 'Esta rota abre às ' + cedo + '.');
  if (x.r.termino || x.r.fechada) return erroObj('ENCERRADA', 'Rota encerrada');
  return eqDesfazTroca(p.troca, eqLivre(p.por, 40) || 'equipe', x) || { ok: true, equipe: p };
}
function eqDesfazTroca(id, quem, x) {                                    // devolve o erro, ou null se desfez
  var todas = lerAba('TROCAS').filter(function (t) { return !t.Desfeita; }), t = todas.filter(function (y) { return y.Id === String(id); })[0];
  if (!t) return erroObj('MUDOU', 'Este registro já foi desfeito.');
  if (x && (t.Data !== x.d.data || !x.r.paradas.some(function (q) { return q.id === t.Parada; }))) return erroObj('MUDOU', 'Este registro não é da sua rota de hoje. Fale com o plantonista.');
  if (eqNum(t.Entra) && todas.slice(todas.indexOf(t) + 1).some(function (y) { return eqPedDe(y.Parada) === eqPedDe(t.Parada) && y.Tipo === t.Tipo && eqNum(y.Sai) === eqNum(t.Entra) && eqNum(y.Entra); }))
    return erroObj('DADOS', 'O número ' + t.Entra + ' já foi trocado de novo. Desfaça primeiro a troca mais recente.');
  t.Desfeita = quem + ', ' + eqAgora(); eqGravar('TROCAS', 'Id', t.Id, t);
  eqLog(t.Data, quem, (eqNum(t.Entra) ? 'desfez a troca de ' : 'retirou a avaria de ') + t.Cliente + ', Rota ' + t.Rota + ': ' + EQ_TROCA[t.Tipo] + ' ' + (t.Sai || 'sem número') + (eqNum(t.Entra) ? ' por ' + t.Entra : '') + (x ? ' (pelo app)' : ''));
  return null;
}

// ---------------------------------------------------------------------------
// Endereco da recolha alterado (o cliente levou o equipamento para outro lugar). So no painel.
// ---------------------------------------------------------------------------
function eqEndPub(t) {
  return { id: t.Id, data: t.Data, rota: t.Rota, pedido: t.Pedido, op: t.Operacao, cliente: t.Cliente, empresa: t.Empresa, vendedor: t.Vendedor, de: t.De, para: t.Para, bairro: t.Bairro, compl: t.Complemento, quem: t.Quem, quando: t.Quando };
}
// Vale para a recolha do pedido, em qualquer dia. Se a planilha vier com outro endereco depois, vale a planilha (endFora avisa).
function eqAplicarEndereco(ctx, data, p) {
  if (p.endAlt) { p.endereco = p.endDe.e; p.local = p.endDe.l; p.regiao = p.endDe.r; }      // parada adiada guardada ja com o endereco novo: volta ao original
  p.endAlt = p.endFora = false; p.endR = null; delete p.endDe;
  var k = eqPedDe(p.id), solta = /^@\d/.test(k), l = ctx.ends.filter(function (t) { return eqPedDe(t.Parada) === k && (!solta || t.Data === data); }), t = l[l.length - 1];
  if (!t) return; p.endR = eqEndPub(t); if (p.op !== 'RECOLHA') return;
  var agora = eqNum(p.endereco);
  if (agora !== eqNum(t.De) && agora !== eqNum(t.Para)) { p.endFora = true; return; }
  p.endDe = { e: p.endereco, l: p.local, r: p.regiao }; p.endereco = t.Para; p.local = t.Bairro; p.regiao = ''; p.endAlt = true;
}
function eqRecolhasDe(ctx, id, data) {                                   // onde a recolha deste pedido aparece nos dias publicados
  var out = [], k = eqPedDe(id), solta = /^@\d/.test(k);
  EQ_DOW.forEach(function (dia) { var d = eqMontarDia(ctx, dia); if (solta && d.data !== data) return;
    d.rotas.forEach(function (r) { r.paradas.forEach(function (q) { if (q.op === 'RECOLHA' && eqPedDe(q.id) === k) out.push({ dia: dia, rota: r.rota, p: q }); }); }); });
  return out;
}
/* { acao:"ac_endereco", dia, id, rua, bairro, cidade, compl } */
function acEndereco(p) {
  var ctx = eqContexto(), d = eqMontarDia(ctx, p.dia), a = eqAcharParada(d, p.id); if (!a) return erroObj('MUDOU', EQ_VELHO);
  var q = a.parada, t = function (v, n) { return eqLivre(v, n).toUpperCase(); }, rua = t(p.rua, 120), bairro = t(p.bairro, 60), cidade = t(p.cidade, 60), para = rua + ' - ' + bairro + ', ' + cidade;
  if (['MONTAGEM', 'ENTREGA', 'RECOLHA'].indexOf(q.op) < 0) return erroObj('DADOS', 'Esta parada não tem recolha.');
  if (!rua || !bairro || !cidade) return erroObj('DADOS', 'Preencha rua e número, bairro e cidade.');
  var recs = eqRecolhasDe(ctx, q.id, d.data);
  if (recs.some(function (x) { return x.p.res && x.p.res.r === 'ok'; })) return erroObj('DADOS', 'A recolha deste pedido já foi concluída.');
  recs = recs.filter(function (x) { return !(x.p.res && x.p.res.adiada); });
  var r0 = recs[0] && recs[0].p, de = r0 ? (r0.endAlt ? r0.endDe.e : r0.endereco) : q.endR ? q.endR.de : q.endereco, deB = r0 ? (r0.endAlt ? r0.endDe.l : r0.local) : q.local;
  if (eqNum(para) === eqNum(de)) return erroObj('DADOS', 'Este já é o endereço da recolha.');
  lerAba('ENDERECOS').forEach(function (e) { if (!e.Desfeito && q.endR && e.Id === q.endR.id) { e.Desfeito = 'substituído, ' + eqAgora(); eqGravar('ENDERECOS', 'Id', e.Id, e); } });
  eqGravar('ENDERECOS', null, null, { Id: Utilities.getUuid(), Data: d.data, Rota: a.rota.rota, Parada: q.id, Pedido: q.pedido, Operacao: q.op, Cliente: q.cliente, Empresa: q.empresa, Vendedor: q.vendedor,
    De: de, DeBairro: deB, Para: para, Bairro: bairro, Complemento: t(p.compl, 120), Quem: p.quemNome, Quando: ctx.agora, Desfeito: '' });
  eqLog(d.data, p.quemNome, 'mudou o endereço da recolha de ' + q.cliente + ', Rota ' + a.rota.rota + ': de ' + de + ' para ' + para);
  recs.forEach(function (x) { if (!x.p.res) eqRecalcular(x.dia, x.rota); });
  return eqResposta();
}
/* { acao:"ac_endereco_desfaz", id } */
function acEnderecoDesfaz(p) {
  var ctx = eqContexto(), t = ctx.ends.filter(function (e) { return e.Id === String(p.id); })[0]; if (!t) return erroObj('MUDOU', EQ_VELHO);
  var recs = eqRecolhasDe(ctx, t.Parada, t.Data);
  if (recs.some(function (x) { return x.p.res && x.p.res.r === 'ok'; })) return erroObj('DADOS', 'A recolha deste pedido já foi concluída.');
  t.Desfeito = p.quemNome + ', ' + eqAgora(); eqGravar('ENDERECOS', 'Id', t.Id, t);
  eqLog(t.Data, p.quemNome, 'desfez a mudança de endereço da recolha de ' + t.Cliente + ', Rota ' + t.Rota + ': voltou para ' + t.De);
  recs.forEach(function (x) { if (!x.p.res) eqRecalcular(x.dia, x.rota); });
  return eqResposta();
}
