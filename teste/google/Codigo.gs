/**********************************************************************
 * PAINEL FARRA FLOW  -  Apps Script (Web App)
 *
 * Faz TRES coisas, todas pela mesma URL /exec:
 *
 *  1) Recebe os dados da MACRO (POST sem campo "acao"):
 *     { "ROTAS":[...], "EQUIP_DET":[...], "EQUIP":[...] }
 *     -> limpa e regrava as 3 abas como texto. (igual antes)
 *
 *  2) Recebe um STATUS do PAINEL (POST com "acao":"salvar_status"):
 *     { "acao":"salvar_status", "dia":"SAB", "pedido":"30835",
 *       "operacao":"MONTAGEM", "status":"ok" | "nao" | "" }
 *     -> grava/atualiza/apaga uma linha na aba STATUS.
 *        A macro NUNCA toca na aba STATUS, entao os checks sobrevivem
 *        a uma republicacao das rotas.
 *
 *  3) Devolve TODOS os status (GET):
 *     -> { "ok":true, "status":[ {pedido, operacao, dia, status, quando}, ... ] }
 *
 *  4) BARRIS (novo):
 *     POST { acao:"enviar_dias", DIAS, ... }  -> macro do mapa
 *     POST { acao:"salvar_barris", ... }     -> aba Barris do painel
 *     GET  ?acao=dados                       -> tudo que o painel le
 *     POST { acao:"limpar_semana" }          -> macro LimparPainelTeste
 *     A aba BARRIS so muda na limpeza da semana, e o que sai vai para BARRIS_ANTIGOS. A aba ALOCACAO e refeita
 *     sozinha a cada envio ou gravacao: e a tabela unica que o agente le.
 *     Aba USUARIOS (arquivo Login.gs): nome, senha e funcao de cada pessoa.
 *     Sem essa propriedade, o painel pede so o nome.
 *
 *  5) EQUIPE e ACOMPANHAMENTO (novo, arquivo Equipe.gs):
 *     POST { acao:"equipe_..." } -> pagina do freteiro/ajudante
 *     POST { acao:"ac_..." }     -> aba Acompanhamento (com login)
 *     GET  ?acao=historico e ?acao=foto&id=...
 *
 * Chave do status: dia + pedido + operacao.
 *   Ex.: (SAB|30835|MONTAGEM) e (DOM|30835|MONTAGEM) sao INDEPENDENTES.
 *   Marcar um pedido num dia nao reflete no mesmo pedido em outro dia.
 *
 * LAYOUT DA ABA STATUS (5 colunas):
 *   Pedido | Operacao | Dia | Status | Quando
 *
 * MIGRACAO AUTOMATICA:
 *   Se a aba ainda estiver no layout antigo (4 col: Pedido|Operacao|Status|Quando),
 *   o abaStatus() insere a coluna "Dia" na posicao 3 e corrige o cabecalho,
 *   preservando Status/Quando. Linhas antigas ficam com Dia vazio (nao casam
 *   com nenhum dia do painel) e podem ser apagadas manualmente se desejar.
 *
 * REIMPLANTACAO (necessaria ao colar este codigo):
 *   Implantar > Gerenciar implantacoes > (lapis/editar) > Versao: Nova versao
 *   > Implantar.  A URL /exec continua a mesma.
 **********************************************************************/

var ABAS = ['ROTAS', 'EQUIP_DET', 'EQUIP', 'PEDIDOS', 'PED_QTD', 'EQUIP_ALOC', 'CONTATOS'];
var ABA_STATUS = 'STATUS';
var TZ = 'America/Sao_Paulo';

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return resposta(false, 'Sem dados recebidos.');
    }
    var payload = JSON.parse(e.postData.contents);

    // Login do painel (Login.gs). So a pagina do freteiro e a macro do Excel ficam de fora.
    var acao = String(payload.acao || '');
    if (acao === 'entrar') return jsonOut(loginEntrar(payload));
    if (acao && acao !== 'enviar_dias' && acao !== 'limpar_semana' && !/^equipe_/.test(acao)) {
      var usuario = loginDe(payload.token);
      if (!usuario) return jsonOut(erroObj('LOGIN', 'Entre com seu nome e senha.'));
      payload.usuario = usuario;
      if (acao === 'ler_dados') return jsonOut(lerTudo());
      if (acao === 'ler_historico') return jsonOut(eqHistorico());
      if (acao === 'ler_foto') return jsonOut(eqLerFoto(payload.id));
    }

    // Painel: salvar status de uma parada
    if (payload.acao === 'salvar_status') {
      return salvarStatus(payload);
    }

    // Painel: salvar numeros de barril de um pedido
    if (payload.acao === 'salvar_barris') {
      return salvarBarris(payload);
    }
    // Painel: botao "Salvar tudo" (varios pedidos em um envio so)
    if (payload.acao === 'salvar_lote') {
      return salvarLote(payload);
    }
    // Macro EnviarAlocacao: pedidos dos dias marcados
    if (payload.acao === 'enviar_dias') {
      return receberDias(payload);
    }
    // Macro LimparPainelTeste: troca de semana (Barris.gs)
    if (payload.acao === 'limpar_semana') {
      return limparSemana();
    }
    // Pagina da equipe e aba Acompanhamento (arquivo Equipe.gs)
    if (/^(equipe|ac)_/.test(String(payload.acao || ''))) {
      return jsonOut(tratarEquipe(payload));
    }
    if (payload.acao) return resposta(false, 'acao desconhecida');

    // Macro: publicacao em massa das 3 abas
    return publicarDados(payload);
  } catch (err) {
    return resposta(false, String(err));
  }
}

// Os dados agora saem por doPost, com login. Aqui so confirma que o servico esta no ar.
function doGet() { return jsonOut(erroObj('LOGIN', 'Entre com seu nome e senha.')); }

// ---------------------------------------------------------------------------
// 1) Publicacao em massa (macro)  -> ROTAS / EQUIP_DET / EQUIP
// ---------------------------------------------------------------------------
function publicarDados(payload) {
  // Trava: evita refazer a ALOCACAO enquanto alguem grava um barril.
  var trava = LockService.getScriptLock();
  trava.waitLock(30000);
  try { return publicarComTrava(payload); } finally { trava.releaseLock(); }
}

function publicarComTrava(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var resumo = {};
  for (var i = 0; i < ABAS.length; i++) {
    var nome = ABAS[i];
    var dados = payload[nome];
    if (!dados || !dados.length) { resumo[nome] = 0; continue; }

    var aba = ss.getSheetByName(nome) || ss.insertSheet(nome);
    aba.clearContents();
    var nLinhas = dados.length;
    var nCols = maiorLinha(dados);
    var faixa = aba.getRange(1, 1, nLinhas, nCols);
    faixa.setNumberFormat('@');
    faixa.setValues(normalizar(dados, nCols));
    limparExcesso(aba, nLinhas, nCols);
    resumo[nome] = nLinhas - 1;
  }
  if (payload.PEDIDOS || payload.PED_QTD || payload.EQUIP_ALOC) {
    resumo.ALOCACAO = refazerAlocacao().length;
  }
  return resposta(true, 'OK', resumo);
}

// ---------------------------------------------------------------------------
// 2) STATUS (painel)  -- chave: dia + pedido + operacao
// ---------------------------------------------------------------------------
function abaStatus() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA_STATUS);

  // Aba inexistente: cria ja no layout novo (5 colunas).
  if (!aba) {
    aba = ss.insertSheet(ABA_STATUS);
    aba.getRange(1, 1, 1, 5).setValues([['Pedido', 'Operacao', 'Dia', 'Status', 'Quando']]);
    return aba;
  }

  // Aba existente: garante a coluna "Dia". Se estiver no layout antigo
  // (Pedido|Operacao|Status|Quando), insere "Dia" na posicao 3 sem perder dados.
  var nCols = Math.max(aba.getLastColumn(), 1);
  var cabecalho = aba.getRange(1, 1, 1, nCols).getValues()[0];
  var temDia = false;
  for (var i = 0; i < cabecalho.length; i++) {
    if (String(cabecalho[i]).trim().toLowerCase() === 'dia') { temDia = true; break; }
  }
  if (!temDia) {
    aba.insertColumnBefore(3);   // empurra Status/Quando para 4/5
    aba.getRange(1, 1, 1, 5).setValues([['Pedido', 'Operacao', 'Dia', 'Status', 'Quando']]);
    // Linhas antigas ficam com Dia vazio -> nao casam com nenhum dia do painel.
  }
  return aba;
}

function salvarStatus(p) {
  var pedido = String(p.pedido || '').trim();
  var operacao = String(p.operacao || '').trim().toUpperCase();
  var dia = String(p.dia || '').trim().toUpperCase();   // SEG..DOM
  var status = String(p.status || '').trim();           // 'ok' | 'nao' | ''
  if (!pedido || !operacao) return resposta(false, 'pedido/operacao ausente');
  if (!dia) return resposta(false, 'dia ausente');

  var aba = abaStatus();
  var ultima = aba.getLastRow();
  var dados = (ultima >= 2) ? aba.getRange(2, 1, ultima - 1, 5).getValues() : [];

  // Match por dia + pedido + operacao (colunas 1=Pedido, 2=Operacao, 3=Dia)
  var idx = -1; // 0-based dentro de "dados"
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][0]).trim() === pedido &&
        String(dados[i][1]).trim().toUpperCase() === operacao &&
        String(dados[i][2]).trim().toUpperCase() === dia) { idx = i; break; }
  }

  // status vazio = limpar marcacao -> apaga a linha (se existir)
  if (status === '') {
    if (idx >= 0) aba.deleteRow(idx + 2);
    return resposta(true, 'limpo');
  }

  var quando = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
  var linha = (idx >= 0) ? (idx + 2) : (aba.getLastRow() + 1);
  var faixa = aba.getRange(linha, 1, 1, 5);
  faixa.setNumberFormat('@');
  faixa.setValues([[pedido, operacao, dia, status, quando]]);
  return resposta(true, 'salvo');
}

function lerStatus() {
  var aba = abaStatus();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  var dados = aba.getRange(2, 1, ultima - 1, 5).getValues();
  var out = [];
  for (var i = 0; i < dados.length; i++) {
    var pedido = String(dados[i][0]).trim();
    if (!pedido) continue;
    out.push({
      pedido: pedido,
      operacao: String(dados[i][1]).trim().toUpperCase(),
      dia: String(dados[i][2]).trim().toUpperCase(),
      status: String(dados[i][3]).trim(),
      quando: String(dados[i][4]).trim()
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Auxiliares
// ---------------------------------------------------------------------------
function maiorLinha(dados) {
  var m = 0;
  for (var i = 0; i < dados.length; i++) if (dados[i].length > m) m = dados[i].length;
  return m || 1;
}

function normalizar(dados, nCols) {
  var out = [];
  for (var i = 0; i < dados.length; i++) {
    var linha = dados[i], nova = [];
    for (var c = 0; c < nCols; c++) {
      nova.push((c < linha.length && linha[c] != null) ? String(linha[c]) : '');
    }
    out.push(nova);
  }
  return out;
}

function limparExcesso(aba, nLinhas, nCols) {
  var maxR = aba.getMaxRows(), maxC = aba.getMaxColumns();
  if (maxR > nLinhas && nLinhas >= 1) aba.deleteRows(nLinhas + 1, maxR - nLinhas);
  if (maxC > nCols && nCols >= 1) aba.deleteColumns(nCols + 1, maxC - nCols);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function resposta(ok, msg, extra) {
  var obj = { ok: ok, mensagem: msg };
  if (extra) obj.resumo = extra;
  return jsonOut(obj);
}
