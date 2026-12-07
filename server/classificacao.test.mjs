import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classificar, classificarComPrioridade, posicaoSimulada } from './classificacao.mjs';

const ler = (f) => JSON.parse(readFileSync(new URL(`./data/${f}`, import.meta.url), 'utf8'));
const oficiais = ler('alunos.json');
const observadores = ler('observadores.json');

test('reproduz a ordem oficial com reserva de vagas (44 alunos)', () => {
  const embaralhados = [...oficiais].reverse().map(({ classificacao, ...a }) => a);
  const r = classificar(embaralhados);
  for (const o of oficiais) {
    const calc = r.find((a) => a.matricula === o.matricula);
    assert.equal(calc.classificacao, o.classificacao, `classificação de ${o.nome}`);
    assert.equal(calc.ordemGeral, o.ordemGeral, `ordem geral de ${o.nome}`);
  }
});

test('posição simulada dos observadores', () => {
  const pos = Object.fromEntries(observadores.map((o) => [o.nome.split(' ')[0] + o.matricula, posicaoSimulada(oficiais, o)]));
  // Henrique (111,90) empata com Caroline e Jurandir e fica depois deles: 40º
  assert.equal(pos['Henrique26863'], 40);
  // Jose Andre (negro, 106,00) fica entre Joelison (106,25) e Joao Paulo (105,40)
  assert.equal(pos['Jose874'], 44);
});

test('prioridade mínima: quem não passou fica atrás de todos os aprovados', () => {
  const aprovados = oficiais.map(({ classificacao, ...a }) => a);
  // nota altíssima, mas não passou
  const naoPassou = { nome: 'Nao Passou', matricula: 'x1', tipoVaga: 'AC', notaConcurso: 130, notaProvao: 6.9, soma: 136.9, prioridadeMinima: 1 };
  const naoPassouNegro = { nome: 'Nao Passou Negro', matricula: 'x2', tipoVaga: 'NEGRO', notaConcurso: 90, notaProvao: 5, soma: 95, prioridadeMinima: 1 };
  const r = classificarComPrioridade([naoPassouNegro, ...aprovados, naoPassou]);
  // os aprovados mantêm exatamente a ordem oficial
  for (const o of oficiais) assert.equal(r.find((a) => a.matricula === o.matricula).classificacao, o.classificacao);
  assert.equal(r.find((a) => a.matricula === 'x1').classificacao, 45);
  assert.equal(r.find((a) => a.matricula === 'x2').classificacao, 46);
  assert.deepEqual(r.map((a) => a.classificacao), Array.from({ length: 46 }, (_, i) => i + 1));
});
