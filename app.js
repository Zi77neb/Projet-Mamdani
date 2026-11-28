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
      player.showResult(config,record.result);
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
    refresh();
  }

  navigation.bind();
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
    store.addPlayers(workspace,config,[result.player]);
    save();
    refresh();
    showToast(result.score === null ? "Évaluation enregistrée sans score. Consultez la trace." : "Évaluation enregistrée.");
    return result;
  });

  modelSelect.addEventListener("change",() => selectModel(modelSelect.value));
  byId("minimum-minutes").addEventListener("input",renderResults);
  byId("ranking-profile").addEventListener("change",renderResults);
  byId("player-search").addEventListener("input",renderResults);

  const fileInput = byId("csv-file"), importStatus = byId("import-status");
  byId("import-btn").addEventListener("click",() => fileInput.click());
  byId("template-btn").addEventListener("click",() => csv.download("modele-"+config.id+"-v"+config.revision+".csv",csv.template(config)));
  fileInput.addEventListener("change",async () => {
    const file = fileInput.files[0], target = config, targetWorkspace = workspace;
    fileInput.value = "";
    if (!file) return;
    try {
      const {players,errors} = csv.parse(await file.text(),target);
      if (errors.length) {
        importStatus.textContent = "Import annulé. " + errors.join(" ");
        return;
      }
      if (workspace !== targetWorkspace) throw new Error("L’espace de travail a changé pendant la lecture.");
      store.addPlayers(workspace,target,players);
      save();
      refresh();
      importStatus.textContent = players.length+" joueur(s) importé(s) pour "+target.label+" v"+target.revision+".";
    } catch (error) {
      importStatus.textContent = error.message;
    }
  });

  byId("export-csv").addEventListener("click",() => csv.download("classement-"+config.id+"-v"+config.revision+".csv",csv.report(config,visible)));
  byId("export-pdf").addEventListener("click",() => window.print());

  selectModel();
  warnings.textContent = restored.warning || "";
})();
