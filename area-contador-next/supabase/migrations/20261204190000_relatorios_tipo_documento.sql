-- "Entregar documento" grava tipo_relatorio = 'documento', que a restrição
-- antiga barrava (toda entrega falhava). Já aplicada em produção em 04/12/2026.
alter table public.relatorios drop constraint if exists relatorios_tipo_relatorio_check;
alter table public.relatorios add constraint relatorios_tipo_relatorio_check
  check (tipo_relatorio = any (array['atendimento'::text, 'pendencias'::text, 'documento'::text]));
