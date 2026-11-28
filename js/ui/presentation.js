CMFuzzy.presentation = (() => {
  const {byId,escape} = CMFuzzy.dom;

  function renderRules(config) {
    const variables = new Map([...config.metrics,...config.nodes].map(variable => [variable.id,variable]));
    const stages = config.nodes.filter(node => node.rules);
    const total = stages.reduce((sum,stage) => sum + stage.rules.length,0);
    byId("presentation-rules-context").textContent =
      config.label + " · version " + config.revision + " · " + total + (total === 1 ? " règle" : " règles");

    const termLabel = (variable,id) => variable.terms.find(term => term.id === id).label;
    byId("presentation-rule-list").innerHTML = stages.map(stage => {
      const rows = stage.rules.map(rule => {
        const operator = rule.op === "or" ? " OU " : " ET ";
        const conditions = Object.entries(rule.when).map(([id,term]) => {
          const variable = variables.get(id);
          return variable.label + " = " + termLabel(variable,term);
        }).join(operator);
        const conclusion = stage.label + " = " + termLabel(stage,rule.then);
        return '<tr><td>' + escape(conditions) + '</td><td>' + escape(conclusion) + '</td></tr>';
      }).join("");
      return '<details class="presentation-rule-group" open><summary>' + escape(stage.label)
        + ' · ' + stage.rules.length + (stage.rules.length === 1 ? ' règle' : ' règles') + '</summary>'
        + '<div class="table-wrap"><table><thead><tr><th scope="col">SI</th><th scope="col">ALORS</th></tr></thead>'
        + '<tbody>' + rows + '</tbody></table></div></details>';
    }).join("");
  }

  return {renderRules};
})();
