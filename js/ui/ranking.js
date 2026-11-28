CMFuzzy.rankingView = (() => {
  const {byId,escape:e,format,options} = CMFuzzy.dom;

  function configure(config) {
    const profiles = config.final.profiles || [];
    options(byId("ranking-profile"),[["","Tous les profils"],...profiles.map(p => [p.id,p.label])],"");
    byId("ranking-profile-field").hidden = !profiles.length;
    byId("minimum-minutes").value = config.minimumMinutes ?? 0;
  }

  function render(config, rows, sensitivity, onOpen) {
    const dimensions = config.nodes.filter(node => node.rules && node.id !== config.final.output);
    const profileLabels = new Map(config.final.profiles?.map(profile => [profile.id,profile.label]));
    byId("ranking-head").innerHTML = "<tr>" + ["Rang","Joueur",...dimensions.map(node => node.label),"Score","Catégorie"]
      .map(label => '<th scope="col">'+e(label)+'</th>').join("") + "</tr>";
    byId("ranking-body").innerHTML = rows.map(({id,player,result},i) => `
      <tr><td>${result.score === null ? "—" : i+1}</td>
      <td><button class="text-button" data-record="${e(id)}">${e(player.name)}</button><br>${player.minutes} min
      ${player.profile ? ' · '+e(profileLabels.get(player.profile)) : ""}</td>
      ${dimensions.map(node => '<td>'+format(result.variables[node.id].value)+'</td>').join("")}
      <td><strong>${format(result.score)}</strong></td><td>${e(result.category?.label || (result.score === null ? "Non calculable" : "Sans catégorie"))}</td></tr>`).join("")
      || '<tr><td colspan="'+(dimensions.length+4)+'">Aucun joueur pour ces filtres.</td></tr>';
    byId("ranking-body").querySelectorAll("[data-record]").forEach(button =>
      button.addEventListener("click",() => onOpen(rows.find(record => record.id === button.dataset.record))));
    byId("ranking-summary").textContent = config.label+" · v"+config.revision+" · "+rows.length+" résultat(s)"
      +(config.final.profiles && !byId("ranking-profile").value ? " · Classement mixte. Filtrez un profil pour appliquer les mêmes poids." : "");
    byId("sensitivity-list").innerHTML = sensitivity.map(({label,top}) =>
      '<div class="sensitivity-item"><span>'+e(label)+'</span><strong>'+format(top?.result.score)+'</strong><span>'+e(top?.player.name || "—")+'</span></div>').join("")
      || "<p>Analyse disponible pour les modèles pondérés avec des joueurs éligibles.</p>";
  }
  return {configure,render};
})();
