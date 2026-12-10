import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EscolherLotacao } from '../escolher-lotacao/escolher-lotacao';
import { TabelaLotacoes } from '../../../shared/tabela-lotacoes/tabela-lotacoes';

/** Para quem já tem lotação: pedidos de troca são filas para lotações preferidas à atual. */
@Component({
  selector: 'app-trocar-lotacao',
  imports: [TabelaLotacoes, RouterLink],
  templateUrl: './trocar-lotacao.html'
})
export class TrocarLotacao extends EscolherLotacao {
  /** Pedido de troca: a lotação entra como 1ª opção. */
  protected override comoPrimeira = true;

  readonly pedidos = computed(
    () => this.alunoService.situacao()?.escolhas.filter((e) => e.status === 'fila') ?? []
  );

  readonly outras = computed(() => {
    const atualId = this.alunoService.situacao()?.lotacaoAtual?.id;
    return this.lotacoes().filter((l) => l.id !== atualId);
  });
}
