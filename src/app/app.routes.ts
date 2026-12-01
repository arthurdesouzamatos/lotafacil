import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { Login } from './features/login/login';
import { Painel } from './features/aluno/painel/painel';
import { EscolherLotacao } from './features/aluno/escolher-lotacao/escolher-lotacao';
import { Resultado } from './features/aluno/resultado/resultado';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'login', component: Login },

  {
    path: 'aluno',
    children: [
      { path: '', component: Painel },
      { path: 'escolher', component: EscolherLotacao },
      { path: 'resultado', component: Resultado }
    ]
  },

  { path: '**', redirectTo: '' }
];