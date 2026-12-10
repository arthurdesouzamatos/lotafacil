/**
 * Regra de alocação (prioridade pela classificação com reserva de vagas).
 *
 * Cada aluno escolhe até 3 lotações, em ordem de preferência. Os alunos são
 * processados do 1º ao último colocado; cada um fica com a primeira lotação
 * da sua lista que ainda tem vaga.
 *
 * Só a 1ª opção tem FILA: quem não coube nela fica na fila dela (ordenada pela
 * classificação) e, ao mesmo tempo, dentro da vaga da 2ª opção, ou da 3ª, se a
 * 2ª estiver cheia. Na 2ª e na 3ª opção não há fila: quem perde a vaga numa
 * delas desce para a seguinte.
 *
 * Como tudo é recalculado a cada mudança, quando alguém desiste ou troca,
 * a vaga liberada vai automaticamente para o próximo da fila (em cascata).
 */
/** Quantas lotações cada pessoa pode escolher. */
export const MAX_ESCOLHAS = 3;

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
      // 1ª opção cheia: entra na fila dela e tenta a próxima opção
      if (lotacaoId === lista[0]) filas.get(lotacaoId).push(aluno);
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
