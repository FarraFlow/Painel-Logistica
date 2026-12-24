/**
 * LOGIN do painel (Apps Script de TESTE)
 * ---------------------------------------------------------------------------
 * Arquivo novo, ao lado de Codigo.gs, Barris.gs, Equipe.gs e Encaixes.gs.
 *
 * Quem entra fica na aba USUARIOS desta planilha:
 *   Nome          nome usado para entrar e para registrar as alteracoes
 *   Senha         digite aqui a senha de 4 numeros; no primeiro acesso ela some da planilha
 *                 e fica so um codigo que nao permite descobri-la (coluna Chave)
 *   Funcao        opcional: Plantonista ou Supervisor (marca "ciente")
 *   Ativo         "nao" bloqueia a pessoa na hora
 *   Chave, UltimoAcesso   preenchidos pelo sistema
 *
 * Trocar a senha: digite a nova na coluna Senha. Excluir: apague a linha.
 * Nos dois casos, quem estava dentro cai na proxima acao. O acesso nao vence.
 * Pessoa bloqueada por errar a senha: digite uma nova na coluna Senha e libera.
 * O freteiro nao usa login: continua entrando pelo link da rota.
 */
var LOGIN_ERROS = 5, LOGIN_ESPERA = 1800;      // senha curta: 5 erros seguidos bloqueiam o nome por 30 minutos

function loginNome(s) { return String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
function loginHex(b) { return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join(''); }
function loginChave(senha, sal) {
  var h = sal + senha;
  for (var i = 0; i < 300; i++) h = loginHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + sal, Utilities.Charset.UTF_8));
  return sal + '$' + h;
}
function loginIgual(a, b) {
  if (a.length !== b.length) return false;
  var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function loginAtivo(u) { return !/^(n|nao|não|0|false|falso)$/i.test(u.Ativo); }

function loginSegredo() {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty('SEGREDO_LOGIN');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SEGREDO_LOGIN', s); }
  return s;
}
function loginAssina(corpo, u) { return loginHex(Utilities.computeHmacSha256Signature(corpo + '|' + u.Chave, loginSegredo(), Utilities.Charset.UTF_8)); }

// Troca as senhas digitadas na planilha pelo codigo. Devolve os usuarios.
function loginUsuarios(proteger) {
  var us = lerAba('USUARIOS').filter(function (u) { return u.Nome; });
  if (proteger) us.forEach(function (u) {
    if (!u.Senha) return;
    u.Chave = loginChave(u.Senha, Utilities.getUuid().replace(/-/g, '').slice(0, 16)); u.Senha = '';
    eqGravar('USUARIOS', 'Nome', u.Nome, u);
  });
  return us;
}

/* { acao:"entrar", nome, senha } -> { ok, nome, token } */
function loginEntrar(p) {
  var cache = CacheService.getScriptCache(), nome = loginNome(p.nome), senha = String(p.senha || '').trim();
  var k = 'login_' + loginHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, nome, Utilities.Charset.UTF_8)).slice(0, 20), erros = Number(cache.get(k) || 0), geral = Number(cache.get('login_geral') || 0);
  if (erros >= LOGIN_ERROS || geral >= 60) {
    var nova = loginUsuarios(false).some(function (x) { return loginNome(x.Nome) === nome && x.Senha; });
    if (!nova) return erroObj('LOGIN', 'Muitas tentativas. Aguarde 30 minutos ou peça uma senha nova.');
    erros = 0;
  }
  return comTrava(function () {
    var us = loginUsuarios(true);
    if (!us.length) return erroObj('LOGIN', 'Nenhum usuário cadastrado. Preencha a aba USUARIOS na planilha do Google.');
    var u = us.filter(function (x) { return loginNome(x.Nome) === nome && loginAtivo(x) && x.Chave; })[0];
    var ref = u ? u.Chave : 'x$x', certo = loginIgual(loginChave(senha, ref.split('$')[0]), ref);
    if (!u || !senha || !certo) {
      cache.put(k, String(erros + 1), LOGIN_ESPERA); cache.put('login_geral', String(geral + 1), 600);
      return erroObj('LOGIN', 'Nome ou senha incorretos.');
    }
    cache.put(k, '0', 1);
    u.UltimoAcesso = eqAgora(); eqGravar('USUARIOS', 'Nome', u.Nome, u);
    var corpo = Utilities.base64EncodeWebSafe(nome + '|' + Date.now(), Utilities.Charset.UTF_8);
    return { ok: true, nome: u.Nome, token: corpo + '.' + loginAssina(corpo, u) };
  });
}

// Usuario do token, ou null. Confere a planilha sempre: apagou a linha, saiu.
function loginDe(token) {
  var t = String(token || '').split('.'); if (t.length !== 2 || t[0].length > 300) return null;
  try {
    var x = Utilities.newBlob(Utilities.base64DecodeWebSafe(t[0])).getDataAsString('UTF-8').split('|');
    var u = loginUsuarios(false).filter(function (y) { return loginNome(y.Nome) === x[0] && loginAtivo(y) && y.Chave && !y.Senha; })[0];
    return u && loginIgual(loginAssina(t[0], u), t[1]) ? { nome: u.Nome, funcao: u.Funcao } : null;
  } catch (e) { return null; }
}

// Primeira instalacao: aproveita os PINs que ja existem como senha inicial.
function loginInstalar() {
  var aba = eqAba('USUARIOS'); aba.getRange(1, 1, aba.getMaxRows(), EQ_ABAS.USUARIOS.length).setNumberFormat('@');
  if (loginUsuarios(false).length) return;
  var p = PropertiesService.getScriptProperties(), plant = String(p.getProperty('PLANTONISTAS') || '').split(';').map(loginNome);
  String(p.getProperty('PINS') || '').split(';').forEach(function (par) {
    var x = par.split('='), n = (x[0] || '').trim(); if (x.length !== 2 || !n || !x[1].trim()) return;
    eqGravar('USUARIOS', 'Nome', n, { Nome: n, Senha: x[1].trim(), Funcao: plant.indexOf(loginNome(n)) >= 0 ? 'Plantonista' : '', Ativo: 'sim' });
  });
}
