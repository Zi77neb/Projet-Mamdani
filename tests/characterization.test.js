const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function setup() {
  const context = vm.createContext({structuredClone,localStorage:{
    getItem:() => null,
    setItem:() => {}
  }});
  for (const name of ["fuzzy","model","data","evaluation","store","ranking","csv"])
    vm.runInContext(fs.readFileSync(path.join(__dirname,"..","js",name+".js"),"utf8"),context,{filename:name+".js"});
  return vm.runInContext("CMFuzzy",context);
}

test("CM v2 is the only shipped model and validates", () => {
  const {data,model} = setup();
  assert.deepEqual(Array.from(data.models,config => config.id),["cm"]);
  assert.equal(data.models[0].revision,3);
  model.validate(data.models[0]);
});

test("Demo players evaluate through raw data and profile output nodes", () => {
  const {data,evaluation} = setup();
  const config = data.models[0];
  for (const record of data.samples) {
    const result = evaluation.evaluate(config,record.player);
    assert.ok(result.score === null || (result.score >= 0 && result.score <= 100));
  }
  const martin = data.samples.find(record => record.player.name === "L. Martin").player;
  const result = evaluation.evaluate(config,martin);
  assert.ok(Math.abs(result.variables.passing.raw - 88) < 0.1);
  assert.equal(result.player.profile,"organisateur");
  assert.ok(result.score > 0);
});

test("Ratio and per90 formulas calculate the expected metrics", () => {
  const {data,model} = setup();
  const config = data.models[0];
  const input = {
    name:"Exemple",
    minutes:900,
    profile:"organisateur",
    raw:{passes_completed:410,passes_attempted:500,key_passes_total:20,prog_passes_total:70,prog_carries_total:34,recoveries_total:68,interceptions_total:18,xa_total:1.8,goal_contrib_total:2.5}
  };
  const player = model.validatePlayer(config,input);
  assert.equal(player.metrics.passing,82);
  assert.equal(player.metrics.key_passes,2);
  assert.equal(player.metrics.progressive_passes,7);
});

test("Padj adjusts defensive actions to opponent possession and supports optional data", () => {
  const {data,model,evaluation} = setup();
  const config = structuredClone(data.models[0]);

  config.raw.push({id:"defensive_actions","label":"Actions défensives","range":[0,5000],example:40,optional:true});
  config.metrics.push({
    id:"defensive_actions_padj",label:"Actions défensives ajustées",unit:"/ 90 ajustées",
    range:[0,100],scale:[0,20],terms:[{id:"low",label:"Faible",points:[0,0,25,45]},{id:"mid",label:"Moyen",points:[30,50,70]},{id:"high",label:"Élevé",points:[55,75,100,100]}],
    from:{type:"padj",of:"defensive_actions",possession:"team_possession"}
  });
  model.validate(config);
  const input = {
    name:"Exemple",minutes:900,profile:"organisateur",
    raw:{passes_completed:410,passes_attempted:500,team_possession:50,defensive_actions:40,
      key_passes_total:20,prog_passes_total:70,prog_carries_total:34,recoveries_total:68,
      interceptions_total:18,xa_total:1.8,goal_contrib_total:2.5,
      dribbles_won:15,dribbles_attempted:20,turnovers_total:5,own_third_turnovers_total:1,
      defensive_duels_won:30,defensive_duels_total:50,aerial_duels_won:12,aerial_duels_total:24,
      pressures_successful_total:30,sca_total:20,shots_on_target_total:5,xg_total:2,
      fouls_total:8,yellow_cards_total:1}
  };
  const player = model.validatePlayer(config,input);
  assert.equal(player.metrics.defensive_actions_padj,40);
  const missing = model.validatePlayer(config,{...input,raw:{...input.raw,team_possession:null}});
  assert.equal(missing.metrics.defensive_actions_padj,null);
  assert.equal(evaluation.evaluate(config,input).score !== null,true);
});

test("CSV template uses raw_* columns and accepts a complete example", () => {
  const {data,csv,model} = setup();
  const config = data.models[0];
  const template = csv.template(config);
  assert.match(template,/raw_passes_completed/);
  assert.match(template,/raw_passes_attempted/);
  const parsed = csv.parse(template,config);
  assert.equal(parsed.errors.length,0);
  assert.equal(parsed.players.length,1);
  model.validatePlayer(config,parsed.players[0]);
});

test("CSV accepts semicolon and decimal comma, while optional raw fields may be empty", () => {
  const {data,csv} = setup();
  const config = data.models[0];
  const lines = csv.template(config).trim().split(/\r?\n/);
  const headers = lines[0].replaceAll('"','').replaceAll(",",";").split(";");
  const semicolonLine = lines[1].replace(/,/g,";");
  const index = headers.indexOf("raw_long_passes_completed");
  const fields = semicolonLine.replaceAll('"','').split(";");
  fields[index] = "";
  const passingIndex = headers.indexOf("raw_passes_completed");
  fields[passingIndex] = "410,5";
  const parsed = csv.parse(headers.join(";")+"\n"+fields.map(value => '"'+value+'"').join(";"),config);
  assert.equal(parsed.errors.length,0);
  assert.equal(parsed.players.length,1);
});

test("A zero denominator returns an unavailable metric and warning", () => {
  const {data,evaluation} = setup();
  const config = data.models[0];
  const sample = structuredClone(data.samples[0].player);
  sample.raw.passes_attempted = 0;
  sample.raw.passes_completed = 0;
  const result = evaluation.evaluate(config,sample);
  assert.equal(result.variables.passing.value,null);
  assert.ok(result.warnings.some(warning => /Distribution/.test(warning)));
});

test("Player output includes reliability, uncertainty and conservative decision", () => {
  const {data,evaluation} = setup();
  const config = data.models[0];
  const player = structuredClone(data.samples[0].player);
  player.minutes = 300;
  const result = evaluation.evaluate(config,player);
  assert.ok(result.reliability >= 0 && result.reliability <= 100);
  assert.ok(result.interval.low <= result.score && result.interval.high >= result.score);
  assert.equal(typeof result.recommendation,"string");
  assert.equal(Array.isArray(result.strengths),true);
  assert.equal(Array.isArray(result.weaknesses),true);
});

test("Legacy starter model remains valid", () => {
  const {data,model,evaluation} = setup();
  model.validate(data.starter);
  const result = evaluation.evaluate(data.starter,{name:"Test",minutes:900,metrics:{quality:90}});
  assert.ok(result.score !== null);
});

test("The OR and centroid logic remains exact", () => {
  const {data,model,evaluation,fuzzy} = setup();
  assert.equal(fuzzy.membership(0,[0,0,25,45]),1);
  assert.equal(fuzzy.membership(100,[55,75,100,100]),1);

  const config = structuredClone(data.starter);
  config.nodes[0].terms = [{id:"narrow",label:"Zone précise",points:[44.201,44.205,44.209]}];
  config.nodes[0].rules = [{when:{quality:"high"},then:"narrow"}];
  model.validate(config);
  const result = evaluation.evaluate(config,{name:"Précision",minutes:0,metrics:{quality:95}});
  assert.ok(Math.abs(result.score - 44.205) < 1e-9);
});

test("Every v3 profile can evaluate a player through an explicit output node", () => {
  const {data,evaluation} = setup();
  const config = data.models[0];
  const player = data.samples[0].player;
  for (const profile of config.final.profiles) {
    const result = evaluation.evaluateProfile(config,player,profile.id);
    assert.ok(result.score === null || (result.score >= 0 && result.score <= 100));
  }
  assert.throws(() => evaluation.evaluateProfile(config,player,"profil_inconnu"),/Profil inconnu/);
});

test("Expert profiles cover demo players and a simple metric improvement is monotonic", () => {
  const {data,evaluation} = setup();
  const config = data.models[0];
  for (const record of data.samples) {
    const result = evaluation.evaluate(config,record.player);
    assert.ok(result.score === null || (result.score >= 0 && result.score <= 100));
  }

  const starter = structuredClone(data.starter);
  starter.nodes[0].rules = [
    {when:{quality:"low"},then:"poor"},
    {when:{quality:"mid"},then:"average"},
    {when:{quality:"high"},then:"great"}
  ];
  const low = evaluation.evaluate(starter,{name:"Faible",minutes:900,metrics:{quality:10}}).score;
  const mid = evaluation.evaluate(starter,{name:"Moyen",minutes:900,metrics:{quality:50}}).score;
  const high = evaluation.evaluate(starter,{name:"Élevé",minutes:900,metrics:{quality:95}}).score;
  assert.ok(low <= mid && mid <= high);

  const weak = evaluation.evaluate(starter,{name:"Extrême faible",minutes:900,metrics:{quality:0}}).score;
  const strong = evaluation.evaluate(starter,{name:"Extrême fort",minutes:900,metrics:{quality:100}}).score;
  assert.ok(strong > weak);
});

test("Invalid profiles and reserved identifiers are rejected", () => {
  const {data,model} = setup();
  assert.throws(() => model.validate({...structuredClone(data.models[0]),id:"__proto__"}),/Poste/);
  const unknownRule = structuredClone(data.models[0]);
  unknownRule.nodes.find(node => node.rules).rules = undefined;
  assert.throws(() => model.validate(unknownRule));
});
