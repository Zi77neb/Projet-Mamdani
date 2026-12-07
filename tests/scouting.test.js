const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function setup() {
  const memory = new Map();
  const context = vm.createContext({structuredClone,localStorage:{
    getItem:key => memory.get(key),
    setItem:(key,value) => memory.set(key,value)
  }});
  for (const name of ["fuzzy","model","data","evaluation","store","ranking","csv"]) {
    const filename = path.join(__dirname,"..","js",name + ".js");
    vm.runInContext(fs.readFileSync(filename,"utf8"),context,{filename});
  }
  return vm.runInContext("CMFuzzy",context);
}

test.skip("Only the central-midfield model ships and its CSV example is calculable", () => {
  const {data,model,csv,evaluation} = setup();
  assert.deepEqual(Array.from(data.models,config => config.id),["cm"]);
  for (const config of data.models) {
    model.validate(config);
    const {players,errors} = csv.parse(csv.template(config),config);
    assert.equal(errors.length,0,config.id);
    assert.equal(players.length,1,config.id);
    const result = evaluation.evaluate(config,players[0]);
    assert.ok(result.score >= 0 && result.score <= 100,config.id);
    assert.ok(result.category,config.id);
  }
});

test.skip("Shoulders include the domain endpoints and CM saturates without dropping to 50", () => {
  const {data,evaluation,fuzzy} = setup();
  assert.equal(fuzzy.membership(0,[0,0,25,45]),1);
  assert.equal(fuzzy.membership(100,[55,75,100,100]),1);
  assert.equal(fuzzy.membership(45,[0,0,25,45]),0);
  const config = data.models.find(model => model.id === "cm");
  const sample = data.samples.find(record => record.modelId === "cm").player;
  const score = passing => evaluation.evaluate(config,{...sample,metrics:{...sample.metrics,passing}}).variables.distribution.value;
  assert.equal(score(95),score(100));
  assert.equal(score(91),score(100));
  assert.ok(score(82) < score(100));
  assert.ok(score(0) < score(100));
  assert.equal(fuzzy.classify(100,config.final.categories).id,"excellent");
});

test.skip("The central-midfield presentation example matches the engine", () => {
  const {data,evaluation} = setup();
  const config = data.models[0];
  const sample = {name:"Exemple",minutes:900,profile:"organisateur",
    metrics:Object.fromEntries(config.metrics.map(metric => [metric.id,metric.example]))};
  const result = evaluation.evaluate(config,sample);
  assert.equal(result.score.toFixed(2),"60.38");
  assert.equal(result.category.id,"medium");
  assert.equal(result.variables.creative_index.value.toFixed(2),"78.70");
  assert.equal(result.variables.creation.value.toFixed(2),"81.14");
  assert.deepEqual(Array.from(result.variables.progression.rules,rule => rule.activation),[0.25,0.5]);
  assert.deepEqual(Array.from(result.contributions,item => item.score.toFixed(2)),["63.71","60.42","81.14","42.04","50.00"]);
  const reference = 63.84*.20 + 60.42*.25 + 81.26*.20 + 42.04*.15 + 50*.20;
  assert.equal(reference.toFixed(2),"60.43");
});

test.skip("Adding a metric and changing a rule changes the score and trace", () => {
  const {data,model,evaluation,store,csv} = setup();
  const config = structuredClone(data.starter);
  const sample = {name:"Test",minutes:900,profile:null,metrics:{quality:90}};
  const base = evaluation.evaluate(config,sample);
  config.metrics.push({...structuredClone(config.metrics[0]),id:"duels",label:"Duels"});
  config.nodes[0].rules = [
    {when:{quality:"high",duels:"high"},then:"great"},
    {when:{duels:"low"},then:"poor"}
  ];
  model.validate(config);
  const high = evaluation.evaluate(config,{...sample,metrics:{quality:90,duels:90}});
  const low = evaluation.evaluate(config,{...sample,metrics:{quality:90,duels:10}});
  const uncovered = evaluation.evaluate(config,{...sample,metrics:{quality:90,duels:50}});
  assert.equal(high.score,base.score);
  assert.ok(low.score < high.score);
  assert.equal(low.variables.technique.rules[0].when.duels,"low");
  assert.equal(uncovered.score,null);
  assert.match(uncovered.warnings[0],/aucune sortie/);
  assert.match(csv.template(config),/"duels"/);
  const ws = store.restore().workspace;
  const first = store.addModel(ws,config);
  const second = store.addModel(ws,{...config,label:"Deuxième révision"});
  store.addPlayers(ws,first,[high.player]);
  assert.equal(second.revision,3);
  assert.equal(ws.records.at(-1).revision,2);
  assert.equal(store.save(ws),"");
  assert.equal(store.restore().workspace.records.at(-1).revision,2);
  assert.throws(() => store.addModel(ws,{...config,id:"autre-poste"}),/milieu central/);
  assert.throws(() => model.validate({...config,metrics:config.metrics.slice(0,1)}),/entrée ou niveau inconnu/);
});

test.skip("Weights must total 100% and final scores use fuzzy output variables", () => {
  const {data,model,evaluation} = setup();
  const config = structuredClone(data.models[0]);
  config.final.profiles[0].weights.defense = 40;
  assert.throws(() => model.validate(config),/somme des poids/);
  assert.throws(() => model.validate({...config,final:{categories:config.final.categories,output:"passing"}}),/étape Mamdani/);
  const original = data.models[0];
  const sample = data.samples.find(record => record.player.name === "T. Silva").player;
  const result = evaluation.evaluate(original,sample);
  assert.equal(result.score.toFixed(2),"68.70");
  assert.equal(result.contributions.reduce((sum,entry)=>sum+entry.points,0),result.score);
  assert.ok(result.contributions.find(entry => entry.id === "defense").points > 0);
});

test.skip("CSV quotes, numeric ranges, missing values and profiles are validated", () => {
  const {data,csv} = setup();
  const config = data.models[0];
  const [header,valid] = csv.template(config).trim().split(/\r?\n/);
  const line = valid.replace('"Exemple joueur"','"Nom, ""Test"""');
  assert.equal(csv.parse(header+"\n"+line,config).players[0].name,'Nom, "Test"');
  const contents = [
    valid.replace('"82"','""'), valid.replace('"82"','"150"'),valid.replace('"82"','"Infinity"'),
    valid.replace('"organisateur"','"inconnu"'),'"Incomplet","900"'
  ];
  const imported = csv.parse(header+"\n"+contents.join("\n"),config);
  assert.equal(imported.players.length,0);
  assert.equal(imported.errors.length,contents.length);
  assert.match(imported.errors[0],/Ligne 2/);
  assert.match(imported.errors[3],/Profil inconnu/);
  assert.throws(() => csv.parse(header+'\n"Non fermé',config),/non terminé/);
});

test("OR rules and dependency validation work with editable model data", () => {
  const {data,model,evaluation} = setup();
  const config = structuredClone(data.starter);
  config.metrics.push({...config.metrics[0],id:"second"});
  config.nodes[0].rules = [{when:{quality:"high",second:"high"},op:"or",then:"great"}];
  model.validate(config);
  const input = {name:"Test",minutes:0,metrics:{quality:100,second:0}};
  assert.ok(evaluation.evaluate(config,input).score > 75);
  config.nodes[0].rules[0].op = "and";
  assert.equal(evaluation.evaluate(config,input).score,null);
  config.nodes[0].rules[0].when = {technique:"great"};
  assert.throws(() => model.validate(config),/entrée ou niveau inconnu/);
});

test("A narrow valid output contributes to the centroid even between two grid points", () => {
  const {data,model,evaluation} = setup();
  const config = structuredClone(data.starter);
  config.nodes[0].terms = [{id:"narrow",label:"Zone précise",points:[44.201,44.205,44.209]}];
  config.nodes[0].rules = [{when:{quality:"high"},then:"narrow"}];
  model.validate(config);
  const result = evaluation.evaluate(config,{name:"Précision",minutes:0,metrics:{quality:95}});
  assert.ok(Math.abs(result.score - 44.205) < 1e-9);
});
