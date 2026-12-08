CMFuzzy.reference = (() => {
  const metadata = ["position", "age_category", "league", "season", "club", "country", "age", "reference_value"];
  const required = ["position", "age_category", "league", "season"];
  const recruitmentLevels = new Map([
    ["écarter",1],["écarté provisoirement",1],["à revoir",2],
    ["suivre",3],["suivre de près",3],["recruter",4]
  ]);
  const normalize = value => String(value ?? "").trim().normalize("NFC").toLocaleLowerCase("fr");
  const identity = row => JSON.stringify([row.player.name, row.position, row.age_category, row.league,
    row.season, row.club, row.country].map(normalize));

  function parse(text, config, existing = [], scale) {
    const {readRows, detectSeparator, numeric, serialize, headers} = CMFuzzy.csv;
    const [heading, ...lines] = readRows(text, detectSeparator(text));
    if (!heading || !lines.length) throw new Error("Le CSV doit contenir un en-tête et des joueurs.");
    const names = heading.values.map(value => value.trim());
    if (new Set(names).size !== names.length) throw new Error("Colonnes répétées.");
    if (required.some(key => !names.includes(key))) throw new Error("Colonnes requises : " + required.join(", "));
    const unknown = names.filter(name => !metadata.includes(name) && !headers(config).includes(name));
    if (unknown.length) throw new Error("Colonnes inconnues : " + unknown.join(", "));
    const indexes = names.map((name, index) => metadata.includes(name) ? -1 : index).filter(index => index >= 0);
    const inputHeaders = indexes.map(index => names[index]);
    const seen = new Set(existing.map(identity));
    const rows = [], errors = [];
    for (const {line, values} of lines) {
      try {
        if (values.length !== names.length) throw new Error("Nombre de colonnes incorrect.");
        const row = Object.fromEntries(metadata.map(key => [key, values[names.indexOf(key)]?.trim() || ""]));
        if (required.some(key => !row[key])) throw new Error("Poste, catégorie, ligue et saison obligatoires.");
        if (![config.id, config.label, "Milieu central"].map(normalize).includes(normalize(row.position))) {
          throw new Error("Poste incompatible avec le modèle de milieu central.");
        }
        row.position = config.id;
        const level = row.reference_value;
        row.reference_value = level ? numeric(level) : null;
        if (scale === "ordinal" && level && !Number.isFinite(row.reference_value)) {
          row.reference_value = recruitmentLevels.get(normalize(level));
          if (Number.isFinite(row.reference_value)) row.reference_label = level;
        }
        if (row.reference_value !== null && !Number.isFinite(row.reference_value)) throw new Error("Valeur de référence invalide.");
        if (row.reference_value !== null && ((scale === "score" && (row.reference_value < 0 || row.reference_value > 100)) ||
          (scale === "rank" && row.reference_value < 1))) throw new Error("Valeur hors de l’échelle de référence sélectionnée.");
        row.age = row.age ? numeric(row.age) : null;
        if (row.age !== null && (!Number.isInteger(row.age) || row.age < 0 || row.age > 120)) throw new Error("Âge invalide.");
        const parsed = CMFuzzy.csv.parse(serialize([inputHeaders, indexes.map(index => values[index])]), config);
        if (parsed.errors.length) throw new Error(parsed.errors[0].replace(/^Ligne \d+ : /, ""));
        row.player = parsed.players[0];
        const key = identity(row);
        if (seen.has(key)) throw new Error("Joueur en double pour ce poste, cette catégorie, cette ligue, cette saison et ce club.");
        seen.add(key);
        rows.push(row);
      } catch (error) {
        errors.push("Ligne " + line + " : " + error.message);
      }
    }
    return {rows, errors};
  }

  function evaluate(config, dataset) {
    if (!dataset) return [];
    return dataset.rows.map(row => {
      try {
        return {...row, score:CMFuzzy.evaluation.evaluate(config, row.player).score, error:""};
      } catch (error) {
        return {...row, score:null, error:error.message};
      }
    });
  }

  function percentile(score, rows) {
    const scores = rows.map(row => row.score).filter(Number.isFinite);
    if (!Number.isFinite(score) || !scores.length) return null;
    return 100 * (scores.filter(value => value < score).length + scores.filter(value => value === score).length / 2) / scores.length;
  }

  function quantile(scores, fraction) {
    const values = scores.filter(Number.isFinite).sort((a,b) => a-b);
    if (!values.length) return null;
    const i = (values.length - 1) * fraction;
    return values[Math.floor(i)] + (i % 1) * (values[Math.ceil(i)] - values[Math.floor(i)]);
  }

  function ranks(values) {
    const sorted = [...values].sort((a,b) => a-b);
    return values.map(value => (sorted.indexOf(value) + sorted.lastIndexOf(value)) / 2);
  }

  function compare(rows, scale) {
    const pairs = rows.filter(row => Number.isFinite(row.score) && Number.isFinite(row.reference_value)).map(row => ({
      ...row, gap:scale === "score" && row.reference_value >= 0 && row.reference_value <= 100 ? row.score - row.reference_value : null
    }));
    const xs = ranks(pairs.map(row => row.score));
    const ys = ranks(pairs.map(row => row.reference_value));
    const center = (xs.length - 1) / 2;
    const covariance = xs.reduce((sum,x,i) => sum + (x-center)*(ys[i]-center),0);
    const variance = values => values.reduce((sum,x) => sum + (x-center)**2,0);
    const denominator = Math.sqrt(variance(xs) * variance(ys));
    const errors = pairs.filter(row => row.gap !== null).sort((a,b) => Math.abs(b.gap) - Math.abs(a.gap));
    return {pairs, errors, rho: denominator ? covariance / denominator : null,
      mae:errors.length ? errors.reduce((sum,row) => sum + Math.abs(row.gap),0) / errors.length : null};
  }

  function template(config, synthetic = false) {
    const {readRows, serialize, headers} = CMFuzzy.csv;
    const heading = [...headers(config), ...metadata];
    if (!synthetic) return serialize([heading]);
    const prototype = readRows(CMFuzzy.csv.template(config))[1].values;
    const values = [[77,62],[82,71],[89,79],[91,83],[80,67],[87,74]];
    const rows = values.map(([passing, real], i) => {
      const row = [...prototype];
      const set = (key, value) => {
        const index = heading.indexOf(key);
        if (index >= 0) row[index] = value;
      };
      set("name", "Profil synthétique " + (i+1));
      const attempted = Number(row[heading.indexOf("raw_passes_attempted")]);
      if (Number.isFinite(attempted)) set("raw_passes_completed", Math.round(attempted * passing / 100));
      set("raw_prog_passes_total", 40 + i * 12);
      set("raw_prog_carries_total", 18 + i * 8);
      set("raw_sca_total", 8 + i * 8);
      set("position", config.id);
      set("age_category", i < 4 ? "U19" : "U17");
      set("league", i < 4 ? "Ligue synthétique A" : "Ligue synthétique B");
      set("season", "2026–2027");
      set("club", "Club synthétique " + (i % 2 + 1));
      set("country", "Pays fictif");
      set("age", i < 4 ? 18 : 16);
      set("reference_value", real);
      return row;
    });
    return serialize([heading, ...rows]);
  }

  return {parse, evaluate, percentile, quantile, compare, template, normalize};
})();
