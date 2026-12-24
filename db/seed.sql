-- Vizinho · conteúdo de demonstração (prédio, pessoas, ocorrências dos cenários da secção 7.2)
-- As leituras de consumo NÃO estão aqui: vêm dos datasets públicos (db/consumos.sql).

-- Dia fixo da demonstração: na véspera (29 dez.) a água da Sofia esteve acima do normal, como no cenário da secção 7.2.
-- Para usar a data verdadeira: trocar por NULL e correr npm run db:init.
INSERT INTO app_config (data_demo) VALUES ('2026-12-30');

INSERT INTO condominio (id, nome, morada) VALUES
  (1, 'Edifício Vizinho', 'Rua das Flores, 12, Lisboa');

INSERT INTO fracao (id, condominio_id, designacao, n_pessoas) VALUES
  (1, 1, 'R/C Esq.', 2), (2, 1, 'R/C Dto.', 1),
  (3, 1, '1.º Esq.', 3), (4, 1, '1.º Dto.', 2),
  (5, 1, '2.º Esq.', 4), (6, 1, '2.º Dto.', 2),
  (7, 1, '3.º Esq.', 2), (8, 1, '3.º Dto.', 1);

-- Personas: Mariana (P01), Ricardo (P02, administrador), Sofia (P03)
INSERT INTO utilizador (id, condominio_id, fracao_id, nome, papel) VALUES
  (1, 1, 3,    'Mariana', 'morador'),
  (2, 1, NULL, 'Ricardo', 'administrador'),
  (3, 1, 7,    'Sofia',   'morador'),
  (4, 1, 1,    'António', 'morador'),
  (5, 1, 4,    'Beatriz', 'morador'),
  (6, 1, 5,    'Carlos',  'morador'),
  (7, 1, 6,    'Diana',   'morador');

-- Ocorrências (datas relativas ao "hoje" da app)
INSERT INTO ocorrencia (id, condominio_id, numero, autor_id, categoria, local, titulo, descricao, estado, criada_em, atualizada_em) VALUES
  (1, 1, 'OC-0041', 4, 'elevador', 'Elevador', 'Elevador parado',
      'O elevador não sai do rés-do-chão desde manhã.', 'em_analise', app_agora() - interval '1 day 3 hours', app_agora() - interval '20 hours'),
  (2, 1, 'OC-0042', 6, 'elevador', 'Elevador', 'Elevador não funciona',
      'Carrego no botão e não acontece nada.', 'reportada', app_agora() - interval '22 hours', app_agora() - interval '22 hours'),
  (3, 1, 'OC-0039', 5, 'luz', 'Escadas · 2.º andar', 'Lâmpada fundida nas escadas',
      'A luz do patamar do 2.º andar não acende.', 'em_resolucao', app_agora() - interval '4 days', app_agora() - interval '2 days'),
  (4, 1, 'OC-0043', 7, 'garagem', 'Garagem -1', 'Portão da garagem faz barulho',
      'Range muito ao abrir e fechar.', 'reportada', app_agora() - interval '6 hours', app_agora() - interval '6 hours'),
  (5, 1, 'OC-0035', 3, 'limpeza', 'Entrada', 'Caixa do correio partida',
      'A porta da caixa do 3.º Esq. não fecha.', 'resolvida', app_agora() - interval '12 days', app_agora() - interval '7 days');

INSERT INTO ocorrencia_historico (ocorrencia_id, estado, mensagem, autor_id, criado_em) VALUES
  (1, 'reportada',   'Pedido criado.', 4, app_agora() - interval '1 day 3 hours'),
  (1, 'em_analise',  'Vamos contactar a empresa de manutenção.', 2, app_agora() - interval '20 hours'),
  (2, 'reportada',   'Pedido criado.', 6, app_agora() - interval '22 hours'),
  (3, 'reportada',   'Pedido criado.', 5, app_agora() - interval '4 days'),
  (3, 'em_analise',  'Pedido recebido, a verificar.', 2, app_agora() - interval '3 days'),
  (3, 'em_resolucao','Eletricista agendado para sexta de manhã.', 2, app_agora() - interval '2 days'),
  (4, 'reportada',   'Pedido criado.', 7, app_agora() - interval '6 hours'),
  (5, 'reportada',   'Pedido criado.', 3, app_agora() - interval '12 days'),
  (5, 'em_resolucao','Peça encomendada.', 2, app_agora() - interval '10 days'),
  (5, 'resolvida',   'Porta substituída.', 2, app_agora() - interval '7 days');

-- "3 vizinhos" afetados pelo elevador (cenário da Mariana: ela ainda não carregou)
INSERT INTO ocorrencia_afetado (ocorrencia_id, utilizador_id) VALUES
  (1, 4), (1, 5), (1, 7),
  (3, 5), (3, 6);

INSERT INTO notificacao (utilizador_id, ocorrencia_id, tipo, titulo, texto, lida, criada_em) VALUES
  (3, 5, 'estado', 'Caixa do correio partida · Resolvida', 'Porta substituída.', true, app_agora() - interval '7 days');

-- Reposicionar as sequências depois dos ids explícitos
SELECT setval('condominio_id_seq', (SELECT max(id) FROM condominio));
SELECT setval('fracao_id_seq', (SELECT max(id) FROM fracao));
SELECT setval('utilizador_id_seq', (SELECT max(id) FROM utilizador));
SELECT setval('ocorrencia_id_seq', (SELECT max(id) FROM ocorrencia));

INSERT INTO fonte_dados (utilidade, nome, url, licenca, notas) VALUES
  ('agua', 'hihAigua dataset (Graupera-Serra et al., 2026)', 'https://doi.org/10.5281/zenodo.21704780', 'CC BY 4.0',
   'Casa real em Espanha, 2025 (água fria e quente). Leituras agregadas por hora; datas deslocadas em semanas inteiras.'),
  ('luz',  'hihAigua dataset (Graupera-Serra et al., 2026)', 'https://doi.org/10.5281/zenodo.21704780', 'CC BY 4.0',
   'Mesma casa da água. Leituras agregadas por hora; datas deslocadas em semanas inteiras.'),
  ('gas',  'IDEAL Household Energy Dataset (Goddard et al., 2021)', 'https://doi.org/10.7488/ds/2836', 'CC BY 4.0',
   'Apartamento real em Edimburgo, 2 residentes, 2016/17 (inclui aquecimento). Leituras agregadas por hora; datas deslocadas em semanas inteiras.'),
  ('referencia', 'INE · Consumo de água por habitante (0000995), eletricidade (0008222), gás doméstico (0002099)',
   'https://www.ine.pt', 'Dados abertos INE', 'Referência portuguesa para enquadrar a zona de consumo normal.');
