-- Recusar um atendimento que a equipe não consegue realizar (com estorno do pagamento).
alter table public.atendimentos_express add column if not exists recusado_em timestamptz, add column if not exists motivo_recusa text;
alter table public.agendamentos add column if not exists recusado_em timestamptz, add column if not exists motivo_recusa text;
alter table public.atendimentos_express drop constraint if exists atendimentos_express_status_check;
alter table public.atendimentos_express add constraint atendimentos_express_status_check check (status = any (array['aguardando_triagem','em_analise','em_execucao','aguardando_documentos','pronto_envio','concluido','cancelado','recusado']));
