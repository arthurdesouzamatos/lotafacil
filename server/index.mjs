import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db, popularSeVazio, segredo, soDigitos, cpfValido, gerarHash, conferirHash,
  prepararSenhaAdmin, conferirSenhaAdmin, garantirObservadores, garantirParticipantesExtras, marcarTurmas, aplicarRegraProvao, aplicarPrioridadeMinima, acharAluno, normalizarNome
} from './db.mjs';
import { calcularAlocacao, MAX_ESCOLHAS } from './alocacao.mjs';
import { classificarComPrioridade, posicaoSimulada } from './classificacao.mjs';
import { notificar } from './notificacao.mjs';

const PORTA = Number(process.env.PORT ?? 3000);
const VALIDADE_TOKEN_MS = 8 * 60 * 60 * 1000;
const aqui = dirname(fileURLToPath(import.meta.url));
const pastaFront = join(aqui, '..', 'dist', 'lotafacil', 'browser');

popularSeVazio();
garantirObservadores();
const participantesNovos = garantirParticipantesExtras();
const recuperacoesMudaram = marcarTurmas();
const rebaixados = aplicarRegraProvao();
const comPrioridadeMinima = aplicarPrioridadeMinima();
prepararSenhaAdmin();
const SEGREDO = segredo();

// ---------- token: "<aluno id | v<aluno id> | admin>.<versão>.<expira>.<assinatura>" ----------
// "v<id>": a administração vendo as páginas como o aluno, só para leitura.
function assinar(dados) {
  return createHmac('sha256', SEGREDO).update(dados).digest('base64url');
}
function emitirToken(sujeito, versao = 0) {
  const dados = `${sujeito}.${versao}.${Date.now() + VALIDADE_TOKEN_MS}`;
  return `${dados}.${assinar(dados)}`;
}
function lerToken(req) {
  const m = /^Bearer (\d+|v\d+|admin)\.(\d+)\.(\d+)\.([\w-]+)$/.exec(req.headers.authorization ?? '');
  if (!m) return null;
  const [, sujeito, versao, exp, assinatura] = m;
  const esperada = Buffer.from(assinar(`${sujeito}.${versao}.${exp}`));
  const recebida = Buffer.from(assinatura);
  if (esperada.length !== recebida.length || !timingSafeEqual(esperada, recebida)) return null;
  if (Number(exp) < Date.now()) return null;
  return { sujeito, versao: Number(versao) };
}

// ---------- limite de tentativas de login ----------
const tentativas = new Map();
const JANELA_MS = 15 * 60 * 1000;
const MAX_TENTATIVAS = 5;
function bloqueado(chave) {
  const t = tentativas.get(chave);
  if (!t || Date.now() - t.inicio > JANELA_MS) return false;
  return t.falhas >= MAX_TENTATIVAS;
}
function registrarFalha(chave) {
  const t = tentativas.get(chave);
  if (!t || Date.now() - t.inicio > JANELA_MS) tentativas.set(chave, { inicio: Date.now(), falhas: 1 });
  else t.falhas++;
}

/**
 * IP de quem acessa. Atrás do túnel (cloudflared/ngrok) toda conexão chega de
 * 127.0.0.1; nesse caso vale o IP real que o túnel informa no cabeçalho.
 * O cabeçalho só é aceito de conexões locais, para não ser forjado de fora.
 */
function ipDe(req) {
  const ip = req.socket.remoteAddress ?? '';
  const local = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  if (!local) return ip;
  const repassado = req.headers['cf-connecting-ip'] ?? String(req.headers['x-forwarded-for'] ?? '').split(',')[0];
  return String(repassado).trim() || ip;
}

// ---------- consultas ----------
const sqlAlunos = db.prepare(`SELECT id, situacao, classificacao, ordem_geral AS ordemGeral, tipo_vaga AS tipoVaga,
  nome, nota_concurso AS notaConcurso, nota_provao AS notaProvao, soma, matricula, turma,
  prioridade_minima AS prioridadeMinima, recuperacoes FROM alunos`);
const sqlLotacoes = db.prepare(`SELECT id, unidade, departamento, ofertadas, preenchidas, vagas
  FROM lotacoes ORDER BY departamento DESC, vagas DESC, unidade`);
const sqlPreferencias = db.prepare('SELECT aluno_id, lotacao_id FROM preferencias ORDER BY aluno_id, ordem');

function estado() {
  const todos = sqlAlunos.all();
  // Observadores acompanham, mas não entram na alocação.
  const alunos = todos.filter((a) => a.situacao === 'participante');
  const lotacoes = sqlLotacoes.all();
  const preferencias = new Map();
  for (const p of sqlPreferencias.all()) {
    if (!preferencias.has(p.aluno_id)) preferencias.set(p.aluno_id, []);
    preferencias.get(p.aluno_id).push(p.lotacao_id);
  }
  const { alocacaoDe, resumo } = calcularAlocacao(alunos, lotacoes, preferencias);
  return { todos, alunos, lotacoes, preferencias, alocacaoDe, resumo };
}

/** Busca o aluno; o observador recebe a posição que teria se estivesse na lista. */
function buscarAluno(est, id) {
  const aluno = est.todos.find((a) => a.id === id);
  if (aluno?.situacao === 'observador') aluno.posicaoSimulada = posicaoSimulada(est.alunos, aluno);
  return aluno;
}

/** Situação de um aluno em relação a uma lotação. */
function situacao(aluno, lotacao, est) {
  const r = est.resumo.get(lotacao.id);
  if (aluno.situacao === 'observador') {
    // Simulação: o que aconteceria se ele estivesse na lista e escolhesse agora.
    const p = aluno.posicaoSimulada;
    const cheia = r.ocupantes.length >= lotacao.vagas;
    if (!cheia || p <= r.corte.classificacao) return { status: 'observador' };
    return { status: 'observador', posicaoFilaSeEscolher: r.fila.filter((a) => a.classificacao < p).length + 1 };
  }
  const lista = est.preferencias.get(aluno.id) ?? [];
  const ordem = lista.indexOf(lotacao.id);
  if (est.alocacaoDe.get(aluno.id) === lotacao.id) return { status: 'alocado', ordem: ordem + 1 };
  const naFila = r.fila.findIndex((a) => a.id === aluno.id);
  if (naFila >= 0) return { status: 'fila', ordem: ordem + 1, posicaoFila: naFila + 1 };
  if (ordem >= 0) {
    // Acima da atual (ou sem lotação), mas cheia: 2ª ou 3ª opção não tem fila.
    const atual = lista.indexOf(est.alocacaoDe.get(aluno.id));
    if (atual < 0 || ordem < atual) return { status: 'cheia', ordem: ordem + 1 };
    return { status: 'reserva', ordem: ordem + 1 };
  }

  // Não escolheu: o que aconteceria se escolhesse agora? A posição na fila
  // vale se ela entrar como 1ª opção; proximaOpcao diz qual opção ela seria
  // (null = já escolheu o máximo).
  const proximaOpcao = lista.length < MAX_ESCOLHAS ? lista.length + 1 : null;
  const cheia = r.ocupantes.length >= lotacao.vagas;
  if (!cheia || aluno.classificacao < r.corte.classificacao) return { status: 'livre', proximaOpcao };
  const aFrente = r.fila.filter((a) => a.classificacao < aluno.classificacao).length;
  return { status: 'livre', proximaOpcao, posicaoFilaSeEscolher: aFrente + 1 };
}

function lotacaoPublica(l, est) {
  const r = est.resumo.get(l.id);
  return {
    id: l.id,
    unidade: l.unidade,
    departamento: l.departamento,
    vagas: l.vagas,
    ocupadas: r.ocupantes.length,
    naFila: r.fila.length,
    corte: r.corte
  };
}

function lotacoesParaAluno(alunoId) {
  const est = estado();
  const aluno = buscarAluno(est, alunoId);
  return est.lotacoes.map((l) => ({ ...lotacaoPublica(l, est), minhaSituacao: situacao(aluno, l, est) }));
}

function minhaSituacao(alunoId) {
  const est = estado();
  const aluno = buscarAluno(est, alunoId);
  const porId = new Map(est.lotacoes.map((l) => [l.id, l]));
  const atualId = est.alocacaoDe.get(alunoId);
  const escolhas = (est.preferencias.get(alunoId) ?? []).map((id) => {
    const l = porId.get(id);
    return { lotacao: lotacaoPublica(l, est), ...situacao(aluno, l, est) };
  });
  return {
    aluno,
    totalAlunos: est.alunos.length,
    maxEscolhas: MAX_ESCOLHAS,
    lotacaoAtual: atualId ? lotacaoPublica(porId.get(atualId), est) : null,
    escolhas
  };
}

/** Lotações que alguém ocupa, com quem está dentro das vagas e quem está na fila. */
function lotacoesEscolhidas() {
  const est = estado();
  const candidato = (a) => ({
    id: a.id, classificacao: a.classificacao, nome: a.nome, tipoVaga: a.tipoVaga, soma: a.soma, turma: a.turma,
    prioridadeMinima: Boolean(a.prioridadeMinima)
  });
  return est.lotacoes
    .map((l) => {
      const r = est.resumo.get(l.id);
      return { ...lotacaoPublica(l, est), ocupantes: r.ocupantes.map(candidato), fila: r.fila.map(candidato) };
    })
    .filter((l) => l.ocupantes.length > 0)
    .sort((a, b) => b.ocupadas - a.ocupadas || a.unidade.localeCompare(b.unidade, 'pt-BR'));
}

/**
 * Versão pública das lotações escolhidas (sem login): só a unidade, as vagas e
 * os nomes de quem está dentro da vaga, em ordem alfabética, para não revelar
 * a classificação. Sem fila, notas ou classificação.
 */
function lotacoesPublicas() {
  const est = estado();
  return est.lotacoes
    .map((l) => ({
      id: l.id,
      unidade: l.unidade,
      departamento: l.departamento,
      vagas: l.vagas,
      nomes: est.resumo.get(l.id).ocupantes.map((a) => a.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'))
    }))
    .filter((l) => l.nomes.length > 0)
    .sort((a, b) => a.unidade.localeCompare(b.unidade, 'pt-BR'));
}

function alunosParaAdmin() {
  const est = estado();
  const porId = new Map(est.lotacoes.map((l) => [l.id, l]));
  const cadastro = new Map(
    db.prepare('SELECT id, cpf_hash IS NOT NULL AS cadastrado, cadastrado_em FROM alunos').all().map((l) => [l.id, l])
  );
  const observadores = est.todos
    .filter((a) => a.situacao === 'observador')
    .map((a) => ({ ...a, posicaoSimulada: posicaoSimulada(est.alunos, a) }))
    .sort((a, b) => a.posicaoSimulada - b.posicaoSimulada || b.soma - a.soma);
  return [...est.alunos.sort((a, b) => a.classificacao - b.classificacao), ...observadores]
    .map((a) => ({
      id: a.id,
      situacao: a.situacao,
      classificacao: a.classificacao,
      posicaoSimulada: a.posicaoSimulada ?? null,
      notaConcurso: a.notaConcurso,
      notaProvao: a.notaProvao,
      soma: a.soma,
      nome: a.nome,
      matricula: a.matricula,
      tipoVaga: a.tipoVaga,
      turma: a.turma,
      prioridadeMinima: Boolean(a.prioridadeMinima),
      recuperacoes: a.recuperacoes,
      cadastrado: Boolean(cadastro.get(a.id).cadastrado),
      cadastradoEm: cadastro.get(a.id).cadastrado_em,
      lotacaoAtual: porId.get(est.alocacaoDe.get(a.id))?.unidade ?? null,
      totalEscolhas: est.preferencias.get(a.id)?.length ?? 0
    }));
}

/** Recalcula classificação e ordem geral de todos os participantes (com reserva de vagas). */
function reclassificar() {
  const novos = classificarComPrioridade(sqlAlunos.all().filter((a) => a.situacao === 'participante'));
  const gravar = db.prepare('UPDATE alunos SET classificacao = ?, ordem_geral = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    // Zera antes para não esbarrar no UNIQUE da classificação durante a troca.
    db.exec("UPDATE alunos SET classificacao = NULL WHERE situacao = 'participante'");
    for (const a of novos) gravar.run(a.classificacao, a.ordemGeral, a.id);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

if (participantesNovos || rebaixados.length || comPrioridadeMinima || recuperacoesMudaram) reclassificar();

const sqlApagarPrefs = db.prepare('DELETE FROM preferencias WHERE aluno_id = ?');
const sqlInserirPref = db.prepare('INSERT INTO preferencias (aluno_id, lotacao_id, ordem) VALUES (?, ?, ?)');
function salvarLista(alunoId, lista) {
  db.exec('BEGIN');
  try {
    sqlApagarPrefs.run(alunoId);
    lista.forEach((lotacaoId, i) => sqlInserirPref.run(alunoId, lotacaoId, i + 1));
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// ---------- avisos (notificações no computador que hospeda) ----------
function quem(a) {
  return a.situacao === 'observador' ? `${a.nome} (observador)` : `${a.nome} (${a.classificacao}º)`;
}

/**
 * Executa uma mudança nas escolhas do aluno e avisa o que aconteceu: com ele
 * e com quem foi afetado em cascata (assumiu a vaga liberada ou foi para a fila).
 */
function mudarEAvisar(alunoId, mudar) {
  const antes = estado();
  mudar(antes);
  const depois = estado();
  const nomeLotacao = new Map(depois.lotacoes.map((l) => [l.id, l.unidade]));
  const eu = depois.todos.find((a) => a.id === alunoId);
  const deAntes = antes.alocacaoDe.get(alunoId);
  const deDepois = depois.alocacaoDe.get(alunoId);
  const listaAntes = antes.preferencias.get(alunoId) ?? [];
  const listaDepois = depois.preferencias.get(alunoId) ?? [];

  const avisos = [];
  const novas = listaDepois.filter((id) => !listaAntes.includes(id));
  const saiu = listaAntes.filter((id) => !listaDepois.includes(id));
  if (deDepois !== deAntes && deDepois !== undefined) {
    avisos.push(deAntes
      ? `${quem(eu)} trocou ${nomeLotacao.get(deAntes)} por ${nomeLotacao.get(deDepois)}`
      : `${quem(eu)} escolheu ${nomeLotacao.get(deDepois)}`);
  } else if (deAntes !== undefined && deDepois === undefined) {
    avisos.push(`${quem(eu)} desistiu de ${nomeLotacao.get(deAntes)}`);
  }
  for (const id of novas) {
    if (id === deDepois) continue;
    const pos = depois.resumo.get(id).fila.findIndex((a) => a.id === alunoId);
    if (pos >= 0) avisos.push(`${quem(eu)} entrou na fila de ${nomeLotacao.get(id)} (${pos + 1}º)`);
  }
  for (const id of saiu) {
    if (id === deAntes) continue;
    avisos.push(`${quem(eu)} saiu de ${nomeLotacao.get(id)}`);
  }
  if (!avisos.length && listaAntes.join() !== listaDepois.join()) avisos.push(`${quem(eu)} reordenou as escolhas`);

  // Efeito em cascata nos outros alunos.
  for (const a of depois.alunos) {
    if (a.id === alunoId) continue;
    const x = antes.alocacaoDe.get(a.id);
    const y = depois.alocacaoDe.get(a.id);
    if (x === y) continue;
    if (y !== undefined) avisos.push(`${quem(a)} assumiu a vaga em ${nomeLotacao.get(y)}`);
    else avisos.push(`${quem(a)} perdeu a vaga em ${nomeLotacao.get(x)} e foi para a fila`);
  }
  avisos.forEach(notificar);
}

// ---------- HTTP ----------
class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

function responder(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

async function lerCorpo(req) {
  let dados = '';
  for await (const parte of req) {
    dados += parte;
    if (dados.length > 10_000) throw new ErroHttp(413, 'Requisição muito grande.');
  }
  try {
    return dados ? JSON.parse(dados) : {};
  } catch {
    throw new ErroHttp(400, 'JSON inválido.');
  }
}

function exigirAluno(req) {
  const t = lerToken(req);
  if (!t || t.sujeito === 'admin') throw new ErroHttp(401, 'Sessão expirada. Entre novamente.');
  if (t.sujeito.startsWith('v')) {
    // Administração vendo como o aluno: só leitura.
    if (req.method !== 'GET') {
      throw new ErroHttp(403, 'Você está vendo como o candidato (administração): não é possível alterar nada.');
    }
    const id = Number(t.sujeito.slice(1));
    if (!db.prepare('SELECT 1 FROM alunos WHERE id = ?').get(id)) throw new ErroHttp(401, 'Sessão expirada.');
    return id;
  }
  const linha = db.prepare('SELECT versao_sessao, cpf_hash FROM alunos WHERE id = ?').get(Number(t.sujeito));
  // conta resetada pela administração: a sessão antiga deixa de valer
  if (!linha || !linha.cpf_hash || linha.versao_sessao !== t.versao) {
    throw new ErroHttp(401, 'Sessão expirada. Entre novamente.');
  }
  return Number(t.sujeito);
}

function exigirAdmin(req) {
  if (lerToken(req)?.sujeito !== 'admin') throw new ErroHttp(401, 'Sessão de administração expirada.');
}

const MSG_NAO_ENCONTRADO =
  'Aluno não encontrado. Confira o número de inscrição ou digite o nome completo, como está na lista oficial.';

function validarLista(ids) {
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) throw new ErroHttp(400, 'Lista inválida.');
  if (new Set(ids).size !== ids.length) throw new ErroHttp(400, 'Lotação repetida na lista.');
  const existentes = new Set(sqlLotacoes.all().map((l) => l.id));
  if (!ids.every((id) => existentes.has(id))) throw new ErroHttp(404, 'Lotação não encontrada.');
  if (ids.length > MAX_ESCOLHAS) throw new ErroHttp(409, MSG_LIMITE);
}
const MSG_LIMITE = `Você pode escolher até ${MAX_ESCOLHAS} lotações. Remova uma para escolher outra.`;

async function api(req, res, caminho) {
  const metodo = req.method;

  if (metodo === 'POST' && caminho === '/api/login') {
    const corpo = await lerCorpo(req);
    const identificador = corpo.identificador ?? corpo.matricula;
    const { cpf } = corpo;
    const chave = `${ipDe(req)}|${normalizarNome(identificador)}`;
    if (bloqueado(chave)) throw new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos.');
    const linha = acharAluno(identificador);
    if (!linha) {
      registrarFalha(chave);
      throw new ErroHttp(404, MSG_NAO_ENCONTRADO);
    }
    if (!linha.cpf_hash) {
      throw new ErroHttp(403, 'Você ainda não cadastrou sua senha. Clique em "Cadastrar senha".');
    }
    if (!conferirHash(soDigitos(cpf), linha.cpf_hash)) {
      registrarFalha(chave);
      throw new ErroHttp(401,
        'CPF incorreto. Se você cadastrou o CPF errado, peça à administração para resetar a sua conta.');
    }
    tentativas.delete(chave);
    notificar(`${quem(linha)} entrou no sistema`);
    return responder(res, 200, { token: emitirToken(linha.id, linha.versao_sessao), ...minhaSituacao(linha.id) });
  }

  // Cadastro de senha: o aluno (nº de inscrição ou nome completo) precisa existir e ainda não ter senha.
  // A senha é o CPF informado pelo próprio aluno (o sistema não conhece os CPFs).
  if (metodo === 'POST' && caminho === '/api/cadastrar-senha') {
    const corpo = await lerCorpo(req);
    const identificador = corpo.identificador ?? corpo.matricula;
    const { cpf } = corpo;
    const chave = `cadastro|${ipDe(req)}`;
    if (bloqueado(chave)) throw new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos.');
    const linha = acharAluno(identificador);
    if (!linha) {
      registrarFalha(chave);
      throw new ErroHttp(404, MSG_NAO_ENCONTRADO);
    }
    if (linha.cpf_hash) {
      throw new ErroHttp(409,
        'Este cadastro já tem senha. Se não foi você ou se errou o CPF, peça à administração para resetar a conta.');
    }
    if (!cpfValido(cpf)) throw new ErroHttp(400, 'CPF inválido. Confira os números.');
    db.prepare("UPDATE alunos SET cpf_hash = ?, cadastrado_em = datetime('now') WHERE id = ? AND cpf_hash IS NULL")
      .run(gerarHash(soDigitos(cpf)), linha.id);
    notificar(`${quem(linha)} cadastrou a senha`);
    return responder(res, 200, { primeiroNome: linha.nome.split(' ')[0], matricula: linha.matricula });
  }

  // ---------- administração ----------
  if (metodo === 'POST' && caminho === '/api/admin/login') {
    const { senha } = await lerCorpo(req);
    const chave = `admin|${ipDe(req)}`;
    if (bloqueado(chave)) throw new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos.');
    if (!conferirSenhaAdmin(senha)) {
      registrarFalha(chave);
      throw new ErroHttp(401, 'Senha incorreta.');
    }
    tentativas.delete(chave);
    return responder(res, 200, { token: emitirToken('admin') });
  }

  if (caminho.startsWith('/api/admin/')) {
    exigirAdmin(req);
    if (metodo === 'GET' && caminho === '/api/admin/alunos') return responder(res, 200, alunosParaAdmin());

    const ver = /^\/api\/admin\/alunos\/(\d+)\/ver-como$/.exec(caminho);
    if (metodo === 'POST' && ver) {
      const id = Number(ver[1]);
      if (!db.prepare('SELECT 1 FROM alunos WHERE id = ?').get(id)) throw new ErroHttp(404, 'Aluno não encontrado.');
      return responder(res, 200, { token: emitirToken(`v${id}`), ...minhaSituacao(id) });
    }

    const r = /^\/api\/admin\/alunos\/(\d+)\/(resetar-senha|limpar-escolhas|incluir-na-lista|tornar-observador)$/.exec(caminho);
    if (metodo === 'POST' && r) {
      const id = Number(r[1]);
      const alvo = db.prepare('SELECT situacao FROM alunos WHERE id = ?').get(id);
      if (!alvo) throw new ErroHttp(404, 'Aluno não encontrado.');
      if (r[2] === 'incluir-na-lista') {
        if (alvo.situacao !== 'observador') throw new ErroHttp(409, 'Este aluno já está na lista.');
        db.prepare("UPDATE alunos SET situacao = 'participante' WHERE id = ?").run(id);
        reclassificar();
      } else if (r[2] === 'tornar-observador') {
        if (alvo.situacao !== 'participante') throw new ErroHttp(409, 'Este aluno já é observador.');
        salvarLista(id, []);
        db.prepare(`UPDATE alunos SET situacao = 'observador', classificacao = NULL, ordem_geral = NULL
          WHERE id = ?`).run(id);
        reclassificar();
      } else if (r[2] === 'resetar-senha') {
        db.prepare(`UPDATE alunos SET cpf_hash = NULL, cadastrado_em = NULL,
          versao_sessao = versao_sessao + 1 WHERE id = ?`).run(id);
      } else {
        salvarLista(id, []);
      }
      return responder(res, 200, alunosParaAdmin());
    }
    throw new ErroHttp(404, 'Rota não encontrada.');
  }

  // Página pública: qualquer pessoa vê, sem login.
  if (metodo === 'GET' && caminho === '/api/publico/escolhidas') return responder(res, 200, lotacoesPublicas());

  const alunoId = exigirAluno(req);

  if (metodo !== 'GET' && caminho.startsWith('/api/escolhas')) {
    const { situacao: s } = db.prepare('SELECT situacao FROM alunos WHERE id = ?').get(alunoId);
    if (s === 'observador') {
      throw new ErroHttp(403, 'Você está como observador: pode acompanhar, mas não escolher lotação.');
    }
  }

  if (metodo === 'GET' && caminho === '/api/me') return responder(res, 200, minhaSituacao(alunoId));
  if (metodo === 'GET' && caminho === '/api/lotacoes') return responder(res, 200, lotacoesParaAluno(alunoId));
  if (metodo === 'GET' && caminho === '/api/lotacoes/escolhidas') return responder(res, 200, lotacoesEscolhidas());

  // Substitui a lista inteira (usado para reordenar).
  if (metodo === 'PUT' && caminho === '/api/escolhas') {
    const { lotacaoIds } = await lerCorpo(req);
    validarLista(lotacaoIds);
    mudarEAvisar(alunoId, () => salvarLista(alunoId, lotacaoIds));
    return responder(res, 200, minhaSituacao(alunoId));
  }

  // Escolhe uma lotação. Por padrão ela entra como a próxima opção (1ª, 2ª
  // ou 3ª); com comoPrimeira (pedido de troca) ela entra como 1ª opção.
  if (metodo === 'POST' && caminho === '/api/escolhas') {
    const { lotacaoId, comoPrimeira } = await lerCorpo(req);
    const est = estado();
    const lista = [...(est.preferencias.get(alunoId) ?? [])];
    if (lista.includes(lotacaoId)) throw new ErroHttp(409, 'Você já escolheu esta lotação.');
    if (lista.length >= MAX_ESCOLHAS) throw new ErroHttp(409, MSG_LIMITE);
    lista.splice(comoPrimeira ? 0 : lista.length, 0, lotacaoId);
    validarLista(lista);
    mudarEAvisar(alunoId, () => salvarLista(alunoId, lista));
    return responder(res, 200, minhaSituacao(alunoId));
  }

  const m = /^\/api\/escolhas\/(\d+)$/.exec(caminho);
  if (metodo === 'DELETE' && m) {
    const lotacaoId = Number(m[1]);
    mudarEAvisar(alunoId, (est) =>
      salvarLista(alunoId, (est.preferencias.get(alunoId) ?? []).filter((id) => id !== lotacaoId)));
    return responder(res, 200, minhaSituacao(alunoId));
  }

  throw new ErroHttp(404, 'Rota não encontrada.');
}

const tipos = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json'
};

async function estatico(res, caminho) {
  let arquivo = normalize(join(pastaFront, caminho));
  if (!arquivo.startsWith(pastaFront)) arquivo = join(pastaFront, 'index.html');
  try {
    if (!(await stat(arquivo)).isFile()) throw new Error();
  } catch {
    arquivo = join(pastaFront, 'index.html'); // rotas do Angular
  }
  try {
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': tipos[extname(arquivo)] ?? 'application/octet-stream' });
    res.end(conteudo);
  } catch {
    res.writeHead(404).end('Frontend não compilado. Rode "npm run build" ou use "npm start".');
  }
}

createServer(async (req, res) => {
  const caminho = new URL(req.url, 'http://localhost').pathname;
  try {
    if (caminho.startsWith('/api/')) await api(req, res, caminho);
    else await estatico(res, decodeURIComponent(caminho));
  } catch (e) {
    if (e instanceof ErroHttp) return responder(res, e.status, { erro: e.message });
    console.error(e);
    responder(res, 500, { erro: 'Erro interno.' });
  }
}).listen(PORTA, process.env.HOST, () => console.log(`API LotaFácil em http://localhost:${PORTA}`));
