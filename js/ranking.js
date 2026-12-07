CMFuzzy.ranking = (() => {
  function evaluateRecords(config, records) {
    return records.filter(record => record.modelId === config.id && record.revision === config.revision)
      .map(record => ({...record,result:CMFuzzy.evaluation.evaluate(config,record.player)}));
  }

  function order(records) {
    return [...records].sort((a,b) => (b.result.score ?? -1) - (a.result.score ?? -1));
  }

  function sensitivity(config, records) {
    if (!config.final.profiles || !records.length) return [];
    if (config.final.profiles.every(profile => profile.output)) {
      return config.final.profiles.map(profile => {
        const top = order(records.map(record => ({
          ...record,
          result:CMFuzzy.evaluation.evaluateProfile(config,record.player,profile.id)
        }))).find(record => record.result.score !== null);
        return {label:profile.label + " · profil adapté",top};
      });
    }
    const candidates = new Set(config.final.profiles.flatMap(profile => Object.keys(profile.weights || {})));
    const labels = new Map(config.nodes.map(node => [node.id,node.label]));
    return [...candidates].map(id => {
      const variants = records.map(record => {
        const profile = config.final.profiles.find(item => item.id === record.player.profile);
        const weights = {...profile.weights};
        const donor = Object.keys(weights).find(key => key !== id && weights[key] >= 10);
        if (donor && Object.hasOwn(weights,id)) {
          weights[id] += 10;
          weights[donor] -= 10;
        }
        return {...record,result:CMFuzzy.evaluation.evaluate(config,record.player,weights)};
      });
      const top = order(variants).find(record => record.result.score !== null);
      return {label:labels.get(id) + " +10",top};
    });
  }

  return {evaluateRecords,order,sensitivity};
})();
