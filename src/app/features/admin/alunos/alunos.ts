import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { formatarSoma, mensagemDeErro } from '../../../core/auth-http';

interface AlunoAdmin {
  id: number;
  situacao: 'participante' | 'observador';
  classificacao: number | null;
  posicaoSimulada: number | null;
  notaConcurso: number;
  notaProvao: number;
  soma: number;
  nome: string;
  matricula: string;
  tipoVaga: string;
  turma: string | null;
  prioridadeMinima: boolean;
  recuperacoes: number;
  cadastrado: boolean;
  cadastradoEm: string | null;
  lotacaoAtual: string | null;
  totalEscolhas: number;
}

/** Lista de alunos da administração: resetar senha e limpar escolhas. */
@Component({
  imports: [FormsModule],
  selector: 'app-alunos',
  styleUrl: './alunos.css',
  templateUrl: './alunos.html',
})
export class Alunos implements OnInit {
  private http = inject(HttpClient);
  private auth = inject(Auth);
  private router = inject(Router);

  readonly formatarSoma = formatarSoma;
  readonly alunos = signal<AlunoAdmin[]>([]);
  readonly busca = signal('');
  readonly ocupado = signal(false);
  readonly mensagem = signal('');
  readonly erro = signal('');

  readonly filtrados = computed(() => {
    const termo = normalizar(this.busca());
    return this.alunos().filter((a) => !termo || normalizar(a.nome).includes(termo) || a.matricula.includes(termo));
  });
  readonly totalCadastrados = computed(() => this.alunos().filter((a) => a.cadastrado).length);
  readonly totalObservadores = computed(() => this.alunos().filter((a) => a.situacao === 'observador').length);

  ngOnInit(): void {
    this.http.get<AlunoAdmin[]>('/api/admin/alunos').subscribe({
      next: (l) => this.alunos.set(l),
      error: (e) => this.erro.set(mensagemDeErro(e))
    });
  }

  resetarSenha(a: AlunoAdmin): void {
    const texto =
      `Resetar a senha de ${a.nome} (inscrição ${a.matricula})?\n\n` +
      'A pessoa sai do sistema e precisa cadastrar o CPF de novo. As escolhas de lotação são mantidas.';
    if (!confirm(texto)) return;
    this.executar(a, 'resetar-senha', `Senha de ${a.nome} resetada. Avise para cadastrar de novo.`);
  }

  limparEscolhas(a: AlunoAdmin): void {
    const texto =
      `Apagar todas as escolhas de ${a.nome}?\n\n` +
      'A pessoa perde a lotação atual e as filas. Use só se as escolhas foram feitas por outra pessoa.';
    if (!confirm(texto)) return;
    this.executar(a, 'limpar-escolhas', `Escolhas de ${a.nome} apagadas.`);
  }

  incluirNaLista(a: AlunoAdmin): void {
    const texto =
      `Incluir ${a.nome} na lista de escolha?\n\n` +
      `A pessoa entra como ${a.posicaoSimulada}º e todos daí para baixo descem uma posição. ` +
      'Isso pode tirar alguém da lotação atual (vai para a fila). Faça isso só com a situação confirmada.';
    if (!confirm(texto)) return;
    this.executar(a, 'incluir-na-lista', `${a.nome} incluído(a) na lista. A classificação foi recalculada.`);
  }

  tornarObservador(a: AlunoAdmin): void {
    const texto =
      `Mover ${a.nome} para observador?\n\n` +
      'A pessoa perde a lotação e as escolhas, sai da ordem de escolha e quem estava abaixo sobe uma posição.';
    if (!confirm(texto)) return;
    this.executar(a, 'tornar-observador', `${a.nome} agora é observador(a). A classificação foi recalculada.`);
  }

  /** Abre as páginas do candidato como ele as vê (só leitura). */
  verComo(a: AlunoAdmin): void {
    this.ocupado.set(true);
    this.auth.verComo(a.id).subscribe({
      next: () => this.router.navigate(['/aluno']),
      error: (e) => {
        this.ocupado.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }

  sair(): void {
    this.auth.logoutAdmin();
    this.router.navigate(['/admin']);
  }

  private executar(a: AlunoAdmin, acao: string, sucesso: string): void {
    this.ocupado.set(true);
    this.mensagem.set('');
    this.erro.set('');
    this.http.post<AlunoAdmin[]>(`/api/admin/alunos/${a.id}/${acao}`, {}).subscribe({
      next: (l) => {
        this.alunos.set(l);
        this.ocupado.set(false);
        this.mensagem.set(sucesso);
      },
      error: (e) => {
        this.ocupado.set(false);
        this.erro.set(mensagemDeErro(e));
      }
    });
  }
}

function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
