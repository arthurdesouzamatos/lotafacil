/**
 * Regra de alocação (prioridade pela classificação com reserva de vagas).
 *
 * Cada aluno tem uma lista ordenada de lotações desejadas. Os alunos são
 * processados do 1º ao último colocado; cada um fica com a primeira lotação
 * da sua lista que ainda tem vaga. Quem não coube numa lotação que está
 * acima da sua atual na lista fica na FILA dela, ordenada pela classificação.
 *
 * Como tudo é recalculado a cada mudança, quando alguém desiste ou troca,
 * a vaga liberada vai automaticamente para o próximo da fila (em cascata).
 */
export function calcularAlocacao(alunos, lotacoes, preferencias) {
  const vagas = new Map(lotacoes.map((l) => [l.id, l.vagas]));
  const ocupantes = new Map(lotacoes.map((l) => [l.id, []]));
  const filas = new Map(lotacoes.map((l) => [l.id, []]));
  const alocacaoDe = new Map();

  const ordenados = [...alunos].sort((a, b) => a.classificacao - b.classificacao);

  for (const aluno of ordenados) {
    const lista = preferencias.get(aluno.id) ?? [];
    for (const lotacaoId of lista) {
      const ocup = ocupantes.get(lotacaoId);
      if (!ocup) continue;
      if (ocup.length < vagas.get(lotacaoId)) {
        ocup.push(aluno);
        alocacaoDe.set(aluno.id, lotacaoId);
        break;
      }
      // lotação cheia e o aluno a quer mais do que qualquer coisa abaixo: fila
      filas.get(lotacaoId).push(aluno);
    }
  }

  const resumo = new Map();
  for (const l of lotacoes) {
    const ocup = ocupantes.get(l.id);
    const cheia = ocup.length >= l.vagas;
    const ultimo = cheia && ocup.length > 0 ? ocup[ocup.length - 1] : null;
    resumo.set(l.id, {
      ocupantes: ocup,
      fila: filas.get(l.id),
      corte: ultimo ? { classificacao: ultimo.classificacao, soma: ultimo.soma } : null
    });
  }

  return { alocacaoDe, resumo };
}
