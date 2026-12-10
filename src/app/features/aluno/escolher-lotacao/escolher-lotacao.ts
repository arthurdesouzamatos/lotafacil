import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lotacao } from '../../../core/services/lotacao';
import { Aluno } from '../../../core/services/aluno';
import { Auth } from '../../../core/services/auth';
import { LotacaoModel } from '../../../core/models/lotacao.model';
import { mensagemDeErro, textoDesistencia } from '../../../core/auth-http';
import { AcaoLotacao, TabelaLotacoes } from '../../../shared/tabela-lotacoes/tabela-lotacoes';

@Component({
  selector: 'app-escolher-lotacao',
  imports: [TabelaLotacoes, RouterLink],
  templateUrl: './escolher-lotacao.html',
  styleUrl: './escolher-lotacao.css'
})
export class EscolherLotacao implements OnInit {
  private lotacaoService = inject(Lotacao);
  protected alunoService = inject(Aluno);

  readonly lotacoes = signal<LotacaoModel[]>([]);
  readonly carregando = signal(true);
  readonly ocupado = signal(false);
  private auth = inject(Auth);
  /** Também bloqueia quando a administração só está vendo como o candidato. */
  readonly bloqueado = computed(() => this.ocupado() || this.auth.visualizando() !== null);
  readonly mensagem = signal('');
  readonly erro = signal('');
  /** Aqui a escolha entra como próxima opção; na troca, como 1ª opção. */
  protected comoPrimeira = false;

  ngOnInit(): void {
    this.alunoService.carregar().subscribe({ error: (e) => this.erro.set(mensagemDeErro(e)) });
    this.atualizar();
  }

  atualizar(): void {
    this.lotacaoService.listar().subscribe({
      next: (l) => {
        this.lotacoes.set(l);
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }

  executar({ tipo, lotacao }: AcaoLotacao): void {
    const atual = this.alunoService.situacao()?.lotacaoAtual;
    if (tipo === 'escolher' && this.comoPrimeira && atual && !lotacao.minhaSituacao?.posicaoFilaSeEscolher) {
      if (!confirm(`Você vai trocar ${atual.unidade} por ${lotacao.unidade} e liberar a sua vaga atual. Confirmar?`)) return;
    }
    if (tipo === 'desistir' && !confirm(textoDesistencia(lotacao.unidade))) return;

    this.ocupado.set(true);
    this.mensagem.set('');
    this.erro.set('');
    const req =
      tipo === 'escolher'
        ? this.alunoService.escolher(lotacao.id, this.comoPrimeira)
        : tipo === 'desistir'
          ? this.alunoService.desistir()
          : this.alunoService.remover(lotacao.id);

    req.subscribe({
      next: (s) => {
        const e = s.escolhas.find((x) => x.lotacao.id === lotacao.id);
        if (tipo === 'desistir') this.mensagem.set(`Você desistiu de ${lotacao.unidade}. Escolha uma nova lotação quando quiser.`);
        else if (tipo === 'remover') this.mensagem.set(`Você saiu de ${lotacao.unidade}.`);
        else if (e?.status === 'alocado') this.mensagem.set(`Pronto! ${lotacao.unidade} agora é a sua lotação.`);
        else if (e?.status === 'fila') this.mensagem.set(`Você entrou na fila de ${lotacao.unidade} em ${e.posicaoFila}º lugar.`);
        else if (e?.status === 'cheia')
          this.mensagem.set(`${lotacao.unidade} é a sua ${e.ordem}ª opção. Ela está cheia agora (só a 1ª opção tem fila).`);
        else if (e?.status === 'reserva')
          this.mensagem.set(`${lotacao.unidade} é a sua ${e.ordem}ª opção: vale se você perder as opções acima dela.`);
        this.ocupado.set(false);
        this.atualizar();
      },
      error: (err) => {
        this.ocupado.set(false);
        this.erro.set(mensagemDeErro(err));
        this.atualizar();
      }
    });
  }
}
