CMFuzzy.player = (() => {
  const {byId, escape: e, format, options} = CMFuzzy.dom;
  const form = byId("player-form");
  const draftKey = "cm-fuzzy-player-draft-v2";
  const contextKey = "cm-fuzzy-team-context-v1";
  let activeMode = "quick";
  let currentConfig;

  const sections = {
    passes: ["passes_completed", "passes_attempted", "long_passes_completed", "long_passes_attempted", "pressure_passes_completed", "pressure_passes_attempted"],
    creation: ["key_passes_total", "prog_passes_total", "prog_carries_total", "xa_total", "shots_on_target_total", "goal_contrib_total", "sca_total", "xg_total"],
    defense: ["recoveries_total", "interceptions_total", "defensive_duels_won", "defensive_duels_total", "aerial_duels_won", "aerial_duels_total"],
    ball: ["dribbles_won", "dribbles_attempted", "turnovers_total"]
  };
  const quickIds = new Set([
    "passes_completed", "passes_attempted", "key_passes_total", "prog_passes_total", "prog_carries_total",
    "xa_total", "goal_contrib_total", "shots_on_target_total", "recoveries_total", "interceptions_total",
    "defensive_duels_won", "defensive_duels_total", "aerial_duels_won", "aerial_duels_total",
    "dribbles_won", "dribbles_attempted", "turnovers_total"
  ]);
  const help = {
    passes_completed: ["Passes réussies sur la période.", "Wyscout, InStat, StatsBomb ou Opta", "Ne peut pas dépasser les tentatives."],
    passes_attempted: ["Toutes les passes tentées.", "Même fournisseur que les réussies", "Doit être supérieur ou égal aux réussies."],
    key_passes_total: ["Passes précédant directement un tir.", "Wyscout / StatsBomb", "Valeur totale sur la période observée."],
    prog_passes_total: ["Passes qui avancent significativement le ballon.", "Fournisseur d’événements", "Vérifier la définition du fournisseur."],
    prog_carries_total: ["Conduites qui avancent significativement le ballon.", "Fournisseur d’événements", "Vérifier les unités avant import."],
    xa_total: ["Somme des xA des passes.", "StatsBomb, Opta ou fournisseur xA", "Donnée avancée liée à la création."],
    sca_total: ["Actions menant directement à un tir.", "StatsBomb / FBref", "Avancé: améliore le dimension Création."],
    shots_on_target_total: ["Tirs cadrés sur la période.", "Fournisseur d’événements", "Relie directement l’impact offensif."],
    goal_contrib_total: ["Buts hors penalty et passes décisives.", "Feuille de match ou fournisseur", "Indicateur bruité but mesuré séparément."],
    xg_total: ["Valeur attendue des occasions obtenues.", "StatsBomb, Opta ou Wyscout", "Avancé: améliore l’impact offensif."],
    recoveries_total: ["Possessions récupérées.", "Fournisseur d’événements", "Ajustée avec la possession de l’équipe."],
    interceptions_total: ["Interceptions réalisées.", "Fournisseur d’événements", "Ajustée avec la possession de l’équipe."],
    defensive_duels_won: ["Duels défensifs gagnés.", "Wyscout / InStat", "Ne peut pas dépasser les duels disputés."],
    defensive_duels_total: ["Duels défensifs disputés.", "Wyscout / InStat", "Doit être supérieur aux duels gagnés."],
    aerial_duels_won: ["Duels aériens gagnés.", "Wyscout / InStat", "Ne peut pas dépasser les duels disputés."],
    aerial_duels_total: ["Duels aériens disputés.", "Wyscout / InStat", "Doit être supérieur aux duels gagnés."],
    dribbles_won: ["Dribbles aboutissant à dépasser l’adversaire.", "Fournisseur d’événements", "Ne peut pas dépasser les tentatives."],
    dribbles_attempted: ["Nombre total de dribbles tentés.", "Fournisseur d’événements", "Doit être supérieur aux réussis."],
    turnovers_total: ["Pertes de balle enregistrées.", "Fournisseur d’événements", "Une valeur élevée dépend aussi de la définition du fournisseur."]
  };

  function field(item) {
    const meta = help[item.id] || ["Valeur comptée sur la période.", "Fournisseur d’événements", "Vérifier l’unité."];
    const advanced = ["long_passes_completed","long_passes_attempted","pressure_passes_completed","pressure_passes_attempted","sca_total","xg_total"].includes(item.id);
    return `<div class="field-wrap ${advanced ? "advanced-only" : ""}" data-field="${e(item.id)}">
      <label>${e(item.label)}${advanced ? " · Facultatif" : ""}
        <input type="number" inputmode="decimal" name="raw_${e(item.id)}" min="0" max="${item.range[1]}" step="any"
          value="${item.example ?? ""}" data-raw-id="${e(item.id)}" ${advanced ? "" : "required"}>
      </label>
      <small class="field-help">${e(meta[0])}<br><strong>Source :</strong> ${e(meta[1])}<br>${e(meta[2])}</small>
      <small class="field-error" data-error-for="raw_${e(item.id)}"></small>
      <small class="field-warning" data-warning-for="raw_${e(item.id)}"></small>
    </div>`;
  }

  function render(config) {
    currentConfig = config;
    byId("player-model").textContent = config.label + " · v" + config.revision;
    options(byId("profile-select"), (config.final.profiles || []).map(profile => [profile.id, profile.label]));
    form.elements.namedItem("minutes").value = config.minimumMinutes ?? 900;
    for (const [section, ids] of Object.entries(sections)) {
      const container = byId("player-fields-" + section);
      container.innerHTML = ids.map(id => config.raw.find(item => item.id === id)).filter(Boolean).map(field).join("");
    }
    restoreDraft();
    bindMode();
    bindContext();
    updateAll();
  }

  function readRaw(id) {
    const input = form.querySelector('[data-raw-id="' + id + '"]');
    if (!input) return NaN;
    return input.value.trim() ? Number(input.value.replace(",", ".")) : NaN;
  }

  function readMinutes() {
    const input = form.elements.namedItem("minutes");
    return input?.value ? Number(input.value) : NaN;
  }

  function setValidation(input, error, warning) {
    const errorEl = form.querySelector('[data-error-for="' + input.name + '"]');
    const warningEl = form.querySelector('[data-warning-for="' + input.name + '"]');
    input.classList.toggle("invalid", !!error);
    input.classList.toggle("warning", !!warning);
    if (errorEl) errorEl.textContent = error || "";
    if (warningEl) warningEl.textContent = warning || "";
  }

  function validateField(input) {
    if (!input) return true;
    const value = input.value.trim() ? Number(input.value.replace(",", ".")) : NaN;
    if (input.required && !input.value.trim()) { setValidation(input, "Champ obligatoire.", ""); return false; }
    if (input.value.trim() && (!Number.isFinite(value) || value < 0)) { setValidation(input, "Saisissez un nombre positif.", ""); return false; }
    let warning = "";
    const max = Number(input.max);
    if (Number.isFinite(max) && value > max) warning = "Valeur improbable selon la borne configurable; vérifiez l’unité.";
    setValidation(input, "", warning);
    return true;
  }

  function validatePairs() {
    let valid = true;
    const pairs = [["passes_attempted", "passes_completed"], ["defensive_duels_total", "defensive_duels_won"], ["aerial_duels_total", "aerial_duels_won"], ["dribbles_attempted", "dribbles_won"]];
    for (const [totalId, wonId] of pairs) {
      const total = form.querySelector('[data-raw-id="' + totalId + '"]');
      const won = form.querySelector('[data-raw-id="' + wonId + '"]');
      if (!total || !won) continue;
      const totalValue = total.value ? Number(total.value) : NaN;
      const wonValue = won.value ? Number(won.value) : NaN;
      if (Number.isFinite(totalValue) && Number.isFinite(wonValue) && wonValue > totalValue) {
        setValidation(won, "La valeur réussie/gagnée ne peut pas dépasser le total.", ""); valid = false;
      }
    }
    return valid;
  }

  function updateLive() {
    const minutes = readMinutes();
    const possession = Number(byId("context-possession").value) || 52;
    const per90 = id => Number.isFinite(minutes) && minutes > 0 ? readRaw(id) * 90 / minutes : null;
    const ratio = (wonId, totalId) => { const won = readRaw(wonId), total = readRaw(totalId); return Number.isFinite(won) && Number.isFinite(total) && total > 0 ? won / total * 100 : null; };
    const passing = ratio("passes_completed", "passes_attempted");
    const defensives = ratio("defensive_duels_won", "defensive_duels_total");
    const aerial = ratio("aerial_duels_won", "aerial_duels_total");
    const dribbles = ratio("dribbles_won", "dribbles_attempted");
    const metrics = [
      ["Précision des passes", passing === null ? null : format(passing) + " %"],
      ["Passes clés", per90("key_passes_total") === null ? null : format(per90("key_passes_total")) + " / 90"],
      ["xA", per90("xa_total") === null ? null : format(per90("xa_total")) + " / 90"],
      ["Tirs cadrés", per90("shots_on_target_total") === null ? null : format(per90("shots_on_target_total")) + " / 90"],
      ["Duels défensifs", defensives === null ? null : format(defensives) + " %"],
      ["Duels aériens", aerial === null ? null : format(aerial) + " %"],
      ["Dribbles", dribbles === null ? null : format(dribbles) + " %"],
      ["Possession équipe", possession + " %"]
    ];
    byId("live-metrics").innerHTML = '<div class="live-grid">' + metrics.map(([label, value]) => '<div class="live-metric"><span>' + e(label) + '</span><strong>' + e(value || "À saisir") + '</strong></div>').join("") + '</div>';

    const useful = activeMode === "complete" ? [...quickIds, "sca_total", "xg_total"] : [...quickIds];
    const filled = useful.filter(id => Number.isFinite(readRaw(id))).length;
    const completeness = useful.length ? Math.round(filled / useful.length * 100) : 0;
    const reliability = Number.isFinite(minutes) ? Math.round(Math.min(minutes / 1800, 1) * 60 + completeness * .4) : 0;
    byId("player-completeness").textContent = reliability + " % fiabilité";
    byId("player-progress-bar").style.width = completeness + "%";
    byId("player-progress-label").textContent = filled + " / " + useful.length + " champs utiles complétés";

    const nameFilled = !!form.elements.namedItem("name")?.value;
    const states = {
      identity: nameFilled && Number.isFinite(minutes),
      passes: passing !== null,
      creation: Number.isFinite(readRaw("key_passes_total")) && Number.isFinite(readRaw("xa_total")),
      defense: Number.isFinite(readRaw("recoveries_total")) && Number.isFinite(readRaw("interceptions_total")),
      ball: Number.isFinite(readRaw("turnovers_total")) && Number.isFinite(readRaw("dribbles_won")),
      summary: completeness >= 80
    };
    for (const [name, done] of Object.entries(states)) {
      const state = byId("section-state-" + name);
      if (state) state.textContent = done ? "Complet" : "À compléter";
      const details = form.closest("#player-view").querySelector('[data-section="' + name + '"]');
      if (details) details.classList.toggle("complete", !!done);
    }
  }

  function saveDraft() {
    const values = {};
    form.querySelectorAll("input[name]").forEach(input => { values[input.name] = input.value; });
    localStorage.setItem(draftKey, JSON.stringify({values, mode: activeMode}));
    localStorage.setItem(contextKey, JSON.stringify({team: byId("context-team").value, period: byId("context-period").value, possession: byId("context-possession").value}));
  }

  function restoreDraft() {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (saved?.values) for (const [name, value] of Object.entries(saved.values)) { const input = form.elements.namedItem(name); if (input) input.value = value; }
      activeMode = saved?.mode || "quick";
      const context = JSON.parse(localStorage.getItem(contextKey) || "null");
      if (context) { byId("context-team").value = context.team || ""; byId("context-period").value = context.period || ""; byId("context-possession").value = context.possession || 52; }
    } catch {}
  }

  function bindMode() {
    document.querySelectorAll("[data-player-mode]").forEach(button => {
      button.classList.toggle("active", button.dataset.playerMode === activeMode);
      button.onclick = () => { activeMode = button.dataset.playerMode; form.classList.toggle("complete-mode", activeMode === "complete"); bindMode(); updateAll(); };
    });
    form.classList.toggle("complete-mode", activeMode === "complete");
  }

  function bindContext() {
    ["context-team", "context-period", "context-possession"].forEach(id => byId(id).oninput = updateAll);
  }

  function updateAll() {
    form.querySelectorAll('input[type="number"]').forEach(validateField);
    validatePairs();
    updateLive();
    saveDraft();
  }

  function showResult(config, result) {
    const profileScores = (config.final.profiles || []).map(profile => ({profile, evaluated: CMFuzzy.evaluation.evaluateProfile(config, result.player, profile.id)})).filter(item => item.evaluated.score !== null).sort((a,b) => b.evaluated.score - a.evaluated.score);
    byId("player-result").innerHTML = `<div class="result-score"><h2>${e(result.player.name)}</h2><strong class="score">${result.score === null ? "—" : format(result.score)}</strong><p>${result.score === null ? "Score non calculable" : "/ 100 · " + e(result.category?.label || "Sans catégorie")}</p><p>${e(config.label)} · v${config.revision} · ${result.player.minutes} min</p></div>
      <div class="detail-block"><div><span>Fiabilité</span><strong>${format(result.reliability)} %</strong></div><div><span>Intervalle</span><strong>${result.interval.low === null ? "—" : format(result.interval.low) + " – " + format(result.interval.high)}</strong></div><div><span>Décision</span><strong>${e(result.recommendation)}</strong></div></div>
      <div class="interpretation-grid"><div><span>Points forts</span><strong>${result.strengths.map(e).join(', ') || "—"}</strong></div><div><span>À renforcer</span><strong>${result.weaknesses.map(e).join(', ') || "—"}</strong></div></div>
      ${profileScores.length ? '<h3>Profil adapté</h3><p>' + e(profileScores[0].profile.label) + ' · ' + format(profileScores[0].evaluated.score) + ' / 100</p>' : ''}
      ${result.warnings.length ? '<ul class="evaluation-warnings">' + result.warnings.map(warning => '<li>' + e(warning) + '</li>').join('') + '</ul>' : ''}`;
  }

  function bind(getConfig, onSubmit) {
    form.addEventListener("input", updateAll);
    form.addEventListener("keydown", event => { if (event.key === "Enter" && event.target.tagName === "INPUT") { event.preventDefault(); const inputs = [...form.querySelectorAll('input:not([type="hidden"]):not([disabled])')]; const index = inputs.indexOf(event.target); if (index >= 0 && inputs[index + 1]) inputs[index + 1].focus(); } });
    byId("clear-player").addEventListener("click", () => { form.reset(); localStorage.removeItem(draftKey); updateAll(); });
    byId("import-player-csv").addEventListener("click", () => byId("player-csv-file").click());
    byId("player-csv-file").addEventListener("change", async event => {
      const file = event.target.files[0]; if (!file) return;
      try { const parsed = CMFuzzy.csv.parse(await file.text(), currentConfig); if (parsed.errors.length) throw new Error(parsed.errors.join(" ")); const player = parsed.players[0]; form.elements.namedItem("name").value = player.name; form.elements.namedItem("minutes").value = player.minutes; form.elements.namedItem("profile").value = player.profile; for (const [id, value] of Object.entries(player.raw)) { const input = form.querySelector('[data-raw-id="' + id + '"]'); if (input) input.value = Number.isFinite(value) ? value : ""; } updateAll(); byId("player-feedback").textContent = "Une ligne CSV a pré-rempli le formulaire."; } catch (error) { byId("player-feedback").textContent = error.message; } finally { event.target.value = ""; }
    });
    form.addEventListener("submit", event => {
      event.preventEvent?.(); event.preventDefault();
      if (!validatePairs()) { byId("player-feedback").textContent = "Corrigez les incohérences avant le calcul."; return; }
      const data = new FormData(form), config = getConfig();
      const number = name => data.get(name)?.toString().trim() ? Number(data.get(name).toString().replace(",", ".")) : NaN;
      let raw = {};
      try {
        const possession = Number(byId("context-possession").value || 52);
        raw = Object.fromEntries((config.raw || []).map(({id}) => [id, id === "team_possession" ? possession : (number("raw_" + id) || null)]));
        const result = onSubmit({name: data.get("name"), minutes: number("minutes"), profile: data.get("profile"), raw, metrics:{}});
        showResult(config, result);
      } catch (error) { byId("player-feedback").textContent = error.message; }
    });
  }

  return {render, bind, showResult};
})();