CMFuzzy.data = (() => {
  const term = (id, label, points) => ({id, label, points});
  const levels = [
    term("low","Faible",[0,0,25,45]), term("mid","Moyen",[30,50,70]), term("high","Élevé",[55,75,100,100])
  ];
  const outputTerms = [
    term("poor","Faible",[0,0,28,46]), term("fair","Modéré",[7,25,45,63]),
    term("average","Moyen",[22,40,60,78]), term("good","Bon",[37,55,75,93]),
    term("great","Élevé",[54,72,100,100])
  ];
  const categories = [
    term("weak","Faible",[0,0,22,42]), term("medium","Moyen",[30,50,70]),
    term("good","Bon",[58,72,86]), term("excellent","Excellent",[78,88,100,100])
  ];
  const scoreRange = [0,100];
  const single = { low:"poor", mid:"average", high:"great" };
  const pairs = [
    ["low","low","poor"], ["low","mid","fair"], ["low","high","average"],
    ["mid","low","fair"], ["mid","mid","average"], ["mid","high","good"],
    ["high","low","average"], ["high","mid","good"], ["high","high","great"]
  ];
  const rule = (when, then) => ({when, then});

  // ÉTAGE 1 : métriques (3 niveaux) -> dimensions (5 niveaux)
  function cmNode(id, label, first, second) {
    const rules = second
      ? pairs.map(([left,right,then]) => rule({[first]:left,[second]:right},then))
      : Object.entries(single).map(([value,then]) => rule({[first]:value},then));
    return {id,label,range:scoreRange,terms:outputTerms,rules};
  }
  const dimension = (...args) => ({...cmNode(...args), dimension:true});

  // Règles finales expertes : hypothèses à faire valider par les entraîneurs.
  function expertNode(id, label, expertRules) {
    return {id,label,range:scoreRange,terms:outputTerms,rules:expertRules.map(item =>
      rule(item.when,item.then))};
  }

  // ÉTAGE 2 : étapes à 2 entrées (5 niveaux x 5 niveaux = 25 règles).
  // bias = importance de la 1re entrée (0.5 = égale, 0.65 = dominante).
  const grades = ["poor","fair","average","good","great"];
  function gradeNode(id, label, first, second, bias = 0.5) {
    const rules = [];
    grades.forEach((a, i) => grades.forEach((b, j) =>
      rules.push(rule({[first]:a,[second]:b}, grades[Math.round(bias * i + (1 - bias) * j)]))));
    return {id,label,range:scoreRange,terms:outputTerms,rules};
  }

  // COUCHE DONNÉES BRUTES : ce que l'académie saisit (comptages)
  const raw = (id, label, example, max = 5000, optional = false, source = "Fournisseur d’événements") =>
    ({id,label,range:[0,max],example,optional,source,rationale:"Hypothèse à calibrer sur des données réelles."});
  // Formules : ratio, per90, et actions défensives ajustées à la possession adverse.
  const ratio = (num, den) => ({type:"ratio", num, den});
  const per90 = of => ({type:"per90", of});
  const padj = (of, possession) => ({type:"padj", of, possession});

  const metric = (id, label, unit, range, scale, example, direction, from, source, rationale, optional = false) =>
    ({id,label,unit,range,scale,terms:levels,example,direction,from,source,rationale,optional});

  const cm = {
    id:"cm", label:"Milieu central", revision:3, minimumMinutes:900,
    raw:[
      raw("passes_completed","Passes réussies",410),
      raw("passes_attempted","Passes tentées",500),
      raw("long_passes_completed","Passes longues réussies",45,5000,true),
      raw("long_passes_attempted","Passes longues tentées",60,5000,true),
      raw("pressure_passes_completed","Passes sous pression réussies",30,5000,true),
      raw("pressure_passes_attempted","Passes sous pression tentées",40,5000,true),
      raw("key_passes_total","Passes clés (total)",21),
      raw("prog_passes_total","Passes progressives (total)",72),
      raw("prog_carries_total","Courses progressives (total)",34),
      raw("recoveries_total","Possessions récupérées (total)",68),
      raw("interceptions_total","Interceptions (total)",18),
      raw("xa_total","Passes décisives attendues, xA (total)",1.8,100,true),
      raw("goal_contrib_total","Buts hors penalty + passes décisives (total)",2.5,100,true),
      raw("team_possession","Possession de l’équipe (%)",52,100,true),
      raw("defensive_duels_won","Duels défensifs gagnés",25,5000,true),
      raw("defensive_duels_total","Duels défensifs disputés",50,5000,true),
      raw("aerial_duels_won","Duels aériens gagnés",12,5000,true),
      raw("aerial_duels_total","Duels aériens disputés",25,5000,true),
      raw("turnovers_total","Pertes de balle (total)",20,5000,true),
      raw("dribbles_won","Dribbles réussis",15,5000,true),
      raw("dribbles_attempted","Dribbles tentés",22,5000,true),
      raw("sca_total","Actions menant à un tir, SCA (total)",30,5000,true),
      raw("shots_on_target_total","Tirs cadrés (total)",8,5000,true),
      raw("xg_total","xG (total)",3,100,true)
    ],
    metrics:[
      metric("passing","Précision des passes","%",[0,100],[65,92],undefined,undefined,ratio("passes_completed","passes_attempted"),"Wyscout / InStat / StatsBomb / Opta","Mesure la capacité à conserver le ballon."),
      metric("long_passing","Précision des passes longues","%",[0,100],[45,85],undefined,"higher",ratio("long_passes_completed","long_passes_attempted"),"Fournisseur d’événements","Mesure le changement de rythme vers les zones éloignées.",true),
      metric("pressure_passing","Précision sous pression","%",[0,100],[40,80],undefined,"higher",ratio("pressure_passes_completed","pressure_passes_attempted"),"Fournisseur d’événements","Mesure la gestion technique en situation de pression.",true),
      metric("key_passes","Passes clés","/ 90",[0,100],[0,5],undefined,undefined,per90("key_passes_total"),"Fournisseur d’événements","Mesure le volume de création directe."),
      metric("progressive_passes","Passes progressives","/ 90",[0,100],[2,10],undefined,undefined,per90("prog_passes_total"),"Fournisseur d’événements","Mesure l’avancée du ballon par la passe."),
      metric("progressive_carries","Courses progressives","/ 90",[0,100],[1,6],undefined,undefined,per90("prog_carries_total"),"Fournisseur d’événements","Mesure l’avancée du ballon par la conduite."),
      metric("recoveries","Possessions récupérées","/ 90",[0,500],[3,10],undefined,undefined,padj("recoveries_total","team_possession"),"Fournisseur d’événements","Mesure la récupération avec ajustement supposé à la possession."),
      metric("interceptions","Interceptions ajustées","/ 90",[0,500],[0.5,4],undefined,undefined,padj("interceptions_total","team_possession"),"Fournisseur d’événements","Mesure la lecture défensive indépendamment du volume de possession."),
      metric("xa","Passes décisives attendues (xA)","/ 90",[0,10],[0,1],undefined,undefined,per90("xa_total"),"Fournisseur d’événements","Mesure la qualité des occasions créées."),
      metric("contributions","Buts hors penalty + passes décisives","/ 90",[0,100],[0,2],undefined,"higher",per90("goal_contrib_total"),"Fournisseur d’événements","Indicateur bruité utilisé avec un faible poids ou une faible priorité."),
      metric("defensive_duels","Duels défensifs gagnés","%",[0,100],[35,75],undefined,"higher",ratio("defensive_duels_won","defensive_duels_total"),"Fournisseur d’événements","Mesure la robustesse défensive individuelle."),
      metric("aerial_duels","Duels aériens gagnés","%",[0,100],[25,70],undefined,"higher",ratio("aerial_duels_won","aerial_duels_total"),"Fournisseur d’événements","Mesure le jeu aérien défensif et offensif."),
      metric("turnovers","Pertes de balle","/ 90",[0,100],[0,8],undefined,"lower",per90("turnovers_total"),"Fournisseur d’événements","Pénalise la gestion risquée du ballon."),
      metric("dribble_success","Dribbles réussis","%",[0,100],[30,80],undefined,"higher",ratio("dribbles_won","dribbles_attempted"),"Fournisseur d’événements","Mesure l’élimination et l’accès au terrain avancé."),
      metric("sca","Actions menant à un tir","/ 90",[0,100],[1,8],undefined,"higher",per90("sca_total"),"Fournisseur d’événements","Mesure la contribution à la génération d’occasion.",true),
      metric("shots_on_target","Tirs cadrés","/ 90",[0,100],[0,3],undefined,"higher",per90("shots_on_target_total"),"Fournisseur d’événements","Mesure la dangerosité directe."),
      metric("xg","xG","/ 90",[0,10],[0,0.8],undefined,"higher",per90("xg_total"),"Fournisseur d’événements","Mesure la valeur attendue des occasions obtenues.",true),
    ],
    nodes:[
      // indices dérivés (combinaison linéaire de métriques)
      {id:"distribution_index",label:"Indice de distribution",range:[0,300],scale:[0,100],terms:levels,combine:{passing:1,long_passing:0.5,pressure_passing:0.5}},
      {id:"creative_index",label:"Indice de création",range:[0,135],scale:[0.5,3.2],terms:levels,combine:{key_passes:0.65,xa:7,sca:0.5}},
      {id:"attack_index",label:"Indice offensif",range:[0,4200],scale:[5,35],terms:levels,combine:{shots_on_target:70,contributions:35,xg:100}},
      // étage 1 : les 5 dimensions
      dimension("distribution","Distribution","distribution_index"),
      dimension("progression","Progression","progressive_passes","progressive_carries"),
      dimension("creation","Création","creative_index"),
      dimension("defense","Défense","recoveries","interceptions"),
      dimension("duels","Duels et jeu aérien","defensive_duels","aerial_duels"),
      dimension("ball_security","Gestion du ballon","dribble_success","turnovers"),
      dimension("offense","Offensif","attack_index"),
      // étage 2 : regroupements
      gradeNode("ball_play","Jeu avec ballon","distribution","progression"),
      gradeNode("impact","Impact offensif","creation","offense"),
      // étage 3 : sorties finales expertes par profil
      expertNode("final_organisateur","Score organisateur",[
        rule({ball_play:"great",impact:"great"},"great"),
        rule({ball_play:"good",impact:"good"},"good"),
        rule({ball_play:"great",impact:"average"},"good"),
        rule({ball_security:"poor"},"fair")
      ]),
      expertNode("final_box","Score box-to-box",[
        rule({defense:"great",impact:"great"},"great"),
        rule({defense:"good",impact:"good"},"good"),
        rule({defense:"average",impact:"average"},"average"),
        rule({defense:"poor"},"poor")
      ]),
      expertNode("final_sentinelle","Score sentinelle défensive",[
        rule({defense:"great",ball_play:"good"},"great"),
        rule({defense:"good",ball_play:"average"},"good"),
        rule({defense:"average"},"average"),
        rule({defense:"poor"},"poor"),
        rule({ball_security:"poor"},"fair")
      ]),
      expertNode("final_meneur_creatif","Score meneur créatif",[
        rule({creation:"great",impact:"great"},"great"),
        rule({creation:"good",ball_play:"good"},"good"),
        rule({creation:"average",impact:"average"},"average"),
        rule({creation:"poor"},"fair")
      ])
    ],
    decision:{minimumReliability:60,recruit:75,follow:60,review:45,status:"hypotheses_a_calibrer"},
    referenceStatus:"hypothese_a_calibrer",
    ageCategories:["U15","U17","U19","senior"],
    final:{categories,profiles:[
      {id:"organisateur",label:"Organisateur",output:"final_organisateur"},
      {id:"box",label:"Box-to-box",output:"final_box"},
      {id:"sentinelle",label:"Sentinelle défensive",output:"final_sentinelle"},
      {id:"meneur_creatif",label:"Meneur créatif",output:"final_meneur_creatif"}
    ]}
  };

  const starter = {
    id:"cm",label:"Milieu central · nouveau modèle",revision:1,minimumMinutes:0,
    metrics:[metric("quality","Qualité technique","%",[0,100],[0,100],65)],
    nodes:[cmNode("technique","Technique","quality")],
    final:{output:"technique",categories}
  };

  // Joueurs de démonstration : les anciennes valeurs par 90 min sont converties en totaux bruts.
  const cmPlayers = [
    ["L. Martin",1480,"organisateur",88,2.8,9.1,4.2,7.1,2.1,0.24,0.38],
    ["Y. Koné",1320,"box",82,1.9,7.6,5.1,8.4,2.6,0.16,0.21],
    ["A. Benali",1710,"sentinelle",79,1.4,5.8,2.8,9.2,3.3,0.11,0.16],
    ["T. Silva",960,"organisateur",85,2.2,8.4,3.7,6.5,1.7,0.21,0.29],
    ["M. Duarte",1180,"box",76,1.1,6.1,3.1,7.8,2.4,0.09,0.12]
  ];
  const samples = cmPlayers.map(([name,minutes,profile,...values], index) => {
    const v = {
      passing:values[0], key_passes:values[1], progressive_passes:values[2],
      progressive_carries:values[3], recoveries:values[4], interceptions:values[5],
      xa:values[6], contributions:values[7]
    };
    const f = minutes / 90, total = x => Math.round(x * f * 100) / 100;
    const attempted = Math.round(f * 55);
    return {
      id:"cm-demo-" + index, modelId:cm.id, revision:cm.revision,
      player:{name,minutes,profile,metrics:{},raw:{
        passes_attempted:attempted, passes_completed:Math.round(attempted * v.passing / 100),
        key_passes_total:total(v.key_passes), prog_passes_total:total(v.progressive_passes),
        prog_carries_total:total(v.progressive_carries), recoveries_total:total(v.recoveries),
        interceptions_total:total(v.interceptions), xa_total:total(v.xa),
        goal_contrib_total:total(v.contributions), team_possession:52,
        long_passes_completed:Math.round(total(45)), long_passes_attempted:Math.round(total(60)),
        pressure_passes_completed:Math.round(total(30)), pressure_passes_attempted:Math.round(total(40)),
        passes_received_total:Math.round(total(55)), last_third_passes_total:Math.round(total(7)),
        box_passes_total:Math.round(total(3)), progressive_receptions_total:Math.round(total(40)),
        tackles_total:Math.round(total(3)), defensive_duels_won:Math.round(total(30)),
        defensive_duels_total:Math.round(total(55)), aerial_duels_won:Math.round(total(12)),
        aerial_duels_total:Math.round(total(24)), pressures_successful_total:Math.round(total(7)),
        turnovers_total:Math.round(total(3)), own_third_turnovers_total:Math.round(total(1)),
        dribbles_won:Math.round(total(4)), dribbles_attempted:Math.round(total(6)),
        sca_total:Math.round(total(3)), shots_on_target_total:Math.round(total(1)),
        xg_total:0.3, fouls_total:Math.round(total(2)), yellow_cards_total:Math.max(0,index % 3)
      }}
    };
  });
  return { models:[cm], starter, samples };
})();