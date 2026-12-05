-- O servidor não tinha acesso: salvar chave no painel falhava com "permission denied"
-- e a indexação das skills também falharia. Só o papel do servidor ganha acesso.
grant select, insert, update, delete on public.chaves_sistema to service_role;
grant select, insert, update, delete on public.skills_embeddings to service_role;
