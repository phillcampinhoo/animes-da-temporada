# Chamada Escolar

App de chamada escolar (salas, alunos, chamada P/F/J/T, frequência, relatório de faltosos, calendário letivo).
Funciona no navegador do iPad, iPhone, Mac e PC. Os dados ficam no Firebase (Google), com login.

## Arquivos
- `index.html` — o app.
- `config.js` — os dados do seu projeto Firebase e o e-mail do administrador.
- `firestore.rules` — as regras de segurança (cole no Firebase).
- `sw.js` — só desativa o cache antigo do site de animes nos navegadores de quem já visitou.

## Configuração (uma vez só)
1. Acesse https://console.firebase.google.com e crie um projeto (ex.: `chamada-escolar`). Pode desativar o Google Analytics.
2. **Authentication → Começar → Login/senha (E-mail/senha) → Ativar.**
3. **Authentication → Configurações → Ações do usuário:** desmarque **"Ativar criação (inscrição)"**. Assim ninguém cria conta sozinho.
4. **Authentication → Usuários → Adicionar usuário:** crie a sua conta (seu e-mail + senha). Depois crie uma para cada professor.
5. **Firestore Database → Criar banco de dados →** local `southamerica-east1 (São Paulo)` → **modo de produção**.
6. **Firestore → Regras:** apague o que estiver lá, cole o conteúdo de `firestore.rules`, confira se o e-mail é o seu e clique em **Publicar**.
7. **Configurações do projeto (engrenagem) → Seus apps → ícone `</>` (Web)** → registre o app → copie os valores de `firebaseConfig` para o `config.js`. Coloque também seu e-mail em `adminEmail`.
8. **Authentication → Configurações → Domínios autorizados → Adicionar domínio:** `animeseason.com.br`.

## Endereço
O app fica em **https://animeseason.com.br/** (GitHub Pages com domínio próprio, arquivo `CNAME`).
No iPad/iPhone: abra no Safari → Compartilhar → **Adicionar à Tela de Início**.

## Para atualizar o app depois
Substitua só o `index.html`. O `config.js` continua o mesmo.

## Código da escola
O app pede um código uma vez por aparelho. Sem ele, ninguém lê nem altera nada (as regras do Firestore conferem o código).
O código fica guardado nas regras em forma embaralhada (`codigoOk`). Para trocar o código, peça ao Claude para gerar a nova regra
e mover os dados.

## PEI (Plano Educacional Individualizado)
Fica em **https://animeseason.com.br/pei/** (pasta `pei/`). Usa o mesmo Firebase, em coleções separadas (`pei`, `pei_alunos`, `pei_prof`).
- **Administrador** (o mesmo e-mail da chamada): botão **Professores** cadastra o usuário (um nome, como `carla.dias`, ou um e-mail) e a senha de cada professor, tira o acesso e define a coordenadora padrão. O administrador vê, edita e imprime todos os PEIs e todas as folhas (opção "Todos os anos" na lista) e é o único que exclui.
- **Professor:** entra com o usuário e a senha que o administrador passou. Não há cadastro nem "esqueci a senha" no site.
  Por baixo, um usuário sem @ vira o e-mail interno `usuario@pei.animeseason.com.br` no Firebase (nenhum e-mail é enviado).
  Senha esquecida: o administrador toca em **Trocar senha** ao lado do professor. O site cria um login novo (`usuario+xxxx@...`),
  aponta o usuário para ele em `pei_logins` e o professor continua com o mesmo nome e com as folhas dele.
- A aba **Dados do aluno** tem a primeira página (dados do aluno e ano letivo), compartilhada e com PDF próprio. As abas de **bimestre** mostram só a folha de cada professor (com cabeçalho, nome e turma do aluno); cada professor faz a **sua parte** em cada bimestre, em branco ou partindo de uma folha já feita (a original não muda). A **função** de cada professor é definida pelo administrador em Professores
  (adaptações, planejamento, habilidade adquirida), com o nome dele em "Docente"; o nome da coordenadora fica só na assinatura da folha do bimestre, como no modelo.
- **Turmas:** o administrador cria as turmas de cada ano (botão **Nova turma**); cada turma vira uma pasta com os seus alunos.
  A turma do aluno é escolhida ao criar o PEI e pode ser trocada na aba Dados do aluno.
- **Salvar PDF:** os botões "Salvar PDF" geram o arquivo no próprio navegador e baixam no computador (no iPad, vão para o app Arquivos).
- As regras do PEI estão no final de `firestore.rules` (cole o arquivo inteiro no Firebase).
- **Acesso às folhas:** o professor da sala vê só as folhas dele. Especialistas (função diferente de "Professor(a) da sala") veem as folhas de todos, sem poder alterar, para fazer a sua cópia. O administrador vê e altera todas. Isso vale também nas regras do Firestore (`firestore.rules`).
