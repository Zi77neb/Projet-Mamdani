CMFuzzy.model = (() => {
  const ID = /^[a-z][a-z0-9_-]*$/;
  const reserved = new Set(["constructor", "prototype", "__proto__", "name", "minutes", "profile"]);
  const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const finite = Number.isFinite;
  const text = value => typeof value === "string" && value.trim().length > 0;
  const range = value => Array.isArray(value) && value.length === 2 && value.every(finite)
    && value[0] < value[1] && finite(value[1] - value[0]);
  const validId = id => typeof id === "string" && ID.test(id) && !reserved.has(id);

  function requireValue(valid, message) {
    if (!valid) throw new Error(message);
  }

  function validateTerms(terms, bounds, context) {
    requireValue(Array.isArray(terms) && terms.length > 0, context + " : ajoutez au moins une catégorie.");
    const ids = new Set();
    for (const term of terms) {
      requireValue(object(term) && validId(term.id) && text(term.label) && !ids.has(term.id),
        context + " : identifiant de catégorie absent, invalide ou répété.");
      const points = term.points;
      requireValue(Array.isArray(points) && [3, 4].includes(points.length)
        && points.every((value, i) => finite(value) && value >= bounds[0] && value <= bounds[1]
          && (i === 0 || value >= points[i - 1])) && points[0] < points.at(-1),
        context + " / " + term.id + " : saisissez 3 ou 4 points ordonnés dans la plage.");
      if (points.length === 3) {
        requireValue(points[0] < points[1] && points[1] < points[2],
          context + " / " + term.id + " : le sommet du triangle doit être entre ses extrémités.");
      }
      ids.add(term.id);
    }
    return ids;
  }

  function validate(config) {
    requireValue(object(config) && validId(config.id) && text(config.label)
      && Number.isInteger(config.revision) && config.revision > 0, "Poste : identifiant, libellé ou version invalide.");
    requireValue(Array.isArray(config.metrics) && config.metrics.length && Array.isArray(config.nodes),
      "Définissez au moins une métrique et la liste des étapes de calcul.");
    requireValue(config.minimumMinutes === undefined ||
      (Number.isInteger(config.minimumMinutes) && config.minimumMinutes >= 0), "Le seuil de minutes doit être un entier positif ou nul.");

    // Données brutes saisies (comptages)
    const rawIds = new Set();
    requireValue(config.raw === undefined || Array.isArray(config.raw), "Les données brutes doivent être une liste.");
    for (const item of config.raw ?? []) {
      requireValue(object(item) && validId(item.id) && text(item.label) && range(item.range) && !rawIds.has(item.id),
        "Donnée brute : identifiant, libellé ou plage absent, invalide ou répété.");
      if (item.optional !== undefined) requireValue(typeof item.optional === "boolean", item.id + " : optionnalité invalide.");
      if (item.example !== undefined) requireValue(finite(item.example)
        && item.example >= item.range[0] && item.example <= item.range[1], item.id + " : exemple hors plage.");
      rawIds.add(item.id);
    }

    const variables = new Map();
    function add(variable, kind) {
      requireValue(object(variable) && validId(variable.id) && text(variable.label) && !variables.has(variable.id)
        && !rawIds.has(variable.id),
        kind + " : identifiant ou libellé absent, invalide ou répété.");
      requireValue(range(variable.range), variable.id + " : plage invalide.");
      if (variable.scale !== undefined) requireValue(range(variable.scale), variable.id + " : échelle de normalisation invalide.");
      const bounds = variable.scale ? [0, 100] : variable.range;
      const terms = validateTerms(variable.terms, bounds, variable.id);
      return { terms, bounds };
    }
    for (const metric of config.metrics) {
      const variable = add(metric, "Métrique");
      requireValue(typeof metric.unit === "string", metric.id + " : unité invalide.");
      if (metric.direction !== undefined) requireValue(["higher","lower"].includes(metric.direction) && (metric.scale || metric.direction === "higher"),
        metric.id + " : le sens lower demande une échelle de normalisation.");
      if (metric.example !== undefined) requireValue(finite(metric.example)
        && metric.example >= metric.range[0] && metric.example <= metric.range[1], metric.id + " : exemple hors plage.");
      if (metric.from !== undefined) {
        requireValue(object(metric.from), metric.id + " : formule invalide.");
        const {type, num, den, of, possession} = metric.from;
        requireValue(type === "ratio" ? rawIds.has(num) && rawIds.has(den) && num !== den
          : type === "per90" ? rawIds.has(of)
          : type === "padj" ? rawIds.has(of) && rawIds.has(possession)
          : false, metric.id + " : formule invalide (donnée brute inconnue).");
      }
      variables.set(metric.id, variable);
    }
    for (const node of config.nodes) {
      const variable = add(node, "Étape");
      const isDerived = node.combine !== undefined;
      if (isDerived) {
        requireValue(node.rules === undefined && object(node.combine) && Object.keys(node.combine).length,
          node.id + " : la combinaison doit avoir au moins un coefficient et exclut les règles.");
        for (const [id, coefficient] of Object.entries(node.combine)) {
          requireValue(variables.has(id) && finite(coefficient), node.id + " : coefficient ou entrée invalide (" + id + ").");
        }
      } else {
        requireValue(!node.scale && Array.isArray(node.rules) && node.rules.length,
          node.id + " : une étape Mamdani demande des règles et utilise directement sa plage de sortie.");
        for (const [i, rule] of node.rules.entries()) {
          const context = node.id + " / règle " + (i + 1);
          requireValue(object(rule) && object(rule.when) && Object.keys(rule.when).length
            && variable.terms.has(rule.then) && (rule.op === undefined || ["and","or"].includes(rule.op)),
            context + " : antécédents, opérateur ou conclusion invalides.");
          for (const [id, term] of Object.entries(rule.when)) {
            requireValue(variables.get(id)?.terms.has(term), context + " : entrée ou niveau inconnu (" + id + " / " + term + ").");
          }
        }
      }
      variables.set(node.id, {...variable,inferred:!isDerived});
    }

    const isScore = output => output?.inferred && output.bounds[0] === 0 && output.bounds[1] === 100;
    if (config.decision !== undefined) {
      const {minimumReliability,recruit,follow,review} = config.decision ?? {};
      requireValue([minimumReliability,recruit,follow,review].every(value => finite(value) && value >= 0 && value <= 100) &&
        recruit >= follow && follow >= review, "Seuils de décision invalides.");
    }
    const final = config.final;
    requireValue(object(final), "Définissez le résultat final.");
    validateTerms(final.categories, [0,100], "Catégories finales");
    if (final.output !== undefined) {
      requireValue(isScore(variables.get(final.output)) && final.profiles === undefined,
        "La sortie finale doit être une étape Mamdani sur 0–100 et exclut les profils.");
    } else {
      requireValue(Array.isArray(final.profiles) && final.profiles.length, "Ajoutez au moins un profil.");
      const ids = new Set();
      for (const profile of final.profiles) {
        requireValue(object(profile) && validId(profile.id) && text(profile.label) && !ids.has(profile.id),
          "Profil invalide ou répété.");
        ids.add(profile.id);
        if (profile.output !== undefined) {
          // Profil à score flou : une étape Mamdani dédiée, sans poids
          requireValue(profile.weights === undefined && isScore(variables.get(profile.output)),
            profile.id + " : la sortie doit être une étape Mamdani sur 0–100, sans poids.");
          continue;
        }
        requireValue(object(profile.weights) && Object.keys(profile.weights).length, profile.id + " : sortie floue ou poids absents.");
        for (const [id, weight] of Object.entries(profile.weights)) {
          requireValue(isScore(variables.get(id)) && finite(weight) && weight >= 0 && weight <= 100,
            profile.id + " : le poids de " + id + " doit être entre 0 et 100, pour une sortie Mamdani sur 0–100.");
        }
        requireValue(Math.abs(Object.values(profile.weights).reduce((sum, value) => sum + value, 0) - 100) < 1e-8,
          profile.id + " : la somme des poids doit valoir 100 %.");
      }
    }
    return config;
  }

  // Calcule une métrique depuis les données brutes ; null si le dénominateur est nul.
  function computeMetric(metric, raw, minutes) {
    const {type, num, den, of, possession} = metric.from;
    if (type === "ratio") return finite(raw[den]) && raw[den] > 0 && finite(raw[num])
      ? 100 * raw[num] / raw[den] : null;
    if (type === "per90") return minutes > 0 && finite(raw[of]) ? raw[of] * 90 / minutes : null;
    if (type === "padj") {
      if (!finite(raw[of]) || !finite(raw[possession]) || raw[possession] >= 100) return null;
      return raw[of] * 50 / (100 - raw[possession]);
    }
    return null;
  }

  function validatePlayer(config, input) {
    requireValue(object(input) && text(input.name), "Indiquez le nom du joueur.");
    requireValue(Number.isInteger(input.minutes) && input.minutes >= 0, "Indiquez un nombre entier de minutes positif ou nul.");
    const profiles = config.final.profiles;
    requireValue(!profiles || profiles.some(profile => profile.id === input.profile), "Profil inconnu pour ce poste.");
    const rawInput = input.raw ?? {}, direct = input.metrics ?? {};
    requireValue(object(rawInput) && object(direct), "Les valeurs saisies sont absentes.");

    const errors = [];
    const raw = {};
    for (const item of config.raw ?? []) {
      const value = rawInput[item.id];
      if (value === null || value === undefined || value === "" || Number.isNaN(value)) {
        if (!item.optional) errors.push(item.label + " : donnée obligatoire manquante.");
      } else if (!finite(value) || value < item.range[0] || value > item.range[1]) {
        errors.push(item.label + " : valeur attendue entre " + item.range.join(" et "));
      } else raw[item.id] = value;
    }
    for (const metric of config.metrics) {
      if (metric.from?.type === "ratio" && raw[metric.from.num] > raw[metric.from.den]) {
        errors.push("Incohérence : « " + metric.label + " » (numérateur supérieur au dénominateur).");
      }
    }
    const metrics = {};
    if (!errors.length) {
      for (const metric of config.metrics) {
        const value = metric.from ? computeMetric(metric, raw, input.minutes) : direct[metric.id];
        if (value === null) metrics[metric.id] = null; // dénominateur nul : métrique indisponible
        else if (!finite(value) || value < metric.range[0] || value > metric.range[1]) {
          errors.push(metric.label + " : valeur attendue entre " + metric.range.join(" et ") + (metric.unit ? " " + metric.unit : ""));
        } else metrics[metric.id] = value;
      }
    }
    requireValue(!errors.length, errors.join(" · "));
    const context = {};
    for (const key of ["age_category", "league", "season", "position"]) {
      if (text(input.context?.[key])) context[key] = input.context[key].trim();
    }
    if (Number.isInteger(input.context?.age) && input.context.age >= 0 && input.context.age <= 120) context.age = input.context.age;
    return { name: input.name.trim(), minutes: input.minutes, profile: profiles ? input.profile : null, raw, metrics,
      ...(Object.keys(context).length ? {context} : {}) };
  }

  return { validate, validatePlayer };
})();