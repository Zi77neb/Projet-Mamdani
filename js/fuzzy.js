const CMFuzzy = {};

CMFuzzy.fuzzy = (() => {
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function membership(value, points) {
    const [a, b, c, d] = points.length === 3
      ? [points[0], points[1], points[1], points[2]]
      : points;
    if (value < a || value > d) return 0;
    if (value >= b && value <= c) return 1;
    return value < b ? (value - a) / (b - a) : (d - value) / (d - c);
  }

  function degrees(value, terms) {
    return Object.fromEntries(terms.map(term => [term.id, membership(value, term.points)]));
  }

  function classify(value, terms) {
    return terms.reduce((best, term) => {
      const degree = membership(value, term.points);
      return degree > (best?.degree ?? 0) ? { id: term.id, label: term.label, degree } : best;
    }, null);
  }

  function centroid(curves) {
    const knots = new Set([0,1]);
    for (const {points,activation} of curves) {
      const [a,b,c,d] = points.length === 3 ? [points[0],points[1],points[1],points[2]] : points;
      for (const point of [a,b,c,d,a+(b-a)*activation,d-(d-c)*activation]) knots.add(point);
    }
    const boundaries = [...knots].sort((a,b) => a-b);
    let area = 0, moment = 0;
    for (let i = 1; i < boundaries.length; i++) {
      const left = boundaries[i-1], width = boundaries[i]-left;
      // Interior samples identify the line even when a shoulder has a step at a boundary.
      const lines = curves.map(({points,activation}) => {
        const first = Math.min(activation,membership(left+width/3,points));
        const second = Math.min(activation,membership(left+width*2/3,points));
        return {start:2*first-second,slope:3*(second-first)};
      });
      const splits = [0,1];
      for (const [index,line] of lines.entries()) {
        for (const other of lines.slice(index+1)) {
          if (line.slope === other.slope) continue;
          const cross = (other.start-line.start)/(line.slope-other.slope);
          if (cross > 0 && cross < 1) splits.push(cross);
        }
      }
      splits.sort((a,b) => a-b);
      const height = t => lines.reduce((top,line) => Math.max(top,line.start+t*line.slope),0);
      for (let j = 1; j < splits.length; j++) {
        const [a,b] = [splits[j-1],splits[j]];
        const [x,y] = [left+width*a,left+width*b];
        const [start,end] = [height(a),height(b)];
        area += (y-x)*(start+end)/2;
        moment += (y-x)*((2*x+y)*start+(x+2*y)*end)/6;
      }
    }
    return area > 0 ? moment/area : null;
  }

  function infer(node, variables) {
    const terms = new Map(node.terms.map(term => [term.id, term]));
    const rules = node.rules.map((rule, index) => {
      const strengths = Object.entries(rule.when).map(([id, term]) => variables[id].degrees[term] ?? 0);
      const activation = rule.op === "or" ? Math.max(...strengths) : Math.min(...strengths);
      return { index: index + 1, ...rule, activation };
    }).filter(rule => rule.activation > 0);
    if (!rules.length) return { value: null, rules };

    const [min,max] = node.range;
    const strengths = new Map();
    for (const rule of rules) strengths.set(rule.then,Math.max(strengths.get(rule.then) || 0,rule.activation));
    const curves = [...strengths].map(([id,activation]) => ({
      activation, points:terms.get(id).points.map(point => (point-min)/(max-min))
    }));
    const center = centroid(curves);
    return {value:center === null ? null : min+(max-min)*clamp(center,0,1),rules};
  }

  return { clamp, degrees, classify, infer, membership };
})();
