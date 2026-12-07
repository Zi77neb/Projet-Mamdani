CMFuzzy.dashboard = (() => {
  const {byId,escape:e,format,options} = CMFuzzy.dom;

  function chart(config, records) {
    const record = records.find(item => item.id === byId("radar-player").value);
    const title = byId("radar-title"), chart = byId("radar-chart");
    if (!record) {
      title.textContent = "Scores par dimension";
      chart.textContent = "Aucune évaluation calculable pour ce modèle et ces filtres.";
      return;
    }
    const dimensionIds = new Set(config.nodes.filter(node => node.dimension).map(node => node.id));
    const values = Object.values(record.result.variables).filter(variable =>
      dimensionIds.has(variable.id) && variable.value !== null);
    title.textContent = record.player.name;
    if (values.length < 3 || values.length > 12 || values.some(value => value.value === null)) {
      chart.innerHTML = '<ul>'+values.map(value => '<li>'+e(value.label)+' : '+format(value.value)+'</li>').join("")+'</ul>';
      return;
    }
    const point = (i, scale) => {
      const a = 2*Math.PI*i/values.length-Math.PI/2;
      return [160+Math.cos(a)*86*scale,117+Math.sin(a)*86*scale];
    };
    const grids = [.25,.5,.75,1].map(scale => '<polygon points="'+values.map((_,i) => point(i,scale).join(",")).join(" ")
      +'" fill="none" stroke="#dbe5df"/>').join("");
    const axes = values.map((value,i) => {
      const [x,y] = point(i,1.23);
      return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="9" fill="#355145">'+e(value.label)+'</text>';
    }).join("");
    const points = values.map(({value,bounds:[min,max]},i) => point(i,(value-min)/(max-min)).join(",")).join(" ");
    chart.innerHTML = '<svg viewBox="0 0 320 245" role="img" aria-label="Scores par dimension">'+grids+axes
      +'<polygon points="'+points+'" fill="#1f8a5840" stroke="#1f8a58" stroke-width="2"/></svg>';
  }

  function render(config, records, profileLabel) {
    const ranked = CMFuzzy.ranking.order(records).filter(record => record.result.score !== null);
    byId("kpi-players").textContent = records.length;
    byId("kpi-best").textContent = ranked.length ? format(ranked[0].result.score)+" / 100" : "—";
    byId("kpi-best-name").textContent = ranked[0]?.player.name || "Aucun joueur classé";
    byId("kpi-average").textContent = ranked.length ? format(ranked.reduce((sum,item) => sum+item.result.score,0)/ranked.length)+" / 100" : "—";
    byId("kpi-profile").textContent = profileLabel || config.label;
    byId("top-ranking").innerHTML = ranked.slice(0,5).map(({player,result},i) =>
      '<div class="ranking-row"><span class="rank">'+(i+1)+'</span><div class="player-mini"><strong>'+e(player.name)
      +'</strong><span>'+player.minutes+' min</span></div><span class="score-pill">'+format(result.score)
      +'</span><span class="category-pill">'+e(result.category?.label || "—")+'</span></div>').join("")
      || "<p>Aucun joueur classé pour ces filtres.</p>";
    options(byId("radar-player"),ranked.map(record => [record.id,record.player.name]));
    byId("radar-player").disabled = !ranked.length;
    byId("radar-player").onchange = () => chart(config, ranked);
    chart(config, ranked);
  }

  return {render};
})();
