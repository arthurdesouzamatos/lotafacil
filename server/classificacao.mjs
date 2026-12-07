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
 * Classificação em dois blocos: primeiro os aprovados; depois quem tem
 * prioridade mínima (não passou), que fica atrás de todos os aprovados não
 * importa a nota. Cada bloco segue a regra de `classificar`, com reserva de
 * vagas, e o segundo continua a numeração do primeiro.
 */
export function classificarComPrioridade(alunos) {
  const normais = classificar(alunos.filter((a) => !a.prioridadeMinima));
  const minimos = classificar(alunos.filter((a) => a.prioridadeMinima)).map((a) => ({
    ...a,
    classificacao: a.classificacao + normais.length,
    ordemGeral: a.ordemGeral + normais.length
  }));
  return [...normais, ...minimos];
}

/** Posição que um aluno de fora teria se entrasse na lista atual. */
export function posicaoSimulada(participantes, aluno) {
  const marcado = { ...aluno, ordemGeral: null, __simulado: true };
  return classificarComPrioridade([...participantes, marcado]).find((a) => a.__simulado).classificacao;
}
