-- Avisos de consumo acima do normal, calculados a partir das leituras (nada escrito à mão).
-- Para cada utilidade: se o total de ontem passou o percentil 90 dos 90 dias anteriores, o morador é avisado.
WITH dia AS (
  SELECT fracao_id, utilidade, (inicio AT TIME ZONE 'Europe/Lisbon')::date AS dia, sum(valor) AS total
  FROM leitura_consumo GROUP BY 1, 2, 3
), ontem AS (
  SELECT (app_agora() AT TIME ZONE 'Europe/Lisbon')::date - 1 AS d
), zona AS (
  SELECT fracao_id, utilidade, percentile_cont(0.1) WITHIN GROUP (ORDER BY total) AS min,
         percentile_cont(0.9) WITHIN GROUP (ORDER BY total) AS max
  FROM dia, ontem WHERE dia.dia < d AND dia.dia >= d - 90 GROUP BY 1, 2
)
INSERT INTO notificacao (utilizador_id, tipo, titulo, texto, rota, criada_em)
SELECT u.id, 'consumo',
       CASE dia.utilidade WHEN 'agua' THEN 'Água' WHEN 'luz' THEN 'Luz' ELSE 'Gás' END || ': acima do normal',
       format('Ontem gastaste %s %s. O normal para ti é entre %s e %s.', round(dia.total),
              CASE dia.utilidade WHEN 'agua' THEN 'L' ELSE 'kWh' END, round(zona.min::numeric), round(zona.max::numeric)),
       '/consumos/' || dia.utilidade || '/dia/' || d, app_agora() - interval '30 minutes'
FROM dia JOIN ontem ON dia.dia = d
JOIN zona USING (fracao_id, utilidade)
JOIN utilizador u ON u.fracao_id = dia.fracao_id
WHERE dia.total > zona.max;
