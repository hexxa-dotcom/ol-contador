-- Plano "conversa": videochamada de 30 minutos com o contador, cobrados à parte do serviço.
-- NÃO APLICADA: depende da aprovação do valor.
insert into public.servicos (id, name, description, price_cents, price_agendado_cents, recurrence, active)
values ('conversa', 'Videochamada com o contador', '30 minutos por vídeo para tirar dúvidas, com os próximos passos por escrito. Não inclui o serviço.', 15000, null, 'avulso', true)
on conflict (id) do nothing;
