CMFuzzy.evaluation = (() => {
  const { clamp, classify, degrees, infer } = CMFuzzy.fuzzy;

  function measured(variable, raw) {
    const bounds = variable.scale ? [0,100] : variable.range;
    if (raw === null) return {id:variable.id,label:variable.label,unit:variable.unit || "",bounds,
      raw:null,value:null,degrees:{},category:null};
    let value = raw;
    if (variable.scale) {
      const [min,max] = variable.scale;
      value = clamp((raw - min) / (max - min) * 100, 0, 100);
      if (variable.direction === "lower") value = 100 - value;
    }
    return {id:variable.id,label:variable.label,unit:variable.unit || "",bounds,raw,value,
      degrees:degrees(value,variable.terms),category:classify(value,variable.terms)};
  }

  function evaluate(config, input, weightOverride) {
    const player = CMFuzzy.model.validatePlayer(config, input);
    const variables = Object.create(null);
    for (const metric of config.metrics) variables[metric.id] = measured(metric, player.metrics[metric.id]);

    const warnings = [];
    for (const node of config.nodes) {
      const inputs = node.combine ? Object.keys(node.combine)
        : [...new Set(node.rules.flatMap(rule => Object.keys(rule.when)))];
      const unavailable = inputs.filter(id => variables[id].value === null);
      if (unavailable.length) {
        variables[node.id] = { ...measured(node,null), rules:[] };
        warnings.push(node.label + " : entrées indisponibles (" + unavailable.join(", ") + ").");
        continue;
      }
      if (node.combine) {
        const raw = Object.entries(node.combine).reduce((sum, [id, weight]) => sum + variables[id].raw * weight, 0);
        if (!Number.isFinite(raw) || raw < node.range[0] || raw > node.range[1]) {
          variables[node.id] = measured(node,null);
          warnings.push(node.label + " : résultat dérivé hors plage.");
        } else variables[node.id] = measured(node, raw);
      } else {
        const result = infer(node, variables);
        variables[node.id] = { ...measured(node, result.value), rules: result.rules };
        if (result.value === null) warnings.push(node.label + " : aucune sortie floue calculable pour ces entrées.");
      }
    }
    const profile = config.final.profiles?.find(item => item.id === player.profile);
    const weights = weightOverride || profile?.weights;
    const contributions = Object.entries(weights || {}).map(([id, weight]) => ({
      id, label: variables[id].label, score: variables[id].value, weight,
      points: weight === 0 ? 0 : variables[id].value === null ? null : variables[id].value * weight / 100
    }));
    const global = weights
      ? contributions.some(item => item.points === null) ? null : contributions.reduce((sum, item) => sum + item.points, 0)
      : variables[config.final.output].value;
    const score = global === null ? null : clamp(global, 0, 100);
    const category = score === null ? null : classify(score, config.final.categories);
    if (score !== null && !category) warnings.push("Le score ne correspond à aucune catégorie finale configurée.");
    return { player, score, category, variables, contributions, warnings };
  }

  return { evaluate };
})();
