-- =============================================================================
-- Migracion 009 — Vocabulario personal de lectura ("Lectura interactiva")
-- Plataforma de Idiomas (LinguaPath / Learning UP)
-- Idempotente. Ejecutar en el SQL Editor de Supabase DESPUES de 003.
--
-- POR QUE: srs_cards solo guarda FECHAS de repaso (vocab_id es un id de
-- catalogo fijo, ej. 'wc-1' en data/units/*.js). El repaso SIEMPRE busca el
-- termino/traduccion en ese catalogo estatico (ver vocabById en
-- data/units/index.js). Una palabra que el alumno toca mientras lee (no
-- estaba en el glosario de la unidad) no vive en ningun catalogo -- esta
-- tabla guarda su texto para que srs_cards pueda apuntar a ella tambien.
-- =============================================================================

create table if not exists public.reading_vocab (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  vocab_id    text not null,          -- mismo id que la fila de srs_cards (prefijo 'rv:')
  term        text not null,          -- palabra/frase en el idioma META
  translation text not null,          -- traduccion al espanol
  example     text,                   -- la frase de la lectura donde aparecio (contexto)
  lang        text not null default 'en',
  created_at  timestamptz not null default now(),
  primary key (user_id, vocab_id)
);

alter table public.reading_vocab enable row level security;

drop policy if exists "rv_select_own" on public.reading_vocab;
create policy "rv_select_own" on public.reading_vocab
  for select using (auth.uid() = user_id);
drop policy if exists "rv_insert_own" on public.reading_vocab;
create policy "rv_insert_own" on public.reading_vocab
  for insert with check (auth.uid() = user_id);
drop policy if exists "rv_update_own" on public.reading_vocab;
create policy "rv_update_own" on public.reading_vocab
  for update using (auth.uid() = user_id);
-- DELETE desde el dia uno (lección aprendida en 006: sin esta politica,
-- Supabase borra 0 filas EN SILENCIO y "Reiniciar progreso" no reiniciaria
-- el vocabulario de lectura).
drop policy if exists "rv_delete_own" on public.reading_vocab;
create policy "rv_delete_own" on public.reading_vocab
  for delete using (auth.uid() = user_id);

-- =============================================================================
-- Fin de la migracion 009
-- =============================================================================
