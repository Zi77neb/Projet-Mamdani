CMFuzzy.referenceView = (() => {
  const {byId, escape:e, format, options} = CMFuzzy.dom;
  const core = CMFuzzy.reference;
  let config, workspace, pending;
  const datasets = () => workspace.references ?? [];
  const selected = () => datasets().find(dataset => dataset.id === byId("reference-dataset").value);
  const token = value => value ?? "—";
  const table = (headings, rows) => '<table><thead><tr>' + headings.map(value => '<th scope="col">'+e(value)+'</th>').join("") +
    '</tr></thead><tbody>' + rows.map(row => '<tr>'+row.map(value => '<td>'+e(token(value))+'</td>').join("")+'</tr>').join("") + '</tbody></table>';

  function cohort(player, model = config) {
    const dataset = selected();
    const context = player.context ?? {};
    if (!dataset || !context.league || !context.age_category) return {dataset, rows:[], percentile:null};
    const rows = core.evaluate(model, dataset).filter(row => core.normalize(row.league) === core.normalize(context.league) &&
      core.normalize(row.age_category) === core.normalize(context.age_category) && row.player.profile === player.profile);
    const score = CMFuzzy.evaluation.evaluate(model, player).score;
    return {dataset, rows, percentile:core.percentile(score, rows)};
  }

  function scatter(pairs) {
    if (!pairs.length) return "";
    const low = Math.min(...pairs.map(row => row.reference_value));
    const span = Math.max(...pairs.map(row => row.reference_value)) - low || 1;
    return '<svg viewBox="0 0 480 225" role="img" aria-label="Nuage de points : score modèle en abscisse et valeur de référence en ordonnée">' +
      '<path d="M52 15V180H450" fill="none" stroke="currentColor"/>' +
      '<text x="180" y="215" fill="currentColor">Score modèle (0–100)</text><text x="54" y="13" fill="currentColor">Référence</text>' +
      '<text x="20" y="181" fill="currentColor">'+e(format(low))+'</text><text x="12" y="26" fill="currentColor">'+e(format(low+span))+'</text>' +
      pairs.map(row => '<circle cx="'+(52+3.98*row.score)+'" cy="'+(180-154*(row.reference_value-low)/span)+'" r="5" fill="#306da5"><title>'+e(row.player.name)+'</title></circle>').join("") + '</svg>';
  }

  function renderResults() {
    const dataset = selected();
    const all = core.evaluate(config, dataset);
    byId("reference-source").textContent = dataset ? [dataset.source, dataset.license].join(" · ") : "Aucun jeu de données sélectionné.";
    for (const [key, values] of [["league", all.map(row => row.league)], ["category", all.map(row => row.age_category)],
      ["profile", all.map(row => row.player.profile).filter(Boolean)]]) {
      const items = [...new Set(values)].sort().map(value => [value, config.final.profiles?.find(profile => profile.id === value)?.label ?? value]);
      options(byId("reference-"+key), [["","Toutes les valeurs"], ...items]);
    }
    const matches = (id, value) => !byId("reference-"+id).value || byId("reference-"+id).value === value;
    const rows = all.filter(row => matches("league",row.league) && matches("category",row.age_category) && matches("profile",row.player.profile));
    const comparison = core.compare(rows, dataset?.scale);
    const groups = new Map();
    for (const row of rows) {
      const key = JSON.stringify([row.league, row.age_category]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row.score);
    }
    byId("reference-results").innerHTML = dataset ? '<h3>Distribution des scores</h3>' +
      table(["Ligue","Catégorie","Scores calculés","P5","P25","P50","P75","P95"], [...groups].map(([key,scores]) =>
        [...JSON.parse(key),scores.filter(Number.isFinite).length,...[.05,.25,.5,.75,.95].map(p => format(core.quantile(scores,p))) ])) +
      '<h3>Modèle et valeur de référence</h3><p>Spearman ρ = '+e(format(comparison.rho))+
      ' · erreur absolue moyenne = '+e(format(comparison.mae))+' · '+comparison.pairs.length+' paire(s).</p>'+
      (dataset.scale === "rank" ? '<p>Un rang faible indique un meilleur classement. Une relation concordante donne un ρ négatif.</p>' : '')+
      scatter(comparison.pairs) + table(["Joueur","Ligue","Catégorie","Score modèle","Valeur de référence","Écart signé","État"],
        rows.map(row => [row.player.name,row.league,row.age_category,format(row.score),row.reference_label || format(row.reference_value),
          format(comparison.pairs.find(pair => pair.player === row.player)?.gap),row.error || (row.score === null ? "Score indisponible" : "Calculé")])) +
      '<h3>Plus grands écarts absolus sur 100</h3>'+table(["Joueur","Écart signé"],comparison.errors.slice(0,5).map(row => [row.player.name,format(row.gap)])) : "";
  }

  function refresh(model, space) {
    pending = null;
    byId("reference-preview").replaceChildren();
    config = model;
    workspace = space;
    options(byId("reference-dataset"), datasets().length ? datasets().map(dataset => [dataset.id,dataset.label]) : [["","Aucun jeu"]]);
    renderResults();
  }

  function preview(candidate, sample, save) {
    const result = core.parse(sample, config, [], candidate.scale);
    pending = {...candidate, rows:result.rows};
    const panel = byId("reference-preview");
    panel.innerHTML = '<p>'+result.rows.length+' ligne(s) valide(s), '+result.errors.length+' erreur(s).</p>'+
      (result.errors.length ? '<ul>'+result.errors.map(error => '<li>'+e(error)+'</li>').join("")+'</ul>' : '') +
      table(["Joueur","Ligue","Catégorie","Saison","Score modèle"],core.evaluate(config,pending).slice(0,20).map(row =>
        [row.player.name,row.league,row.age_category,row.season,format(row.score)])) +
      '<button type="button" id="reference-confirm" '+(result.errors.length || !result.rows.length ? "disabled" : "")+'>Confirmer l’import</button> '+
      '<button type="button" id="reference-cancel">Annuler</button>';
    byId("reference-cancel").onclick = () => {pending = null; panel.replaceChildren();};
    byId("reference-confirm").onclick = () => {
      if (!pending || result.errors.length) return;
      const previous = datasets().find(dataset => core.normalize(dataset.label) === core.normalize(pending.label));
      if (previous) {panel.textContent = "Un jeu de ce nom existe déjà. Choisissez un nom distinct."; return;}
      const id = globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + "-" + Math.random().toString(36).slice(2);
      workspace.references = [...datasets(),{...pending,id}];
      refresh(config,workspace);
      byId("reference-dataset").value = id;
      renderResults();
      save();
    };
  }

  function bind(save) {
    for (const key of ["dataset","league","category","profile"]) byId("reference-"+key).onchange = renderResults;
    byId("reference-template").onclick = () => CMFuzzy.csv.download("reference-v"+config.revision+".csv",core.template(config));
    byId("reference-synthetic").onclick = () => {
      try {
        preview({label:"Exemple synthétique",source:"Scénarios fictifs CM Fuzzy",license:"CC0-1.0 · données synthétiques",scale:"score"},
          core.template(config,true),save);
      } catch (error) {byId("reference-preview").textContent = error.message;}
    };
    byId("reference-import").onsubmit = async event => {
      event.preventDefault();
      pending = null;
      const model = config, space = workspace;
      const data = new FormData(event.currentTarget);
      const fields = Object.fromEntries(["label","source","license","scale"].map(key => [key,String(data.get(key)).trim()]));
      try {
        if (Object.values(fields).some(value => !value)) throw new Error("Renseignez le nom, la source et la licence.");
        const contents = await data.get("file").text();
        if (model === config && space === workspace) preview(fields,contents,save);
      } catch (error) {byId("reference-preview").textContent = error.message;}
    };
  }

  return {refresh,bind,cohort};
})();
