import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { Login } from './features/login/login';
import { CadastrarSenha } from './features/cadastrar-senha/cadastrar-senha';
import { Painel } from './features/aluno/painel/painel';
import { EscolherLotacao } from './features/aluno/escolher-lotacao/escolher-lotacao';
import { TrocarLotacao } from './features/aluno/trocar-lotacao/trocar-lotacao';
import { LotacoesEscolhidas } from './features/aluno/lotacoes-escolhidas/lotacoes-escolhidas';
import { Painel as AdminPainel } from './features/admin/painel/painel';
import { Alunos as AdminAlunos } from './features/admin/alunos/alunos';
import { Publico } from './features/publico/publico';
import { adminGuard, authGuard } from './core/auth-http';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'login', component: Login },
  { path: 'cadastrar-senha', component: CadastrarSenha },
  { path: 'publico', component: Publico },

  {
    path: 'aluno',
    canActivate: [authGuard],
    children: [
      { path: '', component: Painel },
      { path: 'lotacoes', component: EscolherLotacao },
      { path: 'escolhidas', component: LotacoesEscolhidas },
      { path: 'trocar', component: TrocarLotacao }
    ]
  },

  { path: 'admin', component: AdminPainel },
  { path: 'admin/alunos', component: AdminAlunos, canActivate: [adminGuard] },

  { path: '**', redirectTo: '' }
];
