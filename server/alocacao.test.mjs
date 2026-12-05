import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularAlocacao } from './alocacao.mjs';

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
