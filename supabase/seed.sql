insert into public.companies (name) values ('Company A'), ('Company B') on conflict (name) do nothing;
