"""Calcule des distributions de référence par percentile pour CM Fuzzy.

Ce script ne valide aucune hypothèse. Les distributions produites doivent être
étiquetées comme synthétiques ou comme basées sur des données réelles vérifiées.
"""

import argparse
import csv
import json
import math
from collections import defaultdict
from pathlib import Path

PERCENTILES = (5, 25, 50, 75, 95)


def percentile(values, p):
    if not values:
        return None
    ordered = sorted(values)
    position = (len(ordered) - 1) * p / 100
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return ordered[lower]
    fraction = position - lower
    return ordered[lower] + (ordered[upper] - ordered[lower]) * fraction


def parse_number(value):
    if value is None:
        return None
    text = str(value).strip().replace("\u00a0", "").replace(" ", "")
    if not text:
        return None
    try:
        return float(text.replace(",", "."))
    except ValueError:
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", help="CSV contenant category, age_category et les colonnes de métriques")
    parser.add_argument("-o", "--output", default="references/reference.json")
    args = parser.parse_args()

    groups = defaultdict(lambda: defaultdict(list))
    with open(args.csv, "r", encoding="utf-8-sig", newline="") as source:
        sample = source.read(8192)
        source.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;")
        except csv.Error:
            dialect = csv.excel
        reader = csv.DictReader(source, dialect=dialect)
        if reader.fieldnames is None:
            raise SystemExit("CSV sans en-têtes")
        required = {"category", "age_category"}
        missing = required - set(reader.fieldnames)
        if missing:
            raise SystemExit("Colonnes obligatoires manquantes: " + ", ".join(sorted(missing)))
        metric_names = [name for name in reader.fieldnames if name not in ("category", "age_category")]
        for row in reader:
            category = row["category"].strip()
            age = row["age_category"].strip()
            if not category or not age:
                continue
            for name in metric_names:
                value = parse_number(row.get(name))
                if value is not None:
                    groups[(category, age)][name].append(value)

    result = {
        "status": "hypothese_a_calibrer",
        "source": "Aucune validation réelle n’est attestée par ce fichier.",
        "categories": {}
    }
    for (category, age), metrics in sorted(groups.items(), key=lambda item: item[0]):
        age_result = result["categories"].setdefault(category, {}).setdefault(age, {})
        for name, values in metrics.items():
            age_result[name] = {
                "count": len(values),
                **{f"p{p}": percentile(values, p) for p in PERCENTILES}
            }

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print(f"Référence écrite dans {output}.")


if __name__ == "__main__":
    main()
