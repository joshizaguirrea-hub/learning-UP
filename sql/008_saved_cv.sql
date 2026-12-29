-- =============================================================================
-- Migracion 008 — CV guardado en la cuenta del estudiante (Busca empleo)
-- Plataforma de Idiomas (LinguaPath / Learning UP)
-- Idempotente. Ejecutar en el SQL Editor de Supabase.
--
-- POR QUE: el CV era efimero a proposito (privacidad). Ahora el alumno puede
-- guardarlo EXPLICITAMENTE (boton "Guardar en mi cuenta" en Busca empleo) para
-- no volver a subirlo cada vez. Nunca se guarda solo ni en automatico.
--
-- PRIVACIDAD: la columna vive en student_profiles, que ya tiene RLS de solo
-- dueno (student_select_own / student_update_own en 001). Nadie mas la lee.
-- El alumno puede borrarla en cualquier momento (poner null).
-- =============================================================================

alter table public.student_profiles
  add column if not exists cv_text text;

-- Tope de seguridad: el CV suele ser de 1-3 paginas; 30k caracteres sobra.
alter table public.student_profiles
  drop constraint if exists student_profiles_cv_text_len;
alter table public.student_profiles
  add constraint student_profiles_cv_text_len
  check (cv_text is null or char_length(cv_text) <= 30000);

-- =============================================================================
-- Fin de la migracion 008
-- =============================================================================
