CMFuzzy.rules = (() => {
  const {byId,options,escape:e,format} = CMFuzzy.dom;
  const json = byId("config-json");
  const metricForm = byId("metric-form");
  const ruleForm = byId("rule-form");
  const postForm = byId("post-form");
  const outputForm = byId("output-form");
  const profilePicker = byId("output-profile");
  const metricPicker = byId("metric-picker");
  const nodePicker = byId("rule-node");
  const rulePicker = byId("rule-picker");
  const status = byId("config-status");
  const field = (form,name) => form.elements.namedItem(name);
  const numberList = text => text.split(",").map(value => value.trim() ? Number(value) : NaN);
  const termLines = terms => terms?.map(term => [term.id,term.label,term.points?.join(", ")].join(" | ")).join("\n");
  let draft;

  function parseTerms(text) {
    return text.split("\n").filter(line => line.trim()).map(line => {
      const [id,label,points,...extra] = line.split("|").map(value => value.trim());
      if (!id || !label || !points || extra.length) throw new Error("Chaque catégorie doit contenir id | libellé | points.");
      const values = numberList(points);
      if (![3,4].includes(values.length) || !values.every(Number.isFinite)) throw new Error("Une catégorie doit contenir 3 ou 4 nombres.");
      return {id,label,points:values};
    });
  }

  function message(text,error = false) {
    status.textContent = text;
    status.classList.toggle("error",error);
  }

  function safe(action) {
    try { action(); }
    catch (error) { message(error.message,true); }
  }

  function read() {
    const config = JSON.parse(json.value);
    if (!config || !Array.isArray(config.metrics) || !Array.isArray(config.nodes)) {
      throw new Error("Le brouillon doit contenir les listes metrics et nodes.");
    }
    if (config.id !== "cm") throw new Error("Le modèle de milieu central utilise l’identifiant cm.");
    return config;
  }

  function setDraft(config, metricId = "", nodeId = "", ruleIndex = "") {
    draft = structuredClone(config);
    json.value = JSON.stringify(draft,null,2);
    byId("config-title").textContent = draft.label || "Modèle du poste";
    options(metricPicker,[["","Nouvelle métrique"],...draft.metrics.map(item => [item.id,item.label || item.id])],metricId);
    options(nodePicker,draft.nodes.filter(node => Array.isArray(node.rules)).map(node => [node.id,node.label || node.id]),nodeId);
    for (const name of ["label","minimumMinutes"]) field(postForm,name).value = draft[name] ?? (name === "minimumMinutes" ? 0 : "");
    field(outputForm,"categories").value = termLines(draft.final?.categories) || "";
    options(profilePicker,(draft.final?.profiles || []).map(profile => [profile.id,profile.label]));
    byId("output-profile-field").hidden = !draft.final?.profiles?.length;
    readWeights();
    readMetric();
    selectRule(ruleIndex);
  }

  function readWeights() {
    const profile = draft.final?.profiles?.find(item => item.id === profilePicker.value);
    const labels = new Map(draft.nodes.map(node => [node.id,node.label]));
    byId("output-note").textContent = profile?.weights ? "Le total doit valoir 100 %."
      : profile ? "Le score provient d’une sortie Mamdani dédiée à ce profil."
      : "Le score final provient d’une étape Mamdani configurable dans le JSON.";
    byId("output-weights").innerHTML = Object.entries(profile?.weights || {}).map(([id,value]) =>
      '<label>'+e(labels.get(id) || id)+' (%)<input type="number" step="any" min="0" max="100" required data-output-weight="'+e(id)+'" value="'+e(value)+'"></label>').join("");
  }

  function drawMetric(metric) {
    const chart = byId("membership-chart");
    if (!metric?.terms?.length || !metric.range || !(metric.range[1] > metric.range[0])) {
      chart.replaceChildren();
      return;
    }
    const [min,max] = metric.scale ? [0,100] : metric.range;
    const x = value => 28 + (value - min)/(max-min)*550;
    const colors = ["#4f7566","#bf861d","#1f8a58","#575ab1"];
    const curves = metric.terms.map((term,index) => {
      const points = term.points;
      if (!Array.isArray(points) || !points.every(Number.isFinite) || ![3,4].includes(points.length)) return "";
      const positions = Array.from({length:101},(_,step) => {
        const value = min+(max-min)*step/100;
        return x(value)+","+(100-84*CMFuzzy.fuzzy.membership(value,points));
      }).join(" ");
      const topLeft = x(points[1]);
      const topRight = x(points[points.length-2]);
      const color = colors[index%colors.length];
      return '<polyline points="'+positions+'" fill="none" stroke="'+color+'" stroke-width="2"/>'
        +'<text x="'+((topLeft+topRight)/2)+'" y="'+(14+12*(index%2))+'" text-anchor="middle" fill="'+color+'" font-size="10">'+e(term.label)+'</text>';
    }).join("");
    chart.innerHTML = '<svg viewBox="0 0 610 120" role="img" aria-label="Fonctions d’appartenance">'
      +'<path d="M28 100H578" stroke="#b6c4bc"/>'+curves+'<text x="28" y="116">'+e(format(min))
      +'</text><text x="578" y="116" text-anchor="end">'+e(format(max))+'</text></svg>';
  }

  function readMetric() {
    const item = draft.metrics.find(metric => metric.id === metricPicker.value);
    const values = {id:item?.id,label:item?.label,unit:item?.unit,min:item?.range?.[0],max:item?.range?.[1],
      example:item?.example,scale:item?.scale?.join(", "),direction:item?.direction || "higher",
      terms:termLines(item?.terms)
        || "low | Faible | 0, 0, 25, 45\nmid | Moyen | 30, 50, 70\nhigh | Élevé | 55, 75, 100, 100"};
    for (const [name,value] of Object.entries(values)) field(metricForm,name).value = value ?? "";
    byId("metric-remove").disabled = !item;
    drawMetric(item);
  }

  const currentNode = config => config.nodes.find(node => node.id === nodePicker.value && Array.isArray(node.rules));

  function selectRule(preferred = "") {
    const node = currentNode(draft);
    options(rulePicker,[["","Nouvelle règle"],...(node?.rules || []).map((rule,index) =>
      [String(index),(index+1)+". "+Object.entries(rule.when || {}).map(pair => pair.join("=")).join(" · ")+" → "+rule.then])],preferred);
    options(byId("rule-output"),(node?.terms || []).map(item => [item.id,item.label]));
    const previous = [...draft.metrics,...draft.nodes.slice(0,draft.nodes.indexOf(node))];
    byId("rule-variables").textContent = node
      ? "Entrées possibles : " + previous.map(item => item.id+" ("+(item.terms || []).map(term => term.id).join(", ")+")").join(" · ")
      : "Ajoutez une étape Mamdani dans la configuration complète pour créer ses règles.";
    ruleForm.querySelector('button[type="submit"]').disabled = !node;
    readRule();
  }

  function readRule() {
    const node = currentNode(draft);
    const rule = rulePicker.value === "" ? null : node?.rules[Number(rulePicker.value)];
    field(ruleForm,"op").value = rule?.op || "and";
    field(ruleForm,"when").value = rule ? Object.entries(rule.when).map(pair => pair.join(" = ")).join("\n") : "";
    field(ruleForm,"then").value = rule?.then || node?.terms?.[0]?.id || "";
    byId("rule-remove").disabled = !rule;
  }

  function renameMetric(config, before, after) {
    const rename = mapping => Object.fromEntries(Object.entries(mapping).map(([id,value]) => [id===before ? after : id,value]));
    for (const node of config.nodes) {
      if (node.combine) node.combine = rename(node.combine);
      for (const rule of node.rules || []) rule.when = rename(rule.when);
    }
  }

  function bind({publish,loadWorkspace,getWorkspace}) {
    metricPicker.addEventListener("change",readMetric);
    nodePicker.addEventListener("change",() => selectRule());
    rulePicker.addEventListener("change",readRule);
    profilePicker.addEventListener("change",readWeights);
    postForm.addEventListener("submit",event => {
      event.preventDefault();
      safe(() => {
        const config = read();
        const label = field(postForm,"label").value.trim();
        const minimumMinutes = Number(field(postForm,"minimumMinutes").value);
        setDraft({...config,label,minimumMinutes},metricPicker.value,nodePicker.value,rulePicker.value);
        message("Paramètres du modèle mis à jour dans le brouillon.");
      });
    });
    outputForm.addEventListener("submit",event => {
      event.preventDefault();
      safe(() => {
        const config = read();
        if (!config.final) throw new Error("Définissez d’abord la sortie finale dans le JSON.");
        const profile = config.final.profiles?.find(item => item.id === profilePicker.value);
        config.final.categories = parseTerms(field(outputForm,"categories").value);
        if (profile) {
          profile.weights = Object.fromEntries(Array.from(outputForm.querySelectorAll("[data-output-weight]"),input =>
            [input.dataset.outputWeight,Number(input.value)]));
        }
        setDraft(config,metricPicker.value,nodePicker.value,rulePicker.value);
        message("Catégories et sortie Mamdani mises à jour dans le brouillon.");
      });
    });

    metricForm.addEventListener("submit",event => {
      event.preventDefault();
      safe(() => {
        const config = read();
        const get = name => field(metricForm,name).value.trim();
        const metric = {id:get("id"),label:get("label"),unit:get("unit"),range:[Number(get("min")),Number(get("max"))],
          direction:get("direction"),terms:parseTerms(get("terms"))};
        if (get("scale")) {
          metric.scale = numberList(get("scale"));
          if (metric.scale.length !== 2 || !metric.scale.every(Number.isFinite)) throw new Error("La normalisation attend deux nombres.");
        }
        if (get("example")) metric.example = Number(get("example"));
        const old = metricPicker.value;
        const index = config.metrics.findIndex(item => item.id === old);
        if ([...config.metrics,...config.nodes].some(item => item.id === metric.id && item.id !== old)) {
          throw new Error("Cet identifiant est déjà utilisé.");
        }
        if (index >= 0) {
          config.metrics[index] = metric;
          if (old !== metric.id) renameMetric(config,old,metric.id);
        } else config.metrics.push(metric);
        setDraft(config,metric.id,nodePicker.value,rulePicker.value);
        message("Métrique mise à jour dans le brouillon.");
      });
    });
    byId("metric-remove").addEventListener("click",() => safe(() => {
      const config = read();
      config.metrics = config.metrics.filter(metric => metric.id !== metricPicker.value);
      setDraft(config,"",nodePicker.value);
      message("Métrique retirée. Vérifiez les règles ou formules qui la référencent.");
    }));

    ruleForm.addEventListener("submit",event => {
      event.preventDefault();
      safe(() => {
        const config = read(), node = currentNode(config);
        if (!node) throw new Error("Choisissez une étape Mamdani.");
        const conditions = field(ruleForm,"when").value.trim().split("\n").filter(line => line.trim()).map(line => {
          const parts = line.split("=").map(value => value.trim());
          if (parts.length !== 2 || !parts.every(Boolean)) throw new Error("Chaque condition doit suivre variable = catégorie.");
          return parts;
        });
        if (new Set(conditions.map(pair => pair[0])).size !== conditions.length) {
          throw new Error("Une variable apparaît plusieurs fois dans la règle.");
        }
        const rule = {when:Object.fromEntries(conditions),op:field(ruleForm,"op").value,then:field(ruleForm,"then").value};
        const index = rulePicker.value === "" ? node.rules.length : Number(rulePicker.value);
        node.rules[index] = rule;
        setDraft(config,metricPicker.value,node.id,String(index));
        message("Règle mise à jour dans le brouillon.");
      });
    });
    byId("rule-remove").addEventListener("click",() => safe(() => {
      const config = read(), node = currentNode(config);
      if (!node || rulePicker.value === "") return;
      node.rules.splice(Number(rulePicker.value),1);
      setDraft(config,metricPicker.value,node.id);
      message("Règle retirée du brouillon.");
    }));

    byId("config-reload").addEventListener("click",() => safe(() => {
      setDraft(read());
      message("Brouillon relu.");
    }));
    byId("config-check").addEventListener("click",() => safe(() => {
      CMFuzzy.model.validate(read());
      message("La structure et les références du modèle sont valides.");
    }));
    byId("config-save").addEventListener("click",() => safe(() => {
      const version = publish(read());
      message(version.label+" · version "+version.revision+" publiée.");
    }));
    byId("config-copy").addEventListener("click",() => safe(() => {
      const config = read();
      setDraft({...config,label:config.label+" (copie)"});
      message("Brouillon dupliqué. Sa publication créera une nouvelle version CM.");
    }));
    byId("config-new").addEventListener("click",() => {
      setDraft(CMFuzzy.data.starter);
      message("Nouveau brouillon. Vous pouvez modifier le libellé du modèle CM avant publication.");
    });

    const download = (name,value) => CMFuzzy.csv.download(name,JSON.stringify(value,null,2),"application/json;charset=utf-8");
    byId("config-export").addEventListener("click",() => safe(() => {
      const config = CMFuzzy.model.validate(read());
      download(config.id+"-v"+config.revision+".json",config);
    }));
    byId("workspace-export").addEventListener("click",() => download("cm-fuzzy-espace.json",getWorkspace()));
    function importFile(id,apply) {
      byId(id).addEventListener("change",async event => {
        const file = event.target.files[0];
        event.target.value = "";
        if (!file) return;
        try { apply(JSON.parse(await file.text())); }
        catch (error) { message(error.message,true); }
      });
    }
    importFile("config-import",config => {
      if (config?.id !== "cm") throw new Error("Choisissez un modèle de milieu central (identifiant cm).");
      setDraft(CMFuzzy.model.validate(config));
      message("Modèle importé dans le brouillon. Publiez-le pour l’utiliser.");
    });
    importFile("workspace-import",workspace => {
      CMFuzzy.store.verify(workspace);
      if (window.confirm("Remplacer les postes et évaluations de cet espace par la sauvegarde ?")) {
        loadWorkspace(workspace);
        message("Espace restauré.");
      }
    });
  }

  return {setDraft,bind,message};
})();
