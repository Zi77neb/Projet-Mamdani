(() => {
  const {csv,dashboard,evaluation,navigation,player,presentation,ranking,rankingView,rules,store} = CMFuzzy;
  const {byId,options,showToast} = CMFuzzy.dom;
  const restored = store.restore();
  let workspace = restored.workspace;
  let config;
  let evaluated = [];
  let visible = [];
  const modelSelect = byId("model-select");
  const warnings = byId("workspace-status");

  function save() { warnings.textContent = store.save(workspace); }

  function renderResults() {
    const minimum = Math.max(0,Number(byId("minimum-minutes").value) || 0);
    const profile = byId("ranking-profile").value;
    const term = byId("player-search").value.trim().toLocaleLowerCase("fr");
    const eligible = evaluated.filter(record => record.player.minutes >= minimum && (!profile || record.player.profile === profile));
    visible = ranking.order(eligible.filter(record => record.player.name.toLocaleLowerCase("fr").includes(term)));
    dashboard.render(config,eligible,config.final.profiles?.find(item => item.id === profile)?.label);
    rankingView.render(config,visible,ranking.sensitivity(config,eligible),record => {
      player.showResult(config,record.result,record);
      navigation.show("player");
    });
  }

  function refresh() {
    evaluated = ranking.evaluateRecords(config,workspace.records);
    renderResults();
  }

  function selectModel(preferred) {
    const models = workspace.models.filter(model => model.id === "cm").sort((a,b) => b.revision-a.revision);
    options(modelSelect,models.map(model => [store.modelKey(model),model.label+" · v"+model.revision]),preferred);
    config = models.find(model => store.modelKey(model) === modelSelect.value);
    player.render(config);
    rankingView.configure(config);
    rules.setDraft(config);
    presentation.renderRules(config);
    CMFuzzy.referenceView.refresh(config,workspace);
    refresh();
  }

  navigation.bind();
  CMFuzzy.referenceView.bind(save);
  CMFuzzy.editor.bind(() => config, () => workspace);
  CMFuzzy.attestation.bind(() => workspace,save);
  rules.bind({
    getWorkspace:() => workspace,
    loadWorkspace(value) {
      workspace = value;
      selectModel();
      save();
    },
    publish(draft) {
      const version = store.addModel(workspace,draft);
      selectModel(store.modelKey(version));
      save();
      return version;
    }
  });
  player.bind(() => config,input => {
    const result = evaluation.evaluate(config,input);
    const [record] = store.addPlayers(workspace,config,[result.player]);
    save();
    refresh();
    showToast(result.score === null ? "Évaluation enregistrée sans score. Consultez la trace." : "Évaluation enregistrée.");
    return {result,record};
  });

  modelSelect.addEventListener("change",() => selectModel(modelSelect.value));
  byId("minimum-minutes").addEventListener("input",renderResults);
  byId("ranking-profile").addEventListener("change",renderResults);
  byId("player-search").addEventListener("input",renderResults);

  const fileInput = byId("csv-file"), importStatus = byId("import-status");
  byId("import-btn").addEventListener("click",() => fileInput.click());
  byId("template-btn").addEventListener("click",() => csv.download("modele-"+config.id+"-v"+config.revision+".csv",csv.serialize([csv.headers(config)])));
  fileInput.addEventListener("change",async () => {
    const file = fileInput.files[0], target = config, targetWorkspace = workspace;
    fileInput.value = "";
    if (!file) return;
    byId("player-import-preview").replaceChildren();
    try {
      const {players,errors} = csv.parse(await file.text(),target);
      if (errors.length) {
        importStatus.textContent = "Import annulé. " + errors.join(" ");
        return;
      }
      if (workspace !== targetWorkspace || config !== target) throw new Error("L’espace de travail ou la révision a changé pendant la lecture.");
      const key = item => JSON.stringify([CMFuzzy.reference.normalize(item.name),item.minutes,item.profile]);
      const seen = new Set(workspace.records.filter(record => record.modelId === target.id && record.revision === target.revision)
        .map(record => key(record.player)));
      for (const [index,entry] of players.entries()) {
        if (seen.has(key(entry))) throw new Error("Enregistrement "+(index+1)+" : doublon de nom, profil et temps de jeu ("+entry.name+").");
        seen.add(key(entry));
      }
      const preview = byId("player-import-preview");
      preview.replaceChildren();
      const list = document.createElement("ul");
      for (const entry of players.slice(0,10)) {
        const item = document.createElement("li");
        item.textContent = entry.name+" · "+entry.minutes+" min · "+(entry.profile ?? "—");
        list.append(item);
      }
      const confirm = document.createElement("button");
      const cancel = document.createElement("button");
      confirm.textContent = "Confirmer l’import des joueurs";
      cancel.textContent = "Annuler";
      preview.append(list,confirm,cancel);
      importStatus.textContent = players.length+" joueur(s) prêt(s) pour "+target.label+" v"+target.revision+".";
      cancel.onclick = () => {preview.replaceChildren();importStatus.textContent = "Import annulé.";};
      confirm.onclick = () => {
        preview.replaceChildren();
        if (workspace !== targetWorkspace || config !== target) {
          importStatus.textContent = "La révision ou l’espace a changé. Relancez l’import.";
          return;
        }
        const current = new Set(workspace.records.filter(record => record.modelId === target.id && record.revision === target.revision)
          .map(record => key(record.player)));
        if (players.some(entry => current.has(key(entry)))) {
          importStatus.textContent = "Un doublon est apparu depuis l’aperçu. Relancez l’import.";
          return;
        }
        store.addPlayers(workspace,target,players);
        save();
        refresh();
        importStatus.textContent = players.length+" joueur(s) importé(s) pour "+target.label+" v"+target.revision+".";
      };
    } catch (error) {
      importStatus.textContent = error.message;
    }
  });

  byId("export-csv").addEventListener("click",() => csv.download("classement-"+config.id+"-v"+config.revision+".csv",csv.report(config,visible)));
  byId("export-results-json").onclick = () => csv.download("evaluations-v"+config.revision+".json",
    JSON.stringify(visible,null,2),"application/json");
  byId("export-players").onclick = () => csv.download("joueurs-v"+config.revision+".csv",csv.serialize([
    csv.headers(config),...visible.map(({player:entry}) => csv.headers(config).map(key => {
      const value = key.startsWith("raw_") ? entry.raw[key.slice(4)] : entry[key] ?? entry.metrics[key];
      return key === "name" ? csv.spreadsheetText(value) : value;
    }))
  ]));
  byId("export-pdf").addEventListener("click",() => window.print());

  selectModel();
  warnings.textContent = restored.warning || "";
})();
