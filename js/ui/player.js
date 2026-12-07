CMFuzzy.player = (() => {
  const {byId,escape:e,format,options} = CMFuzzy.dom;
  const form = byId("player-form");

  const field = (name, label, range, example, unit, optional = false) => `
      <label>${e(label)} ${unit ? '('+e(unit)+')' : ""}${optional ? ' · Facultatif' : ''}
        <input type="number" name="${e(name)}" min="${range[0]}" max="${range[1]}" step="any" ${optional ? '' : 'required'}
          value="${example ?? ""}">
        <small>Plage : ${format(range[0])} à ${format(range[1])}</small>
      </label>`;

  function render(config) {
    byId("player-model").textContent = config.label + " · version " + config.revision;
    const profiles = config.final.profiles || [];
    byId("player-profile-field").hidden = !profiles.length;
    options(byId("profile-select"),profiles.map(profile => [profile.id,profile.label]));
    form.elements.namedItem("minutes").value = config.minimumMinutes ?? 0;
    // Données brutes (comptages) puis métriques saisies directement (sans formule)
    const rawFields = (config.raw ?? []).map(item => field("raw_" + item.id, item.label, item.range, item.example, "", item.optional)).join("");
    const directFields = config.metrics.filter(metric => !metric.from)
      .map(metric => field(metric.id, metric.label, metric.range, metric.example, metric.unit)).join("");
    byId("player-fields").innerHTML = rawFields + directFields;
    byId("player-feedback").textContent = "";
    byId("player-result").innerHTML = '<div class="empty-state"><h3>Aucune évaluation</h3><p>Renseignez les données puis calculez l’adéquation au poste.</p></div>';
  }

  // Formule lisible : « 410 / 500 × 100 = 82 % »
  function formulaText(metric, player) {
    if (!metric?.from) return "";
    const {type,num,den,of,possession} = metric.from, raw = player.raw, value = player.metrics[metric.id];
    if (value === null) return "formule non calculable (donnée manquante ou dénominateur nul)";
    if (type === "ratio") return format(raw[num]) + " / " + format(raw[den]) + " × 100 = " + format(value) + " " + metric.unit;
    if (type === "padj") return format(raw[of]) + " × 50 / (100 − " + format(raw[possession]) + ") = " + format(value) + " " + metric.unit;
    return format(raw[of]) + " × 90 / " + format(player.minutes) + " min = " + format(value) + " " + metric.unit;
  }

  function showResult(config, result) {
    const variables = new Map([...config.metrics,...config.nodes].map(variable => [variable.id,variable]));
    // Meilleure et moins bonne dimension : uniquement les étapes marquées « dimension »
    const outputs = config.nodes.filter(node => node.dimension)
      .map(node => result.variables[node.id]).filter(value => value.value !== null)
      .sort((a,b) => (b.value-b.bounds[0])/(b.bounds[1]-b.bounds[0]) - (a.value-a.bounds[0])/(a.bounds[1]-a.bounds[0]));
    function rulesFor(value) {
      const termLabel = (id,term) => variables.get(id).terms.find(item => item.id === term)?.label || term;
      return value.rules.map(rule => {
        const connector = rule.op === "or" ? " OU " : " ET ";
        const premise = Object.entries(rule.when)
          .map(([id,term]) => variables.get(id).label + " = " + termLabel(id,term)).join(connector);
        return '<li>SI ' + e(premise) + ' ALORS ' + e(termLabel(value.id,rule.then))
          + ' · activation ' + format(rule.activation) + '</li>';
      }).join("");
    }
    const profileScores = (config.final.profiles || []).map(profile => {
      const evaluated = CMFuzzy.evaluation.evaluateProfile(config,result.player,profile.id);
      return {profile,evaluated};
    }).filter(item => item.evaluated.score !== null)
      .sort((a,b)=>b.evaluated.score-a.evaluated.score);
    const rawItems = (config.raw ?? []).map(item =>
      '<li>' + e(item.label) + ' : ' + format(result.player.raw[item.id]) + '</li>').join("");
    byId("player-result").innerHTML = `
      <div class="result-score"><h2>${e(result.player.name)}</h2>
        <strong class="score">${result.score === null ? "—" : format(result.score)}</strong>
        <p>${result.score === null ? "Score non calculable" : "/ 100 · " + e(result.category?.label || "Sans catégorie")}</p>
        <p>${e(config.label)} · v${config.revision} · ${result.player.minutes} min</p>
      </div>
      <div class="detail-block">
        <div><span>Fiabilité</span><strong>${format(result.reliability)} %</strong></div>
        <div><span>Intervalle</span><strong>${result.interval.low === null ? '—' : format(result.interval.low)+' – '+format(result.interval.high)}</strong></div>
        <div><span>Décision</span><strong>${e(result.recommendation)}</strong></div>
      </div>
      <div class="interpretation-grid">
        <div><span>Points forts</span><strong>${result.strengths.length ? result.strengths.map(e).join(", ") : 'Aucun dimension calculable'}</strong></div>
        <div><span>Points à renforcer</span><strong>${result.weaknesses.length ? result.weaknesses.map(e).join(", ") : 'Aucune dimension calculable'}</strong></div>
      </div>
      ${profileScores.length ? '<h3>Profils tactiques adaptés</h3><ul>'+profileScores.map(({profile,evaluated},index) =>
        '<li>'+e(profile.label)+' : <strong>'+format(evaluated.score)+' / 100</strong>'+ (index === 0 ? ' · meilleur profil Mamdani' : '')+'</li>').join("")+'</ul>' : ""}
      ${result.warnings.length ? '<ul class="evaluation-warnings">'+result.warnings.map(warning => '<li>'+e(warning)+'</li>').join("")+'</ul>' : ""}
      ${outputs.length > 1 ? '<p><strong>Dimension la mieux notée</strong> · '+e(outputs[0].label)
        +'<br><strong>Dimension la moins bien notée</strong> · '+e(outputs.at(-1).label)+'</p>' : ""}
      ${result.contributions.length ? '<h3>Contributions au score</h3><ul>'+result.contributions.map(item =>
        '<li>'+e(item.label)+' : '+format(item.score)+' × '+format(item.weight)+' % = <strong>'+format(item.points)+' point(s)</strong></li>').join("")+'</ul>' : ""}
      ${rawItems ? '<details><summary>Données brutes saisies</summary><ul>'+rawItems+'</ul></details>' : ""}
      <h3>Trace du calcul</h3>
      ${Object.values(result.variables).map(value => {
        const formula = formulaText(variables.get(value.id), result.player);
        return `
        <details>
          <summary>${e(value.label)} · ${format(value.value)}${value.category ? ' · '+e(value.category.label) : ""}</summary>
          ${formula ? '<p>Formule : ' + e(formula) + '.</p>' : ""}
          <p>Valeur d’origine : ${format(value.raw)} ${e(value.unit)}. Degrés : ${variables.get(value.id).terms.map(term => e(term.label)+' '+format(value.degrees[term.id])).join(" · ")}.</p>
          ${value.rules?.length ? '<ul>'+rulesFor(value)+'</ul>' : ""}
        </details>`;
      }).join("")}`;
  }

  function bind(getConfig, onSubmit) {
    form.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(form), config = getConfig();
      const read = name => data.get(name)?.trim() ? Number(data.get(name)) : NaN;
      try {
        const result = onSubmit({
          name:data.get("name"),minutes:read("minutes"),profile:data.get("profile"),
          raw:Object.fromEntries((config.raw ?? []).map(({id}) => [id,read("raw_" + id)])),
          metrics:Object.fromEntries(config.metrics.filter(metric => !metric.from).map(({id}) => [id,read(id)]))
        });
        byId("player-feedback").textContent = "";
        showResult(config,result);
      } catch (error) {
        byId("player-feedback").textContent = error.message;
      }
    });
  }

  return {render,bind,showResult};
})();