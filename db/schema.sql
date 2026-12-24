-- Vizinho · esquema da base de dados (PostgreSQL 14+)
-- Corre-se com: npm run db:init  (apaga e recria tudo)

DROP TABLE IF EXISTS notificacao, ocorrencia_afetado, ocorrencia_historico, ocorrencia,
  leitura_consumo, fonte_dados, utilizador, fracao, condominio, app_config CASCADE;

-- Data da demonstração. Com data_demo preenchida, a app inteira vive nesse dia (com a hora real), para todos os
-- participantes dos testes verem o mesmo. Com NULL, usa a data verdadeira. Muda-se no seed.sql.
CREATE TABLE app_config (
  id         boolean PRIMARY KEY DEFAULT true CHECK (id),   -- uma só linha
  data_demo  date
);

-- "Agora" da app: usar sempre esta função em vez de now()
CREATE OR REPLACE FUNCTION app_agora() RETURNS timestamptz LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    (SELECT (data_demo + (now() AT TIME ZONE 'Europe/Lisbon')::time) AT TIME ZONE 'Europe/Lisbon' FROM app_config),
    now())
$$;

CREATE TABLE condominio (
  id      serial PRIMARY KEY,
  nome    text NOT NULL,
  morada  text NOT NULL
);

CREATE TABLE fracao (
  id             serial PRIMARY KEY,
  condominio_id  int  NOT NULL REFERENCES condominio(id),
  designacao     text NOT NULL,            -- ex.: '3.º Esq.'
  n_pessoas      int  NOT NULL DEFAULT 2
);

CREATE TABLE utilizador (
  id             serial PRIMARY KEY,
  condominio_id  int  NOT NULL REFERENCES condominio(id),
  fracao_id      int  REFERENCES fracao(id),   -- NULL para quem não mora no prédio (ex.: administrador externo)
  nome           text NOT NULL,
  papel          text NOT NULL CHECK (papel IN ('morador','administrador'))
);

-- Estados seguem a ordem sequencial da paleta (secção 7.3)
CREATE TABLE ocorrencia (
  id             serial PRIMARY KEY,
  condominio_id  int  NOT NULL REFERENCES condominio(id),
  numero         text NOT NULL UNIQUE,           -- n.º do pedido mostrado na confirmação
  autor_id       int  NOT NULL REFERENCES utilizador(id),
  categoria      text NOT NULL,                  -- elevador, água, luz, limpeza, ruído, outro
  local          text NOT NULL,                  -- ex.: 'Elevador', 'Garagem -1'
  titulo         text NOT NULL,
  descricao      text NOT NULL DEFAULT '',
  estado         text NOT NULL DEFAULT 'reportada'
                 CHECK (estado IN ('reportada','em_analise','em_resolucao','resolvida')),
  mostrar_nome   boolean NOT NULL DEFAULT true,  -- false: a administração não vê quem reportou (os vizinhos nunca veem)
  junta_a        int  REFERENCES ocorrencia(id), -- preenchido quando o admin junta pedidos repetidos
  criada_em      timestamptz NOT NULL DEFAULT app_agora(),
  atualizada_em  timestamptz NOT NULL DEFAULT app_agora()
);

CREATE TABLE ocorrencia_historico (
  id             serial PRIMARY KEY,
  ocorrencia_id  int  NOT NULL REFERENCES ocorrencia(id) ON DELETE CASCADE,
  estado         text NOT NULL,
  mensagem       text NOT NULL DEFAULT '',
  autor_id       int  REFERENCES utilizador(id),
  criado_em      timestamptz NOT NULL DEFAULT app_agora()
);

-- "Também me afeta"
CREATE TABLE ocorrencia_afetado (
  ocorrencia_id  int NOT NULL REFERENCES ocorrencia(id) ON DELETE CASCADE,
  utilizador_id  int NOT NULL REFERENCES utilizador(id),
  criado_em      timestamptz NOT NULL DEFAULT app_agora(),
  PRIMARY KEY (ocorrencia_id, utilizador_id)
);

CREATE TABLE notificacao (
  id             serial PRIMARY KEY,
  utilizador_id  int  NOT NULL REFERENCES utilizador(id),
  ocorrencia_id  int  REFERENCES ocorrencia(id) ON DELETE CASCADE,
  tipo           text NOT NULL CHECK (tipo IN ('estado','consumo','aviso')),
  titulo         text NOT NULL,
  texto          text NOT NULL,
  rota           text,                           -- ecrã a abrir quando não há ocorrência (avisos de consumo)
  lida           boolean NOT NULL DEFAULT false,
  criada_em      timestamptz NOT NULL DEFAULT app_agora()
);

-- Leituras horárias de consumo (valores reais de datasets públicos, ver fonte_dados)
CREATE TABLE leitura_consumo (
  fracao_id  int         NOT NULL REFERENCES fracao(id),
  utilidade  text        NOT NULL CHECK (utilidade IN ('agua','luz','gas')),
  inicio     timestamptz NOT NULL,      -- início da hora
  valor      numeric(12,3) NOT NULL,    -- L (água), kWh (luz e gás)
  PRIMARY KEY (fracao_id, utilidade, inicio)
);

-- Transparência: de onde vêm os dados de cada utilidade
CREATE TABLE fonte_dados (
  utilidade  text PRIMARY KEY CHECK (utilidade IN ('agua','luz','gas','referencia')),
  nome       text NOT NULL,
  url        text NOT NULL,
  licenca    text NOT NULL,
  notas      text NOT NULL DEFAULT ''
);

CREATE INDEX ON ocorrencia (condominio_id, estado);
CREATE INDEX ON notificacao (utilizador_id, lida);
