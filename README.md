# LotaFácil

App para os alunos do curso de formação (OIP/PCCE 2026) escolherem a lotação pela ordem de classificação.

## Como rodar (desenvolvimento)

Em dois terminais:

```bash
npm run api     # API + banco SQLite em http://localhost:3000
npm start       # Angular em http://localhost:4200 (redireciona /api para a API)
```

Em produção: `npm run build` e depois `npm run serve` (a API também serve o site compilado na porta 3000).

Requer Node 24 ou mais recente (usa o `node:sqlite` embutido, sem dependências no backend).

## Colocar na internet a partir deste computador

Dê dois cliques em **`iniciar-online.bat`**. O script:

1. faz backup do banco em `server/data/backups/` (guarda os 30 mais recentes);
2. compila o site;
3. sobe a API aceitando só conexões deste computador, mais um **túnel da Cloudflare** que cria um endereço público `https://….trycloudflare.com`;
4. mostra o link (também salvo em `link-atual.txt`) e impede o computador de dormir;
5. reinicia a API ou o túnel se algum cair.

Deixe a janela aberta; para parar, feche-a. **O link muda a cada reinício** (é o túnel gratuito, sem conta). Para ter um link fixo, é preciso uma conta na Cloudflare com domínio próprio, ou na ngrok.
Requer o `cloudflared` (`winget install Cloudflare.cloudflared`). Os logs ficam em `server/data/logs/`.

**Notificações:** o notebook mostra uma notificação do Windows quando alguém entra, cadastra a senha, escolhe, troca, desiste ou entra na fila de uma lotação. Também avisa quem foi afetado em cascata, ou seja, quem assumiu uma vaga liberada ou perdeu a vaga e foi para a fila. Avisos que chegam juntos viram uma notificação só. Todos os eventos ficam também em `server/data/logs/api.log`, nas linhas `[evento]`. Para desligar as notificações, defina `LOTAFACIL_NOTIFICAR=0`. Para acompanhar os avisos ao vivo numa janela, dê dois cliques em `ver-notificacoes.bat`.

**Em outro computador** (ex.: um notebook): copie a pasta do projeto, sem `node_modules` nem `dist`, e rode uma vez o **`preparar-computador.bat`**. Ele instala o Node e o `cloudflared` se faltarem, instala as dependências, compila o site e, se você aceitar, faz o notebook continuar ligado com a tampa fechada quando estiver na tomada. Depois é só usar o `iniciar-online.bat`.

## Dados e acesso

- `server/data/alunos.json`: os 44 aprovados, na classificação final com reserva de vagas (20% negros, 5% PcD). A `matricula` é o nº de inscrição ("Pedido") do Comunicado nº 335/2026-CEV/UECE.
- `server/data/lotacoes.json`: vagas remanescentes da 3ª convocação (`vagas` = vagas restantes).
- O banco (`server/data/lotafacil.db`) é criado e preenchido na primeira execução. Para recomeçar do zero, apague o `.db`.

**Senha = CPF informado pelo próprio aluno.** O sistema não tem os CPFs: em "Cadastrar senha", o aluno informa a matrícula e o CPF (duas vezes, com validação dos dígitos), e esse CPF passa a ser a senha. O CPF fica guardado só como hash (scrypt). Cada matrícula só pode ser cadastrada uma vez.

**Administração** em `/admin`: mostra quem já cadastrou a senha, **reseta a senha** de quem errou o CPF (a pessoa cadastra de novo e mantém as escolhas) e **limpa as escolhas** (para quando outra pessoa usou a matrícula).
A senha do admin vem da variável `LOTAFACIL_ADMIN_SENHA`. Sem ela, uma senha aleatória é gerada na primeira execução e mostrada **uma única vez** no console.

## Observadores

`server/data/observadores.json` traz os alunos que não atingiram o perfil de disciplina (nota do concurso do Diário Oficial; nota do curso = total do Comunicado ÷ 10). Eles entram no banco automaticamente, com `situacao = 'observador'`:

- cadastram a senha e entram como qualquer aluno, mas **não escolhem** lotação (a API devolve 403);
- veem a **posição simulada**, ou seja, onde ficariam se entrassem na lista hoje, recalculada com a mesma reserva de vagas. Em cada lotação, veem se entrariam direto ou em que posição da fila ficariam. Em empate de nota, ficam depois de quem já está na lista;
- na administração, **Incluir na lista** transforma o observador em participante e recalcula a classificação de todos (quem fica abaixo desce uma posição). **Mover p/ observador** faz o inverso e apaga as escolhas da pessoa.

## Turma do Comunicado 284

`server/data/comunicado284.json` traz os 122 alunos que não foram aprovados no curso do Comunicado 284/2026. Eles entram como **participantes**. A nota do concurso e o segmento (Ampla, Negro, PcD) vêm do Comunicado 170/2026, que é o resultado final do concurso. A nota do curso é o total do Comunicado 284 dividido por 10. O cruzamento é feito pelo número de inscrição (pedido). Quando algum deles entra no banco, a API recalcula a classificação de todos ao iniciar.

**Prioridade mínima (quem não passou):** quem tirou menos de 7,0 no provão (abaixo de 70% do total) e os observadores da turma complementar escolhem lotação normalmente, mas ficam **atrás de todos os aprovados**, qualquer que seja a nota (`prioridade_minima = 1`). Entre eles vale a mesma regra, de soma com reserva de vagas, e a numeração continua depois do último aprovado (`classificarComPrioridade` em `server/classificacao.mjs`). As duas regras de banco (primeiro os 70% como observadores, depois observadores com prioridade mínima) rodam uma única vez por banco e ficam registradas em `config`.

A regra de classificação (`server/classificacao.mjs`) é testada contra a lista oficial: reproduz exatamente as 44 posições.

## Regra de alocação

- A prioridade de escolha é a **classificação com reserva de vagas**.
- Cada aluno tem uma lista de lotações em ordem de preferência. Do 1º ao último colocado, cada um fica com a primeira lotação da lista que ainda tem vaga.
- Lotação cheia com gente mais bem classificada: o aluno entra na **fila** dela. Quando alguém desiste ou troca, a vaga vai para o próximo da fila (em cascata).
- **Nota de corte** = classificação (e soma) de quem ocupa a última vaga. Quem está acima do corte entra direto, e quem estava na última vaga vai para a fila.
- **Troca**: quem já tem lotação pode pedir outra. O pedido entra acima da lotação atual, então o aluno mantém a vaga até a troca acontecer.

## Testes

```bash
npm test            # Angular (Vitest)
npm run test:api    # regras de alocação e de classificação
```

---

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
