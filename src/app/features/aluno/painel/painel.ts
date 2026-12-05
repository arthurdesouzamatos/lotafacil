import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Aluno } from '../../../core/services/aluno';
import { Auth } from '../../../core/services/auth';
import { EscolhaModel } from '../../../core/models/escolha.model';
import { formatarSoma, mensagemDeErro, textoDesistencia } from '../../../core/auth-http';

@Component({
  selector: 'app-painel',
  imports: [RouterLink],
  templateUrl: './painel.html',
  styleUrl: './painel.css'
})
export class Painel implements OnInit {
  protected alunoService = inject(Aluno);
  readonly ocupado = signal(false);
  /** Também bloqueia quando a administração só está vendo como o candidato. */
  private auth = inject(Auth);
  readonly bloqueado = computed(() => this.ocupado() || this.auth.visualizando() !== null);
  readonly erro = signal('');
  readonly formatarSoma = formatarSoma;

  ngOnInit(): void {
    this.alunoService.carregar().subscribe({ error: (e) => this.erro.set(mensagemDeErro(e)) });
  }

  mover(indice: number, delta: number): void {
    const ids = this.alunoService.situacao()!.escolhas.map((e) => e.lotacao.id);
    const destino = indice + delta;
    if (destino < 0 || destino >= ids.length) return;
    [ids[indice], ids[destino]] = [ids[destino], ids[indice]];
    this.rodar(this.alunoService.reordenar(ids));
  }

  remover(e: EscolhaModel): void {
    if (e.status === 'alocado') {
      if (!confirm(textoDesistencia(e.lotacao.unidade))) return;
      this.rodar(this.alunoService.desistir());
      return;
    }
    if (!confirm(`Remover ${e.lotacao.unidade} da sua lista?`)) return;
    this.rodar(this.alunoService.remover(e.lotacao.id));
  }

  private rodar(req: ReturnType<Aluno['carregar']>): void {
    this.ocupado.set(true);
    this.erro.set('');
    req.subscribe({
      next: () => this.ocupado.set(false),
      error: (e) => {
        this.ocupado.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }
}
