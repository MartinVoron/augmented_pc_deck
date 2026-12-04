"""Bilan d'une relecture : tours, tokens, contexte, appels d'outils et lignes lues.

Lit le fichier d'exécution produit par anthropics/claude-code-action (sortie « execution_file »)
et écrit un tableau en Markdown sur stdout (ajouté au résumé de l'exécution GitHub).

Usage : python3 bilan.py <fichier-execution.json>
"""

import json
import os
import sys


def texte(contenu):
    """Texte d'un contenu d'outil (chaîne ou liste de blocs)."""
    if isinstance(contenu, str):
        return contenu
    if isinstance(contenu, list):
        return "\n".join(b.get("text", "") for b in contenu if isinstance(b, dict))
    return ""


def lire(chemin):
    with open(chemin, encoding="utf-8") as f:
        contenu = f.read()
    try:
        donnees = json.loads(contenu)
    except ValueError:
        # Format « une ligne par message » (JSON Lines).
        return [json.loads(ligne) for ligne in contenu.splitlines() if ligne.strip()]
    return donnees if isinstance(donnees, list) else donnees.get("messages", [])


def bilan(chemin):
    if not chemin or not os.path.exists(chemin):
        return "Aucun fichier d'exécution : pas de bilan pour cette relecture."
    try:
        messages = lire(chemin)
    except (OSError, ValueError) as erreur:
        return f"Fichier d'exécution illisible ({erreur})."

    tours = 0
    entree = sortie = cache_ecrit = cache_lu = 0
    contexte_max = 0
    outils = {}
    noms_par_id = {}
    lignes_lues = 0
    cout = None

    for m in messages:
        if not isinstance(m, dict):
            continue
        if m.get("type") == "result":
            cout = m.get("total_cost_usd", cout)
        corps = m.get("message", {}) if isinstance(m.get("message"), dict) else {}
        contenus = corps.get("content", []) if isinstance(corps.get("content"), list) else []

        if m.get("type") == "assistant":
            tours += 1
            u = corps.get("usage", {}) or {}
            i = u.get("input_tokens", 0)
            o = u.get("output_tokens", 0)
            cw = u.get("cache_creation_input_tokens", 0)
            cr = u.get("cache_read_input_tokens", 0)
            entree += i
            sortie += o
            cache_ecrit += cw
            cache_lu += cr
            contexte_max = max(contexte_max, i + cw + cr)
            for b in contenus:
                if isinstance(b, dict) and b.get("type") == "tool_use":
                    nom = b.get("name", "?")
                    outils[nom] = outils.get(nom, 0) + 1
                    noms_par_id[b.get("id")] = nom

        for b in contenus:
            if isinstance(b, dict) and b.get("type") == "tool_result":
                if noms_par_id.get(b.get("tool_use_id")) == "Read":
                    lignes_lues += texte(b.get("content")).count("\n") + 1

    total = entree + sortie + cache_ecrit + cache_lu
    lignes = [
        "### Bilan de la relecture",
        "",
        "| Mesure | Valeur |",
        "| --- | --- |",
        f"| Tours du modèle | {tours} |",
        f"| Tokens d'entrée (hors cache) | {entree} |",
        f"| Tokens de sortie | {sortie} |",
        f"| Tokens écrits en cache | {cache_ecrit} |",
        f"| Tokens lus depuis le cache | {cache_lu} |",
        f"| Total des tokens | {total} |",
        f"| Contexte maximal (un tour) | {contexte_max} |",
        f"| Lignes lues (outil Read) | {lignes_lues} |",
        f"| Coût estimé (USD) | {cout if cout is not None else 'non fourni'} |",
        "",
        "Appels d'outils : " + (", ".join(f"{n} × {c}" for n, c in sorted(outils.items())) or "aucun"),
    ]
    return "\n".join(lignes)


if __name__ == "__main__":
    print(bilan(sys.argv[1] if len(sys.argv) > 1 else ""))
