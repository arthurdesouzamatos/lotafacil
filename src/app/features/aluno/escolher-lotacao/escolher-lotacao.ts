import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Lotacao } from '../../../core/services/lotacao';
import { Escolha } from '../../../core/services/escolha';
import { LotacaoModel } from '../../../core/models/lotacao.model';
import { EscolhaModel } from '../../../core/models/escolha.model';

@Component({
  selector: 'app-escolher-lotacao',
  imports: [FormsModule],
  templateUrl: './escolher-lotacao.html',
  styleUrl: './escolher-lotacao.css'
})
export class EscolherLotacao implements OnInit {
  private lotacaoService = inject(Lotacao);
  private escolhaService = inject(Escolha);

  lotacoes: LotacaoModel[] = [];
  primeiraOpcao = '';
  segundaOpcao = '';
  terceiraOpcao = '';
  carregando = false;
  mensagem = '';

  ngOnInit(): void {
    this.lotacaoService.listar().subscribe({
      next: (dados) => (this.lotacoes = dados),
      error: () => {
        this.mensagem = 'API indisponível. Exibindo dados de teste.';
        this.lotacoes = [
          { id: 1, nome: 'Delegacia Central', municipio: 'Fortaleza', vagas: 10, vagasRestantes: 10 },
          { id: 2, nome: 'Delegacia Regional', municipio: 'Caucaia', vagas: 5, vagasRestantes: 5 },
          { id: 3, nome: 'Delegacia Regional', municipio: 'Sobral', vagas: 4, vagasRestantes: 4 }
        ];
      }
    });
  }

  salvar(): void {
    if (!this.primeiraOpcao) {
      this.mensagem = 'Escolha pelo menos a primeira opção.';
      return;
    }

    const opcoes = [this.primeiraOpcao, this.segundaOpcao, this.terceiraOpcao]
      .filter((o) => o !== '');

    if (new Set(opcoes).size !== opcoes.length) {
      this.mensagem = 'Não repita a mesma lotação em opções diferentes.';
      return;
    }

    const escolhas: EscolhaModel[] = opcoes.map((id, i) => ({
      lotacaoId: Number(id),
      ordemPreferencia: i + 1
    }));

    this.carregando = true;
    this.escolhaService.salvar(escolhas).subscribe({
      next: () => {
        this.carregando = false;
        this.mensagem = 'Escolhas salvas com sucesso!';
      },
      error: () => {
        this.carregando = false;
        this.mensagem = 'Erro ao salvar as escolhas.';
      }
    });
  }
}