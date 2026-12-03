-- service_role não tinha acesso: a tarefa automática do Atendimento Express falhava em silêncio.
grant select, insert, update, delete on public.tarefas to service_role;
grant select, insert, update, delete on public.tarefas_historico to service_role;
