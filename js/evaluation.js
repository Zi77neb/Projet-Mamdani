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
      const optionalIds = new Set(config.metrics.filter(metric => metric.optional).map(metric => metric.id));
      const unavailable = inputs.filter(id => variables[id].value === null && !optionalIds.has(id));
      if (unavailable.length) {
        variables[node.id] = { ...measured(node,null), rules:[] };
        warnings.push(node.label + " : entrées indisponibles (" + unavailable.join(", ") + ").");
        continue;
      }
      if (node.combine) {
        const raw = Object.entries(node.combine).reduce((sum, [id, weight]) =>
          sum + (variables[id].raw ?? 0) * weight, 0);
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
    const outputId = profile?.output ?? config.final.output;
    const contributions = Object.entries(weights || {}).map(([id, weight]) => ({
      id, label: variables[id].label, score: variables[id].value, weight,
      points: weight === 0 ? 0 : variables[id].value === null ? null : variables[id].value * weight / 100
    }));
    const global = weights
      ? contributions.some(item => item.points === null) ? null : contributions.reduce((sum, item) => sum + item.points, 0)
      : variables[outputId].value;
    const score = global === null ? null : clamp(global, 0, 100);
    const category = score === null ? null : classify(score, config.final.categories);
    if (score !== null && !category) warnings.push("Le score ne correspond à aucune catégorie finale configurée.");

    const availableMetrics = config.metrics.filter(metric => player.metrics[metric.id] !== null).length;
    const completeness = config.metrics.length ? availableMetrics/config.metrics.length : 0;
    const minutesFactor = Math.min(player.minutes/1800,1);
    const reliability = Math.round((minutesFactor*60 + completeness*40));
    const margin = reliability < 60 ? 10 : reliability < 80 ? 7 : 5;
    const interval = score === null ? {low:null,high:null}
      : {low:clamp(score-margin,0,100),high:clamp(score+margin,0,100)};

    const dimensions = config.nodes.filter(node => node.dimension)
      .map(node => variables[node.id])
      .filter(variable => variable.value !== null);
    const rankedDimensions = dimensions.map(variable => ({
      label:variable.label,
      value:variable.value,
      normalized:(variable.value-variable.bounds[0])/(variable.bounds[1]-variable.bounds[0])
    })).sort((a,b)=>b.normalized-a.normalized);
    const strengths = rankedDimensions.slice(0,2).map(item=>item.label);
    const weaknesses = [...rankedDimensions].sort((a,b)=>a.normalized-b.normalized).slice(0,2).map(item=>item.label);

    const decision = config.decision || {minimumReliability:60,recruit:75,follow:60,review:45};
    let recommendation = "Écarté provisoirement";
    if (score === null || reliability < decision.minimumReliability) recommendation = "Données insuffisantes, suivre";
    else if (score >= decision.recruit) recommendation = "Recruter";
    else if (score >= decision.follow) recommendation = "Suivre de près";
    else if (score >= decision.review) recommendation = "À revoir";

    if (config.referenceStatus === "hypothese_a_calibrer") {
      warnings.push("Normalisation fixe basée sur des hypothèses à calibrer sur une population de référence.");
    }
    return { player, score, category, variables, contributions, warnings, reliability, completeness,
      interval, strengths, weaknesses, recommendation };
  }

  function evaluateProfile(config, input, profileId) {
    const profile = config.final.profiles?.find(item => item.id === profileId);
    if (!profile) throw new Error("Profil inconnu pour ce poste.");
    return evaluate(config,{...structuredClone(input),profile:profileId});
  }

  return { evaluate, evaluateProfile };
})();