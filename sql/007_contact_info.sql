-- =============================================================================
-- Migracion 007 — Datos de contacto del estudiante (correo, telefono, direccion)
-- Plataforma de Idiomas (LinguaPath / Learning UP)
-- Idempotente. Ejecutar en el SQL Editor de Supabase.
--
-- POR QUE: al subir su CV para reestructurarlo (ver features/cv-coach.js), el
-- cliente YA trae estos datos en el documento, pero antes se perdian -- el CV
-- es efimero A PROPOSITO (no se guarda tal cual, por privacidad) y nunca
-- llegaban al perfil. Ahora se extraen del CV y, con confirmacion explicita
-- del cliente (nunca automatico/silencioso), se guardan aqui.
--
-- NOTA: el correo de LOGIN vive en auth.users (Supabase lo gestiona solo).
-- `email` aqui es el correo de CONTACTO que el cliente quiere que vea un
-- reclutador o el equipo de soporte -- puede ser distinto al de login.
-- =============================================================================

alter table public.student_profiles
  add column if not exists email   text,
  add column if not exists phone   text,
  add column if not exists address text;

-- =============================================================================
-- Fin de la migracion 007
-- =============================================================================
