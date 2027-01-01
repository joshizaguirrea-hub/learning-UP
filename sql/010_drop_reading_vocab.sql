-- =============================================================================
-- Migracion 010 — Limpieza OPCIONAL: borra reading_vocab (ver ADR-012)
-- Plataforma de Idiomas (LinguaPath / Learning UP)
--
-- NO ES OBLIGATORIA. reading_vocab (sql/009) se creo para una primera version
-- de "lectura interactiva" que guardaba la palabra en un repaso (SRS) global.
-- Se reemplazo por una version mas simple que guarda en el Cuaderno de la
-- unidad (localStorage, ver ui/notebook-store.js) -- ver ADR-012 en
-- docs/DECISIONS.md. El codigo YA NO escribe en esta tabla.
--
-- Dejarla como esta es inofensivo (solo ocupa espacio vacio/minimo). Corre
-- esto SOLO si quieres una base de datos limpia sin tablas sin uso.
-- =============================================================================

drop table if exists public.reading_vocab;

-- =============================================================================
-- Fin de la migracion 010
-- =============================================================================
