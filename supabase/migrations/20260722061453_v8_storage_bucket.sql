-- Storage bucket for generated PDFs (private; served via short-lived signed URLs from /api)
insert into storage.buckets (id, name, public) values ('documents', 'documents', false);
