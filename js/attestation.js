CMFuzzy.attestation = (() => {
  const {byId,escape:e} = CMFuzzy.dom;
  const settingsKey = "cm-fuzzy-attestation-settings";
  const defaults = {academy:"CM Fuzzy",color:"#174363",logo:"",calibration:"",lang:"fr"};
  function settings() {
    try {return {...defaults,...JSON.parse(localStorage.getItem(settingsKey) || "{}")};}
    catch {return {...defaults};}
  }

  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key,canonical(value[key])]));
    return value;
  }

  async function hash(config, result, record) {
    const payload = canonical({schema:1,config,record:{id:record.id,createdAt:record.createdAt,player:record.player},
      score:result.score,reliability:result.reliability,interval:result.interval,category:result.category,recommendation:result.recommendation});
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const digest = await crypto.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,"0")).join("");
  }

  // QR Model 2, version 5-L, byte mode, one Reed–Solomon block and mask 0.
  function qr(text) {
    const size = 37;
    const data = new TextEncoder().encode(text);
    if (data.length > 106) throw new Error("Code d’attestation trop long.");
    const bits = [];
    const append = (value,length) => {
      for (let i = length-1; i >= 0; i--) bits.push(value >> i & 1);
    };
    append(4,4); append(data.length,8);
    for (const byte of data) append(byte,8);
    append(0,4);
    while (bits.length % 8) bits.push(0);
    const bytes = [];
    for (let i = 0; i < bits.length; i += 8) bytes.push(bits.slice(i,i+8).reduce((value,bit) => value*2+bit,0));
    while (bytes.length < 108) bytes.push(bytes.length % 2 === Math.ceil(bits.length/8)%2 ? 236 : 17);
    const mul = (a,b) => {
      let value = 0;
      while (b) {
        if (b & 1) value ^= a;
        b >>= 1;
        a = (a << 1) ^ ((a & 128) ? 285 : 0);
      }
      return value;
    };
    let poly = [1], root = 1;
    for (let i = 0; i < 26; i++) {
      const next = [...poly,0];
      poly.forEach((coefficient,j) => {next[j+1] ^= mul(coefficient,root);});
      poly = next;
      root = mul(root,2);
    }
    const remainder = [...bytes,...Array(26).fill(0)];
    for (let i = 0; i < bytes.length; i++) {
      const coefficient = remainder[i];
      poly.forEach((value,j) => {remainder[i+j] ^= mul(value,coefficient);});
    }
    const code = [...bytes,...remainder.slice(-26)];
    const modules = Array.from({length:size},() => Array(size).fill(null));
    const set = (x,y,bit) => {if (x >= 0 && y >= 0 && x < size && y < size) modules[y][x] = +Boolean(bit);};
    for (let i = 0; i < size; i++) {set(6,i,i%2===0); set(i,6,i%2===0);}
    for (const [x,y] of [[3,3],[size-4,3],[3,size-4]]) {
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
        const distance = Math.max(Math.abs(a),Math.abs(b));
        set(x+a,y+b,distance !== 2 && distance !== 4);
      }
    }
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      set(30+a,30+b,Math.max(Math.abs(a),Math.abs(b)) !== 1);
    }
    const format = i => 0x77c4 >> i & 1;
    for (let i = 0; i <= 5; i++) set(8,i,format(i));
    set(8,7,format(6)); set(8,8,format(7)); set(7,8,format(8));
    for (let i = 9; i < 15; i++) set(14-i,8,format(i));
    for (let i = 0; i < 8; i++) set(size-1-i,8,format(i));
    for (let i = 8; i < 15; i++) set(8,size-15+i,format(i));
    set(8,size-8,true);
    let index = 0;
    for (let right = size-1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vertical = 0; vertical < size; vertical++) {
        const y = ((right+1)&2) === 0 ? size-1-vertical : vertical;
        for (let column = 0; column < 2; column++) {
          const x = right-column;
          if (modules[y][x] !== null) continue;
          const bit = (code[index >> 3] ?? 0) >> (7-(index&7)) & 1;
          set(x,y,bit ^ ((x+y)%2===0));
          index++;
        }
      }
    }
    const squares = modules.flatMap((row,y) => row.map((bit,x) => bit ? "M"+(x+4)+" "+(y+4)+"h1v1h-1z" : "")).join("");
    return '<svg role="img" aria-label="QR code" viewBox="0 0 45 45" width="120" height="120" shape-rendering="crispEdges"><path fill="white" d="M0 0h45v45H0z"/><path d="'+squares+'"/></svg>';
  }

  const englishLabels = {
    passes_completed:"Completed passes", passes_attempted:"Attempted passes",
    long_passes_completed:"Completed long passes", long_passes_attempted:"Attempted long passes",
    pressure_passes_completed:"Completed passes under pressure", pressure_passes_attempted:"Attempted passes under pressure",
    key_passes_total:"Key passes", prog_passes_total:"Progressive passes", prog_carries_total:"Progressive carries",
    recoveries_total:"Recoveries", interceptions_total:"Interceptions", xa_total:"Expected assists total",
    goal_contrib_total:"Non-penalty goals and assists", team_possession:"Team possession",
    defensive_duels_won:"Defensive duels won", defensive_duels_total:"Defensive duels contested",
    aerial_duels_won:"Aerial duels won", aerial_duels_total:"Aerial duels contested",
    turnovers_total:"Turnovers", dribbles_won:"Successful dribbles", dribbles_attempted:"Attempted dribbles",
    sca_total:"Shot-creating actions total", shots_on_target_total:"Shots on target total", xg_total:"Expected goals total",
    passing:"Pass accuracy", long_passing:"Long-pass accuracy", pressure_passing:"Pass accuracy under pressure",
    key_passes:"Key passes", progressive_passes:"Progressive passes", progressive_carries:"Progressive carries",
    recoveries:"Possession recoveries", interceptions:"Adjusted interceptions", xa:"Expected assists (xA)",
    contributions:"Non-penalty goals and assists", defensive_duels:"Defensive duels won",
    aerial_duels:"Aerial duels won", turnovers:"Turnovers", dribble_success:"Successful dribbles",
    sca:"Shot-creating actions", shots_on_target:"Shots on target", xg:"Expected goals (xG)",
    distribution_index:"Distribution index", creative_index:"Creation index", attack_index:"Attacking index",
    distribution:"Distribution", progression:"Progression", creation:"Creation", defense:"Defense",
    duels:"Duels and aerial play", ball_security:"Ball security", offense:"Attack",
    ball_play:"Possession play", impact:"Attacking impact", final_organisateur:"Playmaker score",
    final_box:"Box-to-box score", final_sentinelle:"Holding midfielder score",
    final_meneur_creatif:"Creative midfielder score", organisateur:"Playmaker", box:"Box-to-box",
    sentinelle:"Holding midfielder", meneur_creatif:"Creative midfielder"
  };

  function render(config,result,record,position,credential,branding) {
    const en = branding.lang === "en", t = (fr,english) => en ? english : fr;
    const lang = en ? "en" : "fr";
    const fmt = new Intl.NumberFormat(lang,{maximumFractionDigits:2});
    const n = value => Number.isFinite(value) ? fmt.format(value) : "—";
    const choice = {Faible:"Low",Modéré:"Moderate",Moyen:"Medium",Bon:"Good","Élevé":"High",Excellent:"Excellent",
      Recruter:"Recruit","Suivre de près":"Monitor closely","À revoir":"Review","Écarté provisoirement":"Do not shortlist",
      "Données insuffisantes, suivre":"Insufficient data, monitor"};
    const translated = label => en ? choice[label] ?? label : label;
    const table = (columns,rows) => '<table><thead><tr>'+columns.map(x=>'<th>'+e(x)+'</th>').join("")+'</tr></thead><tbody>'+
      rows.map(row=>'<tr>'+row.map(x=>'<td>'+e(x ?? "—")+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
    const player = result.player, context = player.context ?? {};
    const builtIn = CMFuzzy.data.models[0];
    const catalog = new Map([...builtIn.raw,...builtIn.metrics,...builtIn.nodes,...builtIn.final.profiles]
      .map(item => [item.id,item.label]));
    const label = item => en && item && catalog.get(item.id) === item.label ? englishLabels[item.id] ?? item.label : item?.label ?? "—";
    const profile = label(config.final.profiles?.find(item => item.id === player.profile));
    const modelLabel = en && config.label === builtIn.label ? "Central midfielder" : config.label;
    const fieldLabel = text => {
      const entry = config.nodes.find(node => node.label === text);
      return entry ? label(entry) : text;
    };
    const warningLabel = text => {
      if (!en) return text;
      const calibrationWarning = "Normalisation fixe basée sur des hypothèses à calibrer sur une population de référence.";
      if (text === calibrationWarning) return "Fixed normalization is based on assumptions awaiting calibration on a reference population.";
      const [prefix,...detail] = text.split(" : ");
      if (!detail.length) return text;
      return fieldLabel(prefix)+" — "+detail.join(" : ").replace("entrées indisponibles","missing inputs")
        .replace("résultat dérivé hors plage","derived result outside its range")
        .replace("aucune sortie floue calculable pour ces entrées","no fuzzy output for these inputs");
    };
    const dimensions = config.nodes.filter(node => node.dimension).map(node => result.variables[node.id]);
    const color = /^#[0-9a-f]{6}$/i.test(branding.color) ? branding.color : defaults.color;
    const logo = /^data:image\/(?:png|jpeg);base64,[a-z0-9+/=]+$/i.test(branding.logo) ? '<img class="logo" src="'+branding.logo+'" alt="">' : '';
    const title = t("Attestation d’évaluation","Evaluation statement");
    const date = new Intl.DateTimeFormat(lang,{dateStyle:"long"}).format(new Date(record.createdAt ?? Date.now()));
    const score = result.score;
    const points = (value,i) => {
      const angle = i*Math.PI*2/dimensions.length-Math.PI/2;
      return [160+105*Math.cos(angle)*value,129+105*Math.sin(angle)*value];
    };
    const radar = dimensions.length < 3 ? "" : '<svg class="radar" role="img" aria-label="Radar" viewBox="0 0 320 270">'+
      [.25,.5,.75,1].map(level=>'<polygon points="'+dimensions.map((_,i)=>points(level,i).join(",")).join(" ")+'" fill="none" stroke="#c5d2dc"/>').join("")+
      dimensions.map((_,i)=>{const [x,y]=points(1.11,i); return '<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+color+'">'+(i+1)+'</text>';}).join("")+
      (dimensions.every(variable=>Number.isFinite(variable.value)) ? '<polygon points="'+dimensions.map(({value,bounds:[min,max]},i)=>points((value-min)/(max-min),i).join(",")).join(" ")+'" fill="'+color+'" fill-opacity=".22" stroke="'+color+'" stroke-width="2"/>' : "")+'</svg>';
    const cohort = position.rows.filter(row => Number.isFinite(row.score));
    const percentile = position.percentile === null ? "—" : n(position.percentile)+" / 100";
    const population = position.dataset ? position.dataset.label+" · "+position.dataset.source+" · "+position.dataset.license : t("Aucune population","No reference population");
    const details = config.metrics.map(metric => {
      const v = result.variables[metric.id], f = metric.from, raw = player.raw;
      let formula = t("Saisie directe","Direct input");
      if (f?.type === "ratio") formula = n(raw[f.num])+" / "+n(raw[f.den])+" × 100";
      if (f?.type === "per90") formula = n(raw[f.of])+" × 90 / "+n(player.minutes);
      if (f?.type === "padj") formula = n(raw[f.of])+" × 50 / (100 − "+n(raw[f.possession])+")";
      return [label(metric),formula,n(v.raw)+" "+metric.unit,n(v.value),Object.entries(v.degrees).map(([id,value])=>id+" "+n(value)).join(" ")];
    });
    const stageRows = config.nodes.map(node => {
      const v = result.variables[node.id];
      const rules = (v.rules ?? []).map(rule=>"#"+rule.index+" "+Object.entries(rule.when).map(([id,term])=>id+"="+term).join(rule.op === "or" ? " ∨ " : " ∧ ")+" → "+rule.then+" ("+n(rule.activation)+")");
      const used = node.id === (config.final.profiles?.find(p=>p.id===player.profile)?.output ?? config.final.output);
      return [label(node),n(v.value),rules.join(" · ") || (node.combine ? Object.entries(node.combine).map(([id,w])=>n(w)+"×"+id).join(" + ") : "—"),
        used ? t("Score final","Final score") : result.contributions.find(item => item.id === node.id)?.points ?? "—"];
    });
    const foot = (page) => '<footer>'+e(branding.academy)+' <span>'+e(record.id)+'<span class="folio"> · '+page+'/4</span></span></footer>';
    const page = (index,heading,body,compact=false) => '<section class="sheet'+(compact?' compact':'')+'"><header>'+logo+
      '<div><b>'+e(branding.academy)+'</b><p>'+e(title)+'</p></div></header><h1>'+e(heading)+'</h1>'+body+foot(index)+'</section>';
    const attributes = [[t("Nom","Name"),player.name],[t("Âge","Age"),context.age],[t("Catégorie","Age group"),context.age_category],
      [t("Poste","Position"),context.position && context.position !== config.label ? context.position : modelLabel],[t("Profil tactique","Tactical profile"),profile],
      [t("Minutes","Minutes"),player.minutes],[t("Ligue","League"),context.league],[t("Saison","Season"),context.season]];
    const p1 = page(1,title,'<p>'+e(date)+' · '+e(t("Référence","Reference"))+' '+e(record.id)+'</p>'+
      '<div class="identity">'+attributes.map(([label,value])=>'<div><small>'+e(label)+'</small><strong>'+e(value ?? "—")+'</strong></div>').join("")+'</div>'+
      '<div class="hero"><small>'+e(t("Score global","Overall score"))+'</small><strong>'+n(score)+' <small>/ 100</small></strong>'+
      '<div class="gauge"><span style="width:'+Math.max(0,Math.min(100,score ?? 0))+'%"></span></div><p>'+e(translated(result.category?.label ?? "—"))+'</p></div>'+
      table([t("Fiabilité","Reliability"),t("Intervalle indicatif","Indicative interval"),"Percentile"],
        [[n(result.reliability)+" %",n(result.interval.low)+" – "+n(result.interval.high),percentile]])+
      '<h2>'+e(t("Recommandation","Recommendation"))+'</h2><p class="decision">'+e(translated(result.recommendation))+'</p>');
    const p2 = page(2,t("Profil et comparaison","Profile and comparison"),radar+
      table(["#",t("Dimension","Dimension"),"Score",t("Niveau","Level")],dimensions.map((variable,i)=>[i+1,label(variable),n(variable.value),translated(variable.category?.label ?? "—")]))+
      '<h2>'+e(t("Lecture du profil","Profile interpretation"))+'</h2><p>'+e(t("Les dimensions les mieux évaluées sont","The highest-rated dimensions are"))+' '+e(result.strengths.map(fieldLabel).join(", ") || "—")+'.</p>'+
      '<p>'+e(t("Les dimensions à renforcer sont","The dimensions to develop are"))+' '+e(result.weaknesses.map(fieldLabel).join(", ") || "—")+'.</p>'+
      '<h2>'+e(t("Population de référence","Reference population"))+'</h2><p>'+e(population)+'</p>'+
      table([t("Ligue / catégorie / profil","League / age group / profile"),"N",t("Médiane","Median"),"Percentile"],
        [[(context.league ?? "—")+" / "+(context.age_category ?? "—")+" / "+profile,cohort.length,n(CMFuzzy.reference.quantile(cohort.map(row=>row.score),.5)),percentile]]));
    const p3 = page(3,t("Détail du calcul","Calculation details"),
      '<h2>'+e(t("Données brutes","Raw inputs"))+'</h2><p class="raw">'+(config.raw ?? []).map(item=>e(label(item))+" "+n(player.raw[item.id])).join(" · ")+'</p>'+
      '<h2>'+e(t("Métriques et appartenance","Metrics and membership"))+'</h2>'+
      table([t("Métrique","Metric"),t("Formule","Formula"),t("Valeur","Value"),"0–100",t("Degrés","Degrees")],details)+
      '<h2>'+e(t("Étages et règles activées","Stages and fired rules"))+'</h2>'+
      '<div class="stage-table">'+table([t("Étape","Stage"),"Score",t("Règles et forces / calcul","Rules and strengths / calculation"),t("Contribution","Contribution")],stageRows)+'</div>',true);
    const p4 = page(4,t("Méthodologie et vérification","Methodology and verification"),
      table([t("Modèle","Model"),t("Date de calibration","Calibration date"),t("Population","Population")],
        [[modelLabel+" · v"+config.revision,branding.calibration || t("À compléter","Pending"),population]])+
      '<p>'+e(t("Inférence Mamdani, conjonction minimum, agrégation maximum et défuzzification par centre de gravité. L’intervalle est indicatif. Les décisions dépendent de la qualité et de la couverture des mesures.",
        "Mamdani inference, minimum conjunction, maximum aggregation and centroid defuzzification. The interval is indicative. Decisions depend on measurement quality and coverage."))+'</p>'+
      '<ul>'+result.warnings.map(warning=>'<li>'+e(warningLabel(warning))+'</li>').join("")+'</ul>'+
      '<p><strong>'+e(t("Aide à la décision. Ne remplace pas l’avis des entraîneurs.","Decision support. Does not replace coaches’ judgment."))+'</strong></p>'+
      '<div class="signatures"><div>'+e(t("Évaluateur","Evaluator"))+'</div><div>'+e(t("Responsable","Supervisor"))+'</div></div>'+
      '<h2>'+e(t("Empreinte de l’évaluation","Evaluation fingerprint"))+'</h2><code>'+e(credential)+'</code><div class="verification">'+qr("CMF:"+credential)+
      '<p>'+e(t("Scannez le QR puis collez le code dans Moteur flou → Attestations. La vérification requiert l’espace de travail contenant l’évaluation et sa version.",
        "Scan the QR and paste the code in the evaluation statement settings. Verification requires the workspace containing the evaluation and its model version."))+'</p></div>');
    const font = CMFuzzy.attestationFont;
    const css = '@font-face{font-family:"CM Report";src:url("'+font+'") format("truetype");font-weight:200 800;font-display:swap}@page{size:A4;margin:12mm;@bottom-right{content:counter(page) " / " counter(pages);font:8pt "CM Report"}}*{box-sizing:border-box}body{margin:0;font:11pt "CM Report","Liberation Sans",Arial,sans-serif;color:#192936;--accent:'+color+'}'+
      '.sheet{min-height:266mm;display:flex;flex-direction:column;break-after:page}.sheet:last-child{break-after:auto}header{display:flex;align-items:center;gap:12px;color:var(--accent);border-bottom:2px solid var(--accent);padding:0 0 9px}header p{margin:4px 0 0;font-size:9pt}.logo{width:56px;height:56px;object-fit:contain}'+
      'h1{color:var(--accent);font-size:23pt;margin:18px 0 10px}h2{color:var(--accent);font-size:13pt;margin:14px 0 7px}p{margin:6px 0}.identity{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:16px 0}.identity small,.identity strong,.hero strong{display:block}.hero{padding:20px;background:#ecf1f5;color:var(--accent);margin:10px 0 18px}.hero>strong{font-size:42pt}.hero strong small{font-size:16pt}.gauge{height:9px;background:#c8d7e2}.gauge span{display:block;height:100%;background:var(--accent)}'+
      'table{width:100%;border-collapse:collapse;font-size:9pt;table-layout:auto}tr{break-inside:avoid}th,td{text-align:left;vertical-align:top;padding:5px;border-bottom:1px solid #d6e0e7;overflow-wrap:anywhere}th{color:var(--accent);background:#ecf1f5}.decision{font-size:17pt;font-weight:bold}.radar{width:270px;max-height:225px;align-self:center}.compact table{font-size:7pt;line-height:1.14}.stage-table table{table-layout:fixed}.stage-table th:nth-child(1){width:17%}.stage-table th:nth-child(2){width:9%}.stage-table th:nth-child(4){width:13%}.stage-table td:nth-child(2){white-space:nowrap}.compact td,.compact th{padding:1px 3px}.compact h2{font-size:10pt;margin:6px 0 2px}.compact .raw{font-size:7pt}.compact h1{margin:8px 0;font-size:18pt}'+
      '.signatures{display:grid;grid-template-columns:1fr 1fr;gap:36px;margin:54px 0 14px}.signatures div{border-top:1px solid;padding:5px 0}.verification{display:flex;align-items:center;gap:15px;margin-top:10px}.verification svg{flex:none}code{font-size:9pt;overflow-wrap:anywhere}footer{margin-top:auto;border-top:1px solid #c5d2dc;padding-top:7px;font-size:8pt;color:#405466;display:flex;justify-content:space-between}'+
      '@media screen{body{background:#e6edf1}.sheet{background:white;width:210mm;margin:14px auto;padding:12mm;min-height:297mm}.print{display:block;margin:14px auto;padding:9px 18px}}@media print{.print,.folio{display:none}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
    return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><title>'+e(title)+'</title><style>'+css+'</style>'+
      '<body><button class="print" onclick="print()">'+e(t("Imprimer / enregistrer en PDF","Print / save as PDF"))+'</button>'+p1+p2+p3+p4+'</body></html>';
  }

  async function open(config,result,record,position) {
    const popup = window.open("","_blank");
    if (!popup) {alert("Autorisez l’ouverture de l’attestation dans le navigateur.");return;}
    try {
      const credential = await hash(config,result,record);
      popup.document.open();
      popup.document.write(render(config,result,record,position,credential,settings()));
      popup.document.close();
    } catch (error) {
      popup.document.body.textContent = error.message;
    }
  }

  function bind(getWorkspace) {
    const status = byId("attestation-status");
    let logo = settings().logo;
    const saved = settings();
    for (const [id,value] of [["academy",saved.academy],["color",saved.color],["calibration",saved.calibration],["language",saved.lang]]) {
      byId("attestation-"+id).value = value;
    }
    byId("attestation-logo").onchange = async event => {
      const file = event.target.files[0];
      if (!file) return;
      if (!["image/png","image/jpeg"].includes(file.type) || file.size > 500000) {
        status.textContent = "Utilisez un logo PNG ou JPEG de 500 Ko maximum.";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {logo = reader.result; status.textContent = "Logo prêt. Enregistrez les paramètres.";};
      reader.onerror = () => {status.textContent = "Lecture du logo impossible.";};
      reader.readAsDataURL(file);
    };
    byId("attestation-remove-logo").onclick = () => {logo = "";status.textContent = "Logo retiré du brouillon." ;};
    byId("attestation-save").onclick = () => {
      try {
        localStorage.setItem(settingsKey,JSON.stringify({logo,academy:byId("attestation-academy").value.trim() || defaults.academy,
          color:byId("attestation-color").value,calibration:byId("attestation-calibration").value,lang:byId("attestation-language").value}));
        status.textContent = "Paramètres enregistrés.";
      } catch (error) {status.textContent = error.message;}
    };
    byId("attestation-verify").onclick = async () => {
      const code = byId("attestation-code").value.trim().replace(/^CMF:/i,"").toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(code)) {status.textContent = "Empreinte SHA-256 invalide.";return;}
      const workspace = getWorkspace();
      try {
        for (const record of workspace.records) {
          const config = workspace.models.find(model => model.id === record.modelId && model.revision === record.revision);
          if (config && await hash(config,CMFuzzy.evaluation.evaluate(config,record.player),record) === code) {
            status.textContent = "Évaluation enregistrée vérifiée · "+record.id;
            return;
          }
        }
        status.textContent = "Aucune évaluation enregistrée ne correspond à cette empreinte.";
      } catch (error) {status.textContent = error.message;}
    };
  }
  return {bind,open,hash,render,qr};
})();
