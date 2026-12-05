import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const dataDir = join(aqui, 'data');
const dbPath = process.env.LOTAFACIL_DB ?? join(dataDir, 'lotafacil.db');

mkdirSync(dirname(dbPath), { recursive: true });
export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

// Versão do esquema.
//  < 2: só dados de teste, recriado do zero.
//    2 → 3: alunos ganham "situacao" (participante/observador); preserva tudo.
const VERSAO_ESQUEMA = 3;
const versaoAtual = db.prepare('PRAGMA user_version').get().user_version;
if (versaoAtual < 2) {
  db.exec(`DROP TABLE IF EXISTS preferencias; DROP TABLE IF EXISTS alunos;
           DROP TABLE IF EXISTS lotacoes; DROP TABLE IF EXISTS config;`);
} else if (versaoAtual === 2) {
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec(`BEGIN;
    CREATE TABLE alunos_novo (
      id INTEGER PRIMARY KEY,
      situacao TEXT NOT NULL DEFAULT 'participante' CHECK (situacao IN ('participante', 'observador')),
      classificacao INTEGER UNIQUE,
      ordem_geral INTEGER,
      tipo_vaga TEXT NOT NULL, nome TEXT NOT NULL,
      nota_concurso REAL NOT NULL, nota_provao REAL NOT NULL, soma REAL NOT NULL,
      matricula TEXT NOT NULL UNIQUE, cpf_hash TEXT, cadastrado_em TEXT,
      versao_sessao INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO alunos_novo (id, classificacao, ordem_geral, tipo_vaga, nome, nota_concurso, nota_provao,
      soma, matricula, cpf_hash, cadastrado_em, versao_sessao)
      SELECT id, classificacao, ordem_geral, tipo_vaga, nome, nota_concurso, nota_provao,
      soma, matricula, cpf_hash, cadastrado_em, versao_sessao FROM alunos;
    DROP TABLE alunos;
    ALTER TABLE alunos_novo RENAME TO alunos;
    COMMIT;`);
  db.exec('PRAGMA foreign_keys = ON');
}
db.exec(`PRAGMA user_version = ${VERSAO_ESQUEMA}`);

db.exec(`
  CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS alunos (
    id INTEGER PRIMARY KEY,
    -- observador: entra para acompanhar, não escolhe lotação e não tem classificação
    situacao TEXT NOT NULL DEFAULT 'participante' CHECK (situacao IN ('participante', 'observador')),
    classificacao INTEGER UNIQUE,
    ordem_geral INTEGER,
    tipo_vaga TEXT NOT NULL,
    nome TEXT NOT NULL,
    nota_concurso REAL NOT NULL,
    nota_provao REAL NOT NULL,
    soma REAL NOT NULL,
    matricula TEXT NOT NULL UNIQUE,
    -- NULL até o aluno cadastrar a senha (o CPF). O admin pode zerar.
    cpf_hash TEXT,
    cadastrado_em TEXT,
    -- Muda a cada reset: invalida as sessões abertas com a senha antiga.
    versao_sessao INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS lotacoes (
    id INTEGER PRIMARY KEY,
    unidade TEXT NOT NULL UNIQUE,
    departamento TEXT NOT NULL,
    ofertadas INTEGER NOT NULL,
    preenchidas INTEGER NOT NULL,
    vagas INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS preferencias (
    aluno_id INTEGER NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
    lotacao_id INTEGER NOT NULL REFERENCES lotacoes(id) ON DELETE CASCADE,
    ordem INTEGER NOT NULL,
    criado_em TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (aluno_id, lotacao_id)
  );
`);

export const soDigitos = (s) => String(s ?? '').replace(/\D/g, '');

/** Nome para comparação: sem acentos, minúsculo e com um espaço só entre as palavras. */
export const normalizarNome = (s) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Encontra o aluno pelo nº de inscrição (só números) ou pelo nome completo
 * (sem diferenciar acentos nem maiúsculas). Devolve a linha do banco ou undefined.
 */
export function acharAluno(identificador) {
  const texto = String(identificador ?? '').trim();
  if (!texto) return undefined;
  if (/^[\d.\-\s]+$/.test(texto)) {
    return db.prepare('SELECT * FROM alunos WHERE matricula = ?').get(soDigitos(texto));
  }
  const nome = normalizarNome(texto);
  const achados = db.prepare('SELECT * FROM alunos').all().filter((a) => normalizarNome(a.nome) === nome);
  return achados.length === 1 ? achados[0] : undefined;
}

/** Confere os dígitos verificadores do CPF. */
export function cpfValido(cpf) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(d[n])) return false;
  }
  return true;
}

export function gerarHash(texto) {
  const salt = randomBytes(16);
  const hash = scryptSync(texto, salt, 32);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function conferirHash(texto, armazenado) {
  const [saltHex, hashHex] = armazenado.split(':');
  const esperado = Buffer.from(hashHex, 'hex');
  const obtido = scryptSync(texto, Buffer.from(saltHex, 'hex'), 32);
  return timingSafeEqual(esperado, obtido);
}

function lerConfig(chave) {
  return db.prepare('SELECT valor FROM config WHERE chave = ?').get(chave)?.valor;
}
function gravarConfig(chave, valor) {
  db.prepare('INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor')
    .run(chave, valor);
}

export function segredo() {
  let s = lerConfig('segredo');
  if (!s) gravarConfig('segredo', (s = randomBytes(32).toString('hex')));
  return s;
}

/**
 * Senha da administração. Vem da variável LOTAFACIL_ADMIN_SENHA; sem ela,
 * uma senha aleatória é gerada na primeira execução e mostrada uma vez no console.
 */
export function prepararSenhaAdmin() {
  const doAmbiente = process.env.LOTAFACIL_ADMIN_SENHA;
  if (doAmbiente) return gravarConfig('admin_hash', gerarHash(doAmbiente));
  if (lerConfig('admin_hash')) return;
  const gerada = randomBytes(9).toString('base64url');
  gravarConfig('admin_hash', gerarHash(gerada));
  console.log(`\n[admin] Senha da administração gerada: ${gerada}`);
  console.log('[admin] Anote agora: ela não será mostrada de novo. Para trocar, use LOTAFACIL_ADMIN_SENHA.\n');
}

export function conferirSenhaAdmin(senha) {
  const hash = lerConfig('admin_hash');
  return Boolean(hash && senha && conferirHash(String(senha), hash));
}

export function popularSeVazio() {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM alunos').get();
  if (n > 0) return;

  const alunos = JSON.parse(readFileSync(join(dataDir, 'alunos.json'), 'utf8'));
  const lotacoes = JSON.parse(readFileSync(join(dataDir, 'lotacoes.json'), 'utf8'));

  const insAluno = db.prepare(`INSERT INTO alunos
    (classificacao, ordem_geral, tipo_vaga, nome, nota_concurso, nota_provao, soma, matricula)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const insLotacao = db.prepare(`INSERT INTO lotacoes
    (unidade, departamento, ofertadas, preenchidas, vagas) VALUES (?, ?, ?, ?, ?)`);

  db.exec('BEGIN');
  try {
    for (const a of alunos) {
      insAluno.run(a.classificacao, a.ordemGeral, a.tipoVaga, a.nome, a.notaConcurso,
        a.notaProvao, a.soma, String(a.matricula));
    }
    for (const l of lotacoes) {
      insLotacao.run(l.unidade, l.departamento, l.ofertadas, l.preenchidas, l.vagas);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  console.log(`[seed] ${alunos.length} alunos e ${lotacoes.length} lotações carregados.`);
}

/** Inclui os observadores de data/observadores.json que ainda não estão no banco. */
export function garantirObservadores() {
  const observadores = JSON.parse(readFileSync(join(dataDir, 'observadores.json'), 'utf8'));
  const ins = db.prepare(`INSERT OR IGNORE INTO alunos
    (situacao, tipo_vaga, nome, nota_concurso, nota_provao, soma, matricula)
    VALUES ('observador', ?, ?, ?, ?, ?, ?)`);
  let novos = 0;
  for (const o of observadores) {
    novos += Number(ins.run(o.tipoVaga, o.nome, o.notaConcurso, o.notaProvao, o.soma, String(o.matricula)).changes);
  }
  if (novos) console.log(`[seed] ${novos} observadores incluídos.`);
}
