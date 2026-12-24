# Vizinho · prova de conceito

App web de condomínio que simula um telemóvel. Foi feita para a UC de Experiência do Utilizador e Visualização de Informação (ISCTE, grupo Vizinho). No computador aparece dentro de uma moldura de telemóvel; num telemóvel ocupa o ecrã inteiro.

**Fluxos implementados** (os Most Rational da secção 7 do relatório):
- **Ocorrências:** lista do prédio com estado e "Também me afeta", detalhe com histórico, notificações e, do lado do administrador, a caixa única de ocorrências.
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

## Publicar (Render + Neon)

1. **Neon:** cria um projeto, copia a *connection string* e, no teu computador, corre `npm run db:init` com essa string no `.env` (deixa o `?sslmode=require` no fim).
2. **Render:** cria um *Web Service* ligado a este repositório:
   - Build command: `npm run build`
   - Start command: `npm start`
   - Environment: `DATABASE_URL` = a string do Neon
3. Cada `git push` para `main` publica uma nova versão.

## Estrutura

```
db/        schema.sql (tabelas) · seed.sql (prédio, personas, ocorrências) · consumos.sql (leituras reais)
server/    API Express (routes/ocorrencias, consumos, admin)
client/    app React (screens/ = ecrãs do lo-fi, components/graficos.jsx = gráficos em SVG)
```

## Dados e fontes

Os consumos são **leituras reais** de casas, tiradas de datasets públicos. Só se agregam por hora e se deslocam as datas para a semana atual; nenhum valor é alterado. As fontes aparecem também dentro da app.

| Utilidade | Fonte | Licença |
|---|---|---|
| Água e luz | Graupera-Serra et al. (2026), *hihAigua dataset*, Zenodo, https://zenodo.org/records/21704780 | CC BY 4.0 |
| Gás | Pullinger et al. (2021), *The IDEAL household energy dataset*, https://datashare.ed.ac.uk/handle/10283/3647 | CC BY 4.0 |
| Referência PT | INE: consumo de água por habitante (0000995), eletricidade (0008222), gás doméstico (0002099) | Dados abertos |

O prédio, as pessoas e as ocorrências são conteúdo de demonstração, baseado nos cenários da secção 7.2 do relatório.

## Paleta

As cores estão em `client/src/styles.css`, com os mesmos nomes da secção 7.3 (primária `#0F5C63`; água `#1F6FB2`, luz `#B07A00`, gás `#B8327A`; estados com ícone e texto; laranja de alerta só como marca ▲, nunca como série).
