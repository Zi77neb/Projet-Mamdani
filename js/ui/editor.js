CMFuzzy.editor = (() => {
  const {byId, escape:e, format} = CMFuzzy.dom;
  const kinds = ["raw","metrics","nodes","profiles","decision"];
  const get = (model, key) => key === "profiles" ? model.final.profiles ?? [] : model[key] ?? (key === "decision" ? {} : []);

  function diagnostics(model, node) {
    const variables = new Map([...model.metrics,...model.nodes].map(item => [item.id,item]));
    const ids = [...new Set(node.rules.flatMap(rule => Object.keys(rule.when)))];
    const size = ids.reduce((total,id) => total * variables.get(id).terms.length,1);
    if (size > 4096) throw new Error("Plus de 4 096 combinaisons. Réduisez le nombre d’entrées de cette étape.");
    const terms = ids.map(id => variables.get(id).terms);
    const cases = [];
    function visit(index, labels, grid) {
      if (index < ids.length) {
        terms[index].forEach((term,i) => visit(index+1,[...labels,term.id],[...grid,i]));
        return;
      }
      const when = Object.fromEntries(ids.map((id,i) => [id,labels[i]]));
      const firing = node.rules.filter(rule => {
        const matches = Object.entries(rule.when).map(([id,term]) => when[id] === term);
        return rule.op === "or" ? matches.some(Boolean) : matches.every(Boolean);
      });
      const input = Object.fromEntries(ids.map((id,i) => [id,{degrees:Object.fromEntries(terms[i].map(term =>
        [term.id,term.id === labels[i] ? 1 : 0]))}]));
      cases.push({grid,when, conclusions:[...new Set(firing.map(rule => rule.then))], score:CMFuzzy.fuzzy.infer(node,input).value});
    }
    visit(0,[],[]);
    const points = new Map(cases.map(item => [item.grid.join(","), item]));
    const decreases = [];
    for (const item of cases) {
      item.grid.forEach((value,i) => {
        const next = [...item.grid];
        next[i] = value + 1;
        const neighbor = points.get(next.join(","));
        if (neighbor?.score != null && item.score != null && neighbor.score < item.score - 1e-8) {
          decreases.push({variable:ids[i],before:item,after:neighbor});
        }
      });
    }
    return {ids,cases,decreases};
  }

  function bind(getConfig, getWorkspace) {
    const editor = byId("config-json");
    const group = byId("editor-kind"), list = byId("editor-items"), input = byId("editor-item");
    const summary = byId("editor-diagnostics");
    const read = () => JSON.parse(editor.value);
    const safe = action => {
      try {action();}
      catch (error) {summary.textContent = error.message;}
    };
    const example = {
      raw:{id:"nouvelle_donnee",label:"Nouvelle donnée",range:[0,5000],optional:true},
      metrics:{id:"nouvelle_metrique",label:"Nouvelle métrique",unit:"/ 90",range:[0,100],scale:[0,10],
        from:{type:"per90",of:"nouvelle_donnee"},terms:structuredClone(CMFuzzy.data.models[0].metrics[0].terms)},
      nodes:{id:"nouvelle_etape",label:"Nouvelle étape",range:[0,100],
        terms:structuredClone(CMFuzzy.data.models[0].nodes.find(node => node.rules).terms),
        rules:[{when:{nouvelle_metrique:"high"},then:"great"}]},
      profiles:{id:"nouveau_profil",label:"Nouveau profil",output:"nouvelle_etape"},
      decision:{minimumReliability:60,recruit:75,follow:60,review:45}
    };
    function refill() {
      const model = read(), key = group.value;
      const entries = key === "decision" ? [] : get(model,key);
      CMFuzzy.dom.options(list,[["","Nouvel élément"],...entries.map(item => [item.id,item.label])]);
      const value = key === "decision" ? {...example.decision,...get(model,key)} :
        entries.find(item => item.id === list.value) ?? example[key];
      input.value = JSON.stringify(value,null,2);
      CMFuzzy.dom.options(byId("editor-stage"),model.nodes.filter(node => node.rules).map(node => [node.id,node.label]));
      CMFuzzy.dom.options(byId("editor-baseline"),[["","Version active"],...getWorkspace().models
        .filter(item => item.id === model.id && item.revision !== getConfig().revision)
        .map(item => [String(item.revision),item.label+" · v"+item.revision])]);
      return model;
    }
    byId("editor-open").onclick = () => safe(refill);
    group.onchange = () => {list.replaceChildren(); safe(refill);};
    list.onchange = () => safe(refill);
    byId("editor-apply").onclick = () => safe(() => {
      const model = read(), key = group.value, value = JSON.parse(input.value);
      if (!kinds.includes(key)) return;
      if (key === "decision") {
        const {minimumReliability,recruit,follow,review} = value;
        if (![minimumReliability,recruit,follow,review].every(n => Number.isFinite(n) && n >= 0 && n <= 100) ||
          !(recruit >= follow && follow >= review)) throw new Error("Seuils entre 0 et 100, avec recruter ≥ suivre ≥ à revoir.");
        model.decision = value;
      } else {
        const entries = get(model,key);
        const index = entries.findIndex(item => item.id === list.value);
        if (index === -1) entries.push(value); else entries[index] = value;
        if (key === "profiles") {
          model.final.profiles = entries;
          delete model.final.output;
        } else model[key] = entries;
      }
      CMFuzzy.rules.setDraft(model);
      refill();
      summary.textContent = "Brouillon modifié. Vérifiez ses références avant publication.";
    });
    byId("editor-grid").onclick = () => safe(() => {
      const model = CMFuzzy.model.validate(read());
      const node = model.nodes.find(item => item.id === byId("editor-stage").value);
      if (!node?.rules) throw new Error("Sélectionnez une étape Mamdani.");
      const {ids,cases,decreases} = diagnostics(model,node);
      const missing = cases.filter(item => !item.conclusions.length).length;
      const conflicts = cases.filter(item => item.conclusions.length > 1).length;
      summary.innerHTML = '<p>'+missing+' combinaison(s) non couvertes · '+conflicts+
        ' combinaison(s) à conséquents multiples · '+decreases.length+' baisse(s) sur la grille de monotonie.</p>'+
        '<p>Le test utilise des niveaux purs, dans l’ordre des termes. Des conséquents multiples peuvent exprimer un recouvrement volontaire.</p>'+
        '<table><thead><tr>'+[...ids,"Conclusion","Centroïde"].map(label=>'<th>'+e(label)+'</th>').join("")+
        '</tr></thead><tbody>'+cases.map(item=>'<tr>'+[...Object.values(item.when),item.conclusions.join(", ") || "Manquante",format(item.score)]
          .map(value=>'<td>'+e(value)+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
    });
    byId("editor-compare").onclick = () => safe(() => {
      const current = getConfig(), draft = CMFuzzy.model.validate(read());
      const active = getWorkspace().models.find(model => model.id === current.id && String(model.revision) === byId("editor-baseline").value) ?? current;
      const records = getWorkspace().records.filter(record => record.modelId === active.id && record.revision === active.revision);
      summary.innerHTML = '<h3>Version '+active.revision+' et brouillon · '+records.length+' joueur(s)</h3>'+
        '<table><thead><tr><th>Joueur</th><th>Version active</th><th>Brouillon</th><th>Écart</th></tr></thead><tbody>'+
        records.map(record => {
          const old = CMFuzzy.evaluation.evaluate(active,record.player).score;
          try {
            const next = CMFuzzy.evaluation.evaluate(draft,record.player).score;
            return '<tr>'+[record.player.name,format(old),format(next),format(old === null || next === null ? null : next-old)]
              .map(value=>'<td>'+e(value)+'</td>').join("")+'</tr>';
          } catch (error) {return '<tr><td>'+e(record.player.name)+'</td><td>'+e(format(old))+
            '</td><td colspan="2">'+e(error.message)+'</td></tr>';}
        }).join("")+'</tbody></table>';
    });
  }
  return {bind,diagnostics};
})();
