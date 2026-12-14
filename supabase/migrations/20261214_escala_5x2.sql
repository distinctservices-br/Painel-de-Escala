-- Escala 5x2 (aplicada em 14/12/2026)
alter table public.tecnicos
  add column if not exists trabalha_fds boolean not null default true;

alter table public.regras_config
  add column if not exists data_inicio_5x2 date not null default '2026-12-16',
  add column if not exists min_trabalhando_dia_util smallint not null default 6,
  add column if not exists min_fds_completo_folga smallint not null default 1,
  add column if not exists turno_fds_a text not null default '08h00 - 17h24',
  add column if not exists turno_fds_b text not null default '11h00 - 20h24';

update public.regras_config
  set min_trabalhando_fim_semana = 2, max_dias_consecutivos = 5;
