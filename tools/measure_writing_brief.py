"""Mide el pedido de Writing: que el ejercicio nunca quede cortado.

Lee las instrucciones reales de src/features/writing.js y calcula el largo de la
cabecera (ejercicio + unidad) mas las reglas, contra el presupuesto de
core/writing-brief.js (TOPIC_BUDGET). Uso: python tools/measure_writing_brief.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WRITING_JS = ROOT / "src" / "features" / "writing.js"
BRIEF_JS = ROOT / "src" / "core" / "writing-brief.js"

UNIT_LINE = '\nUNIT: "Work & Career" (B1). Vocabulary: colleague, deadline, meeting, skill.\n'
RULES = ("You are Megan. One task at a time, all text in English. "
         "After each answer: praise, 'TIP:' lines, next task.")


def read_budget() -> int:
    match = re.search(r"const TOPIC_BUDGET = (\d+);", BRIEF_JS.read_text(encoding="utf-8"))
    if not match:
        sys.exit("No encuentro TOPIC_BUDGET en core/writing-brief.js")
    return int(match.group(1))


def main() -> int:
    source = WRITING_JS.read_text(encoding="utf-8")
    instructions = re.findall(r'instr: "((?:[^"\\]|\\.)*)"', source)
    budget = read_budget()
    worst = max(len(f"EXERCISE: X. {text}") + len(UNIT_LINE) for text in instructions)
    print(f"ejercicios con instruccion: {len(instructions)}")
    print(f"cabecera mas larga (ejercicio + unidad): {worst} chars")
    print(f"presupuesto de la base del pedido: {budget} chars")
    if worst > budget:
        print("FALLA: el ejercicio se cortaria antes de llegar a Megan")
        return 1
    fits = worst + len(RULES) <= budget
    print(f"reglas completas caben: {'si' if fits else 'no, se recortan solo las reglas'}")
    print("OK: el ejercicio llega entero a Megan")
    return 0


if __name__ == "__main__":
    sys.exit(main())
