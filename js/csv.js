CMFuzzy.csv = (() => {
  function readRows(input, separator = ",") {
    const rows = [];
    let row = [], field = "", quoted = false, closed = false, line = 1, start = 1;
    const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    function finishRow() {
      row.push(field);
      if (row.some(value => value.trim())) rows.push({line:start,values:row});
      row = [];
      field = "";
      closed = false;
    }
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i+1] === '"') { field += '"'; i++; }
        else if (char === '"') { quoted = false; closed = true; }
        else { field += char; if (char === "\n") line++; }
      } else if (char === separator) {
        row.push(field); field = ""; closed = false;
      } else if (char === "\n") {
        finishRow(); start = ++line;
      } else if (char === '"' && !field && !closed) {
        quoted = true;
      } else if (char === '"' || closed) {
        throw new Error("Ligne " + line + " : guillemets CSV invalides.");
      } else field += char;
    }
    if (quoted) throw new Error("Ligne " + start + " : champ entre guillemets non terminé.");
    if (row.length || field || closed) finishRow();
    return rows;
  }

  function headers(config) {
    return ["name","minutes",...(config.final.profiles ? ["profile"] : []),
      ...(config.raw ?? []).map(item => "raw_" + item.id),
      ...config.metrics.filter(metric => !metric.from).map(metric => metric.id)];
  }

  function numeric(value) {
    if (typeof value !== "string") return NaN;
    const normalized = value.trim().replace(/\s/g,"").replace(",",".");
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized) ? Number(normalized) : NaN;
  }

  function detectSeparator(input) {
    const sample = input.replace(/^\uFEFF/,"").split(/\r?\n/,1)[0] || "";
    const outsideQuotes = sample.replace(/"(?:[^"]|"")*"/g,"");
    return (outsideQuotes.match(/;/g)||[]).length > (outsideQuotes.match(/,/g)||[]).length ? ";" : ",";
  }

  function parse(text, config) {
    const separator = detectSeparator(text);
    const [heading,...rows] = readRows(text,separator);
    if (!heading || !rows.length) throw new Error("Le CSV doit contenir des en-têtes et au moins une ligne.");
    const names = heading.values.map(value => value.trim());
    if (new Set(names).size !== names.length) throw new Error("Colonnes CSV répétées.");
    const required = ["name","minutes",
      ...(config.raw ?? []).filter(item => !item.optional).map(item => "raw_"+item.id),
      ...config.metrics.filter(metric => !metric.from).map(metric => metric.id)];
    const allowed = [...headers(config),"profile"];
    const missing = required.filter(name => !names.includes(name));
    const extra = names.filter(name => !allowed.includes(name));
    if (missing.length || extra.length) {
      throw new Error([missing.length ? "Colonnes manquantes : " + missing.join(", ") : "",
        extra.length ? "Colonnes inconnues pour ce poste : " + extra.join(", ") : ""].filter(Boolean).join(" · "));
    }
    const players = [], errors = [];
    for (const {line,values} of rows) {
      try {
        if (values.length !== names.length) throw new Error("Nombre de colonnes incorrect.");
        const fields = Object.fromEntries(names.map((name,index) => [name,values[index].trim()]));
        for (const key of headers(config).filter(key => !["name","profile"].includes(key))) {
          if (fields[key] && !Number.isFinite(numeric(fields[key]))) throw new Error("Nombre invalide pour " + key + ".");
        }
        players.push(CMFuzzy.model.validatePlayer(config,{
          name:fields.name, minutes:numeric(fields.minutes), profile:fields.profile || config.final.profiles?.[0].id,
          raw:Object.fromEntries((config.raw ?? []).map(({id}) => [id,fields["raw_"+id]?.trim() ? numeric(fields["raw_"+id]) : null])),
          metrics:Object.fromEntries(config.metrics.filter(metric => !metric.from).map(({id}) => [id,numeric(fields[id])]))
        }));
      } catch (error) { errors.push("Ligne " + line + " : " + error.message); }
    }
    return {players,errors};
  }

  function serialize(rows) {
    return rows.map(row => row.map(value => {
      const text = String(value ?? "");
      return '"' + text.replaceAll('"','""') + '"';
    }).join(",")).join("\r\n") + "\r\n";
  }

  function template(config) {
    const examples = [
      ...(config.raw ?? []).map(item => item.example ?? item.range[0]),
      ...config.metrics.filter(metric => !metric.from).map(metric => metric.example ?? metric.range[0])
    ];
    return serialize([headers(config),["Exemple joueur",Math.max(1200,config.minimumMinutes ?? 0),
      ...(config.final.profiles ? [config.final.profiles[0].id] : []),...examples]]);
  }

  function report(config, rows) {
    const dimensions = config.nodes.filter(node => node.rules && node.id !== config.final.output);
    return serialize([["Rang","Joueur","Minutes","Poste","Version","Profil",
      ...headers(config).filter(name => name !== "name" && name !== "minutes" && name !== "profile"),
      ...dimensions.map(node => spreadsheetText(node.label)),"Score","Catégorie","Statut"],
      ...rows.map(({player,result},index) => [result.score === null ? "" : index+1,spreadsheetText(player.name),player.minutes,spreadsheetText(config.label),config.revision,
        player.profile,...(config.raw ?? []).map(({id}) => player.raw[id]),
        ...config.metrics.filter(metric => !metric.from).map(({id}) => player.metrics[id]),...dimensions.map(node => result.variables[node.id].value?.toFixed(2)),
        result.score?.toFixed(2),spreadsheetText(result.category?.label),result.score === null ? "Non calculable" : "Calculé"])]);
  }

  function spreadsheetText(value = "") {
    return /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
  }

  function download(filename, content, type = "text/csv;charset=utf-8") {
    const url = URL.createObjectURL(new Blob([content],{type}));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),0);
  }

  return {parse,template,report,download,readRows,detectSeparator,numeric,serialize,headers,spreadsheetText};
})();
