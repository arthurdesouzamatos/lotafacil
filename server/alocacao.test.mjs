import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { calcularAlocacao, MAX_ESCOLHAS } from './alocacao.mjs';

const alunos = [1, 2, 3, 4].map((c) => ({ id: c * 10, classificacao: c, soma: 120 - c }));
const lotacoes = [
  { id: 1, vagas: 1 },
  { id: 2, vagas: 2 }
];

test('melhor classificado fica com a vaga; o outro vai para a fila', () => {
  const prefs = new Map([[20, [1]], [10, [1]]]);
  const { alocacaoDe, resumo } = calcularAlocacao(alunos, lotacoes, prefs);
  assert.equal(alocacaoDe.get(10), 1);
  assert.equal(alocacaoDe.has(20), false);
  assert.deepEqual(resumo.get(1).fila.map((a) => a.id), [20]);
  assert.deepEqual(resumo.get(1).corte, { classificacao: 1, soma: 119 });
});

test('quem está na fila e tem lotação reserva fica alocado na reserva', () => {
  const prefs = new Map([[10, [1]], [20, [1, 2]]]);
  const { alocacaoDe, resumo } = calcularAlocacao(alunos, lotacoes, prefs);
  assert.equal(alocacaoDe.get(20), 2);
  assert.deepEqual(resumo.get(1).fila.map((a) => a.id), [20]);
  assert.equal(resumo.get(2).corte, null); // ainda tem vaga
});

test('desistência libera a vaga em cascata para a fila', () => {
  // 1º sai da lotação 1 -> 2º sobe da lotação 2 para a 1 -> 4º entra na 2
  const prefs = new Map([[10, []], [20, [1, 2]], [30, [2]], [40, [2]]]);
  const { alocacaoDe, resumo } = calcularAlocacao(alunos, lotacoes, prefs);
  assert.equal(alocacaoDe.get(20), 1);
  assert.equal(alocacaoDe.get(30), 2);
  assert.equal(alocacaoDe.get(40), 2);
  assert.equal(resumo.get(1).fila.length, 0);
});

test('lotação abaixo da atual na lista não gera fila', () => {
  const prefs = new Map([[10, [2]], [20, [2]], [30, [1, 2]]]);
  const { resumo, alocacaoDe } = calcularAlocacao(alunos, lotacoes, prefs);
  assert.equal(alocacaoDe.get(30), 1);
  assert.equal(resumo.get(2).fila.length, 0);
});

// ---------- regra das 3 opções: fila só na 1ª opção ----------
describe('3 opções, fila só na 1ª', () => {
  const A = 1, B = 2, C = 3;
  const tres = [{ id: A, vagas: 1 }, { id: B, vagas: 1 }, { id: C, vagas: 1 }];
  // 1º, 2º e Ana (3ª colocada)
  const pessoas = [1, 2, 3].map((c) => ({ id: c * 10, classificacao: c, soma: 120 - c }));
  const ANA = 30;
  const rodar = (prefs) => calcularAlocacao(pessoas, tres, new Map(prefs));
  const fila = (r, l) => r.resumo.get(l).fila.map((a) => a.id);

  test('na fila da 1ª opção e, ao mesmo tempo, dentro da vaga da 2ª', () => {
    const r = rodar([[10, [A]], [ANA, [A, B, C]]]);
    assert.equal(r.alocacaoDe.get(ANA), B);
    assert.deepEqual(fila(r, A), [ANA]);
  });

  test('perdeu a vaga da 2ª: vai para a 3ª e NÃO entra na fila da 2ª', () => {
    const r = rodar([[10, [A]], [20, [B]], [ANA, [A, B, C]]]);
    assert.equal(r.alocacaoDe.get(ANA), C);
    assert.deepEqual(fila(r, A), [ANA]);
    assert.deepEqual(fila(r, B), []);
  });

  test('surgiu vaga na 1ª opção: volta para a 1ª e libera a 3ª', () => {
    const r = rodar([[10, []], [20, [B]], [ANA, [A, B, C]]]);
    assert.equal(r.alocacaoDe.get(ANA), A);
    assert.deepEqual(fila(r, A), []);
    assert.equal(r.resumo.get(C).ocupantes.length, 0);
  });

  test('a vaga da 2ª reabriu: volta para a 2ª pela classificação', () => {
    const r = rodar([[10, [A]], [20, []], [ANA, [A, B, C]]]);
    assert.equal(r.alocacaoDe.get(ANA), B);
  });

  test('2ª e 3ª cheias: fica sem lotação, só na fila da 1ª', () => {
    const r = rodar([[10, [A]], [20, [B, C]], [ANA, [A, B]]]);
    // 20 ficou com B; C livre, mas Ana não escolheu C
    assert.equal(r.alocacaoDe.has(ANA), false);
    assert.deepEqual(fila(r, A), [ANA]);
    assert.deepEqual(fila(r, B), []);
  });

  test('a fila da 1ª opção segue a classificação', () => {
    const quatro = [...pessoas, { id: 40, classificacao: 4, soma: 100 }];
    const r = calcularAlocacao(quatro, tres, new Map([[10, [A]], [40, [A, C]], [ANA, [A, B]]]));
    assert.deepEqual(fila(r, A), [ANA, 40]);
  });

  test('limite de 3 opções', () => {
    assert.equal(MAX_ESCOLHAS, 3);
  });
});
