/**
 * Ordem classificatória com reserva de vagas (20% negros, 5% PcD), igual à
 * da "Relação da Nota Final e Reserva de Vagas":
 *  - posições de cota negro: 3ª, 8ª, 13ª, 18ª... (a cada 5, começando na 3ª)
 *  - posições de cota PcD: 5ª, 21ª, 41ª, 61ª...
 *  - nas demais (ampla concorrência) entra o melhor colocado restante, de
 *    qualquer segmento; numa vaga de cota sem cotista restante, também.
 * A ordem geral é pela soma das notas; empates pela nota do concurso e,
 * persistindo, pela ordem geral anterior (quem não tem fica depois).
 */
export const vagaNegro = (i) => i >= 3 && (i - 3) % 5 === 0;
export const vagaPcd = (i) => i === 5 || (i > 20 && (i - 1) % 20 === 0);

export function ordemGeral(alunos) {
  return [...alunos].sort(
    (a, b) =>
      b.soma - a.soma ||
      b.notaConcurso - a.notaConcurso ||
      (a.ordemGeral ?? Infinity) - (b.ordemGeral ?? Infinity)
  );
}

/** Devolve os alunos com `classificacao` e `ordemGeral` recalculadas. */
export function classificar(alunos) {
  const geral = ordemGeral(alunos);
  const posGeral = new Map(geral.map((a, i) => [a, i + 1]));
  const restantes = [...geral];
  const resultado = [];
  for (let i = 1; restantes.length > 0; i++) {
    const tipo = vagaNegro(i) ? 'NEGRO' : vagaPcd(i) ? 'PCD' : null;
    let idx = tipo ? restantes.findIndex((a) => a.tipoVaga === tipo) : 0;
    if (idx < 0) idx = 0;
    const [aluno] = restantes.splice(idx, 1);
    resultado.push({ ...aluno, classificacao: i, ordemGeral: posGeral.get(aluno) });
  }
  return resultado;
}

/**
 * Bloco do aluno na classificação final do curso (regulamento): primeiro os
 * aprovados sem recuperação (0), depois os aprovados com recuperação em 1, 2,
 * 3, 4 e 5 disciplinas. Quem tem prioridade mínima (não passou) vem por último.
 */
export const PRIORIDADE_MINIMA = 99;
export function blocoDe(a) {
  return a.prioridadeMinima ? PRIORIDADE_MINIMA : (a.recuperacoes ?? 0);
}

/**
 * Classificação por blocos (veja `blocoDe`). Cada bloco segue a regra de
 * `classificar`, pela soma e com reserva de vagas, e a numeração continua
 * de um bloco para o seguinte: ninguém passa à frente de um bloco anterior,
 * não importa a nota.
 */
export function classificarComPrioridade(alunos) {
  const blocos = [...new Set(alunos.map(blocoDe))].sort((a, b) => a - b);
  const resultado = [];
  for (const b of blocos) {
    const antes = resultado.length;
    for (const a of classificar(alunos.filter((x) => blocoDe(x) === b))) {
      resultado.push({ ...a, classificacao: a.classificacao + antes, ordemGeral: a.ordemGeral + antes });
    }
  }
  return resultado;
}

/** Posição que um aluno de fora teria se entrasse na lista atual. */
export function posicaoSimulada(participantes, aluno) {
  const marcado = { ...aluno, ordemGeral: null, __simulado: true };
  return classificarComPrioridade([...participantes, marcado]).find((a) => a.__simulado).classificacao;
}
