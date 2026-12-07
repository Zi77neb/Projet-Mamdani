"""Validation hors ligne du modèle CM à partir d'un CSV réel.

Colonnes minimales: name, score, coach_rank. Les colonnes recommended,
category et coach_category sont facultatives.
"""

import argparse
import csv
import math
from collections import Counter


def numeric(value):
    try:
        return float(str(value).strip().replace(" ", "").replace("\u00a0", "").replace(",", "."))
    except (TypeError, ValueError):
        return None


def ranks(values):
    groups = {}
    indexed = sorted(enumerate(values), key=lambda item: item[1])
    i = 0
    while i < len(indexed):
        j = i
        while j + 1 < len(indexed) and indexed[j + 1][1] == indexed[i][1]:
            j += 1
        average = (i + 1 + j + 1) / 2
        for position in range(i, j + 1):
            _, original = indexed[position]
            groups.setdefault(original, []).append(average)
        i = j + 1
    result = []
    by_original = {}
    for value in values:
        if value not in by_original:
            by_original[value] = sum(groups[value]) / len(groups[value])
    for value in values:
        result.append(by_original[value])
    return result


def spearman(xs, ys):
    if len(xs) < 2:
        return None
    rx, ry = ranks(xs), ranks(ys)
    mx, my = sum(rx)/len(rx), sum(ry)/len(ry)
    numerator = sum((x-mx)*(y-my) for x,y in zip(rx,ry))
    dx = sum((x-mx)**2 for x in rx)
    dy = sum((y-my)**2 for y in ry)
    return numerator/math.sqrt(dx*dy) if dx and dy else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", help="CSV avec score et classement des entraîneurs")
    args = parser.parse_args()

    rows = []
    with open(args.csv, "r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source, delimiter=";")
        if len(reader.fieldnames or []) == 1:
            source.seek(0)
            reader = csv.DictReader(source, delimiter=",")
        for row in reader:
            score = numeric(row.get("score"))
            coach_rank = numeric(row.get("coach_rank"))
            if score is not None and coach_rank is not None:
                rows.append(row)

    if len(rows) < 2:
        raise SystemExit("Au moins deux lignes valides sont nécessaires.")

    scores = [numeric(row["score"] ) for row in rows]
    ranks_coach = [numeric(row["coach_rank"]) for row in rows]
    correlation = spearman(scores, ranks_coach)

    agreement = None
    if all(row.get("recommended") and row.get("coach_category") for row in rows):
        agreed = sum(row["recommended"].strip().lower() == row["coach_category"].strip().lower() for row in rows)
        agreement = agreed/len(rows)

    matrix = Counter((row.get("coach_category", ""), row.get("recommended", ""))
                     for row in rows if row.get("coach_category") and row.get("recommended"))

    print("# Résultat de validation")
    print("")
    print("Nombre de joueurs: " + str(len(rows)))
    print("Corrélation de Spearman: " + ("non calculable" if correlation is None else f"{correlation:.3f}"))
    print("Taux d’accord recommandation: " + ("non calculable" if agreement is None else f"{agreement:.1%}"))
    if matrix:
        print("Matrice coach / modèle:")
        for pair, count in sorted(matrix.items(), key=lambda item: item[0]):
            print(f"- {pair[0]} -> {pair[1]}: {count}")


if __name__ == "__main__":
    main()
