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
  function cmNode(id, label, first, second) {
    const rules = second
      ? pairs.map(([left,right,then]) => rule({[first]:left,[second]:right},then))
      : Object.entries(single).map(([value,then]) => rule({[first]:value},then));
    return {id,label,range:scoreRange,terms:outputTerms,rules};
  }

  const metric = (id, label, unit, range, scale, example, direction) =>
    ({id,label,unit,range,scale,terms:levels,example,direction});
  const cm = {
    id:"cm", label:"Milieu central", revision:1, minimumMinutes:900,
    metrics:[
      metric("passing","Précision des passes","%",[0,100],[65,92],82),
      metric("key_passes","Passes clés","/ 90",[0,100],[0,5],2.1),
      metric("progressive_passes","Passes progressives","/ 90",[0,100],[2,10],7.2),
      metric("progressive_carries","Courses progressives","/ 90",[0,100],[1,6],3.4),
      metric("recoveries","Possessions récupérées","/ 90",[0,100],[3,10],6.8),
      metric("interceptions","Interceptions","/ 90",[0,100],[0.5,4],1.8),
      metric("xa","Passes décisives attendues (xA)","/ 90",[0,10],[0,1],0.18),
      metric("contributions","Buts + passes décisives","/ 90",[0,100],[0,2],0.25)
    ],
    nodes:[
      {id:"creative_index",label:"Indice de création",range:[0,135],scale:[0.5,3.2],terms:levels,combine:{key_passes:0.65,xa:7}},
      {id:"attack_index",label:"Indice offensif",range:[0,4200],scale:[5,35],terms:levels,combine:{xa:70,contributions:35}},
      cmNode("distribution","Distribution","passing"),
      cmNode("progression","Progression","progressive_passes","progressive_carries"),
      cmNode("creation","Création","creative_index"),
      cmNode("defense","Défense","recoveries","interceptions"),
      cmNode("offense","Offensif","attack_index")
    ],
    final:{categories,profiles:[
      {id:"organisateur",label:"Organisateur",weights:{distribution:20,progression:25,creation:20,defense:15,offense:20}},
      {id:"box",label:"Box-to-box",weights:{distribution:15,progression:25,creation:15,defense:25,offense:20}},
      {id:"defensif",label:"Défensif",weights:{distribution:15,progression:15,creation:10,defense:40,offense:20}}
    ]}
  };

  const starter = {
    id:"cm",label:"Milieu central · nouveau modèle",revision:1,minimumMinutes:0,
    metrics:[metric("quality","Qualité technique","%",[0,100],[0,100],65)],
    nodes:[cmNode("technique","Technique","quality")],
    final:{output:"technique",categories}
  };
  const cmPlayers = [
    ["L. Martin",1480,"organisateur",88,2.8,9.1,4.2,7.1,2.1,0.24,0.38],
    ["Y. Koné",1320,"box",82,1.9,7.6,5.1,8.4,2.6,0.16,0.21],
    ["A. Benali",1710,"defensif",79,1.4,5.8,2.8,9.2,3.3,0.11,0.16],
    ["T. Silva",960,"organisateur",85,2.2,8.4,3.7,6.5,1.7,0.21,0.29],
    ["M. Duarte",1180,"box",76,1.1,6.1,3.1,7.8,2.4,0.09,0.12]
  ];
  const samples = cmPlayers.map(([name,minutes,profile,...values], index) => ({
    id:"cm-demo-" + index, modelId:cm.id, revision:cm.revision,
    player:{name,minutes,profile,metrics:Object.fromEntries(cm.metrics.map(({id},i)=>[id,values[i]]))}
  }));
  return { models:[cm], starter, samples };
})();
