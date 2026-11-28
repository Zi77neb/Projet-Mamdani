CMFuzzy.player = (() => {
  const {byId,escape:e,format,options} = CMFuzzy.dom;
  const form = byId("player-form");

  function render(config) {
    byId("player-model").textContent = config.label + " · version " + config.revision;
    const profiles = config.final.profiles || [];
    byId("player-profile-field").hidden = !profiles.length;
    options(byId("profile-select"),profiles.map(profile => [profile.id,profile.label]));
    form.elements.namedItem("minutes").value = config.minimumMinutes ?? 0;
    byId("player-fields").innerHTML = config.metrics.map(metric => `
      <label>${e(metric.label)} ${metric.unit ? '('+e(metric.unit)+')' : ""}
        <input type="number" name="${e(metric.id)}" min="${metric.range[0]}" max="${metric.range[1]}" step="any" required
          value="${metric.example ?? ""}">
        <small>Plage : ${format(metric.range[0])} à ${format(metric.range[1])}</small>
      </label>`).join("");
    byId("player-feedback").textContent = "";
    byId("player-result").innerHTML = '<div class="empty-state"><h3>Aucune évaluation</h3><p>Renseignez les métriques puis calculez l’adéquation au poste.</p></div>';
  }

  function showResult(config, result) {
    const variables = new Map([...config.metrics,...config.nodes].map(variable => [variable.id,variable]));
    const outputs = config.nodes.filter(node => node.rules && node.id !== config.final.output)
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
    byId("player-result").innerHTML = `
      <div class="result-score"><h2>${e(result.player.name)}</h2>
        <strong class="score">${result.score === null ? "—" : format(result.score)}</strong>
        <p>${result.score === null ? "Score non calculable" : "/ 100 · " + e(result.category?.label || "Sans catégorie")}</p>
        <p>${e(config.label)} · v${config.revision} · ${result.player.minutes} min</p>
      </div>
      ${result.warnings.length ? '<ul class="evaluation-warnings">'+result.warnings.map(warning => '<li>'+e(warning)+'</li>').join("")+'</ul>' : ""}
      ${outputs.length > 1 ? '<p><strong>Dimension la mieux notée</strong> · '+e(outputs[0].label)
        +'<br><strong>Dimension la moins bien notée</strong> · '+e(outputs.at(-1).label)+'</p>' : ""}
      ${result.contributions.length ? '<h3>Contributions au score</h3><ul>'+result.contributions.map(item =>
        '<li>'+e(item.label)+' : '+format(item.score)+' × '+format(item.weight)+' % = <strong>'+format(item.points)+' point(s)</strong></li>').join("")+'</ul>' : ""}
      <h3>Trace du calcul</h3>
      ${Object.values(result.variables).map(value => `
        <details>
          <summary>${e(value.label)} · ${format(value.value)}${value.category ? ' · '+e(value.category.label) : ""}</summary>
          <p>Valeur d’origine : ${format(value.raw)} ${e(value.unit)}. Degrés : ${variables.get(value.id).terms.map(term => e(term.label)+' '+format(value.degrees[term.id])).join(" · ")}.</p>
          ${value.rules?.length ? '<ul>'+rulesFor(value)+'</ul>' : ""}
        </details>`).join("")}`;
  }

  function bind(getConfig, onSubmit) {
    form.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(form), config = getConfig();
      const read = name => data.get(name)?.trim() ? Number(data.get(name)) : NaN;
      try {
        const result = onSubmit({
          name:data.get("name"),minutes:read("minutes"),profile:data.get("profile"),
          metrics:Object.fromEntries(config.metrics.map(({id}) => [id,read(id)]))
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
