CMFuzzy.store = (() => {
  const key = "cm-fuzzy-workspace-v1";
  const modelKey = config => config.id + "@" + config.revision;

  function verify(workspace) {
    if (!workspace || workspace.version !== 1 || !Array.isArray(workspace.models) ||
      !workspace.models.length || !Array.isArray(workspace.records)) throw new Error("Format de sauvegarde invalide.");
    const models = new Map();
    for (const config of workspace.models) {
      CMFuzzy.model.validate(config);
      const id = modelKey(config);
      if (models.has(id)) throw new Error("Version de poste répétée : " + id);
      models.set(id,config);
    }
    if (!workspace.models.some(config => config.id === "cm")) throw new Error("La sauvegarde doit inclure un modèle de milieu central (cm).");
    const records = new Set();
    for (const record of workspace.records) {
      const config = models.get(record.modelId + "@" + record.revision);
      if (!config || typeof record.id !== "string" || !record.id || records.has(record.id)) {
        throw new Error("Évaluation sans modèle associé ou identifiant répété.");
      }
      CMFuzzy.model.validatePlayer(config,record.player);
      records.add(record.id);
    }
    if (workspace.references !== undefined && (!Array.isArray(workspace.references) || workspace.references.some(dataset =>
      !dataset || typeof dataset.id !== "string" || typeof dataset.label !== "string" || !Array.isArray(dataset.rows) ||
      dataset.rows.some(row => !row?.player || typeof row.league !== "string" || typeof row.age_category !== "string")))) {
      throw new Error("Population de référence invalide.");
    }
    return workspace;
  }

  function restore() {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const workspace = verify(JSON.parse(stored));
        const current = CMFuzzy.data.models.find(model => model.id === "cm");
        let migrated = false;
        if (current) {
          if (!workspace.models.some(model => model.id === "cm" && model.revision === current.revision)) {
            workspace.models.push(structuredClone(current)); migrated = true;
          }
        }
        if (migrated) localStorage.setItem(key, JSON.stringify(workspace));
        return {workspace:verify(workspace)};
      }
    } catch (error) {
      return {workspace:defaults(),warning:"Stockage local indisponible ou illisible. " + error.message};
    }
    return {workspace:defaults()};
  }

  function defaults() {
    const {models,samples} = CMFuzzy.data;
    return structuredClone({version:1,models,records:samples});
  }

  function save(workspace) {
    try {
      localStorage.setItem(key,JSON.stringify(workspace));
      return "";
    } catch {
      return "Sauvegarde locale indisponible. Exportez l’espace en JSON pour conserver les données.";
    }
  }

  function addModel(workspace, config) {
    if (config.id !== "cm") throw new Error("CM Fuzzy accepte les modèles de milieu central (identifiant cm).");
    const revision = Math.max(0,...workspace.models.filter(item => item.id === config.id).map(item => item.revision)) + 1;
    const version = CMFuzzy.model.validate({...structuredClone(config),revision});
    workspace.models.push(version);
    return version;
  }

  function addPlayers(workspace, config, players) {
    const records = players.map(entry => ({
      id:globalThis.crypto?.randomUUID?.() || String(Date.now()) + "-" + Math.random().toString(36).slice(2),
      modelId:config.id, revision:config.revision, createdAt:new Date().toISOString(), player:CMFuzzy.model.validatePlayer(config,entry)
    }));
    workspace.records.push(...records);
    return records;
  }

  return {modelKey,verify,restore,save,addModel,addPlayers};
})();
