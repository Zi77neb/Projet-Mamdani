const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

function setup() {
  const context = vm.createContext({structuredClone});
  for (const name of ["fuzzy","model","data","evaluation","csv","reference"]) {
    const file = path.join(__dirname,"..","js",name+".js");
    vm.runInContext(fs.readFileSync(file,"utf8"),context,{filename:file});
  }
  return vm.runInContext("CMFuzzy",context);
}

test("Reference import recomputes raw inputs and diagnoses duplicates and invalid numbers by row", () => {
  const {data,csv,reference} = setup();
  const model = data.models[0];
  const [heading,...items] = csv.readRows(reference.template(model,true));
  const column = key => heading.values.indexOf(key);
  const first = [...items[0].values], invalid = [...items[1].values], outside = [...items[2].values];
  first[column("reference_value")] = "62,5";
  invalid[column("raw_long_passes_completed")] = "ABC";
  outside[column("reference_value")] = "102";
  const values = [heading.values,first,invalid,first,outside];
  const text = values.map(row => row.map(value => '"'+String(value).replaceAll('"','""')+'"').join(";")).join("\r\n");
  const result = reference.parse(text,model,[],"score");
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].reference_value,62.5);
  assert.equal(result.rows[0].player.metrics.passing,77);
  assert.equal(result.errors.length,3);
  assert.match(result.errors[0],/^Ligne 3 : Nombre invalide/);
  assert.match(result.errors[1],/^Ligne 4 : Joueur en double/);
  assert.match(result.errors[2],/^Ligne 5 : Valeur hors/);
  assert.ok(Number.isFinite(reference.evaluate(model,{rows:result.rows})[0].score));
  first[column("reference_value")] = "Suivre de près";
  const ordinal = reference.parse(csv.serialize([heading.values,first]),model,[],"ordinal");
  assert.equal(ordinal.rows[0].reference_value,3);
  assert.equal(ordinal.rows[0].reference_label,"Suivre de près");
});

test("Reference percentiles, quantiles and same-scale errors account for ties and ranks", () => {
  const {reference} = setup();
  const rows = [{score:30,reference_value:40},{score:50,reference_value:30},
    {score:50,reference_value:30},{score:80,reference_value:10}];
  assert.equal(reference.percentile(50,rows),50);
  assert.equal(reference.quantile([30,50,50,80],.75),57.5);
  assert.equal(reference.compare(rows,"score").rho,-1);
  assert.equal(reference.compare(rows,"score").mae,30);
  assert.equal(reference.compare(rows,"rank").mae,null);
  assert.equal(reference.compare([rows[0]],"score").rho,null);
});
