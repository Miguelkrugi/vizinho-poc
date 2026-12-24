# Vizinho · prova de conceito

App web de condomínio que simula um telemóvel. Foi feita para a UC de Experiência do Utilizador e Visualização de Informação (ISCTE, grupo Vizinho). No computador aparece dentro de uma moldura de telemóvel; num telemóvel ocupa o ecrã inteiro.

**Fluxos implementados** (os Most Rational da secção 7 do relatório):
- **Ocorrências:** lista do prédio com estado e "Também me afeta", detalhe com histórico, notificações reporte em dois passos (com pedidos semelhantes antes de criar um novo) e, do lado do administrador, a caixa única, juntar pedidos repetidos e atualizar o estado com uma mensagem proposta.
- **Consumos:** comparação semanal (pode-se tocar num dia), detalhe por hora com a zona de consumo normal e aviso de consumo acima do normal.

**Stack:** React (Vite) · Node/Express · PostgreSQL.

## Correr localmente

Precisas de Node 20 ou mais recente e de PostgreSQL (por exemplo, o do pgAdmin).

1. No pgAdmin, cria uma base de dados chamada `vizinho`.
2. Copia `.env.example` para `.env` e põe a tua palavra-passe do PostgreSQL em `DATABASE_URL`.
3. No terminal, na pasta do projeto:

```bash
npm run setup      # instala as dependências do servidor e da app
npm run db:init    # cria as tabelas e carrega os dados (apaga o que lá estiver)
```

4. Abre dois terminais:

```bash
npm run dev:server   # API em http://localhost:3000
npm run dev:client   # app em http://localhost:5173  ← abre esta
```

Na entrada escolhe uma das personas: Mariana (moradora), Ricardo (administrador) ou Sofia (moradora com consumos).

## Data da demonstração

A app está fixa no dia **30 de dezembro de 2026** (com a hora real), para todos os participantes dos testes verem o mesmo. Na véspera, a água da Sofia ficou acima da zona normal, o que permite testar o aviso do cenário da secção 7.2. A data está em `app_config`, no início do `db/seed.sql`; com `NULL`, a app usa a data verdadeira. A app mostra que a data é fixa.

Entre participantes, corre `npm run db:init` para repor os dados iniciais.

## Publicar (Render + Neon)

1. **Neon:** cria um projeto, copia a *connection string* e, no teu computador, corre `npm run db:init` com essa string no `.env` (deixa o `?sslmode=require` no fim).
2. **Render:** cria um *Web Service* ligado a este repositório:
   - Build command: `npm run build`
   - Start command: `npm start`
   - Environment: `DATABASE_URL` = a string do Neon
3. Cada `git push` para `main` publica uma nova versão.

## Estrutura

```
db/        schema.sql (tabelas) · seed.sql (prédio, personas, ocorrências) · consumos.sql (leituras reais) · avisos.sql (avisos calculados)
server/    API Express (routes/ocorrencias, consumos, admin)
client/    app React (screens/ = ecrãs do lo-fi, components/graficos.jsx = gráficos em SVG)
```

## Dados e fontes

Os consumos são **leituras reais** de casas, tiradas de datasets públicos. O `db/consumos.sql` já vem no repositório; para o voltar a gerar: `npm run dados:obter` e depois `npm run dados:gerar`.

O que se fez aos dados: agregação por hora; conversão de unidades (m³ para L, Wh para kWh); soma dos contadores de água fria e quente; passagem de UTC para hora local; e deslocamento das datas em semanas inteiras, para manter o dia da semana e a época do ano. As horas em que o sensor de gás esteve sem sinal ficam sem leitura, e os dias com mais de 2 dessas horas são omitidos.

- **Limite do cenário:** o consumo de água de 29 de dezembro é real, mas não se sabe a causa. A zona normal deteta que é alto; não prova uma fuga.
- **Água e luz:** casa 7 do hihAigua (2025). As leituras cobrem 14 set. 2026 a 28 fev. 2027, com uma junção a 31 dez. (antes: +364 dias; a partir daí: +728 dias).
- **Gás:** casa 62 do IDEAL, um apartamento com 2 residentes (2016/17, +3654 dias). Inclui aquecimento.

| Utilidade | Fonte | Licença |
|---|---|---|
| Água e luz | Graupera-Serra et al. (2026), *hihAigua dataset*, Zenodo, https://zenodo.org/records/21704780 | CC BY 4.0 |
| Gás | Goddard et al. (2021), *IDEAL Household Energy Dataset*, https://doi.org/10.7488/ds/2836 | CC BY 4.0 |
| Referência PT | INE: consumo de água por habitante (0000995), eletricidade (0008222), gás doméstico (0002099) | Dados abertos |

O prédio, as pessoas e as ocorrências são conteúdo de demonstração, baseado nos cenários da secção 7.2 do relatório.

## Paleta

As cores estão em `client/src/styles.css`, com os mesmos nomes da secção 7.3 (primária `#0F5C63`; água `#1F6FB2`, luz `#B07A00`, gás `#B8327A`; estados com ícone e texto; laranja de alerta só como marca ▲, nunca como série).
