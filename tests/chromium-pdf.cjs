const {inflateSync} = require("node:zlib");

function glyphs(cmap) {
  const unicode = hex => Buffer.from(hex,"hex").swap16().toString("utf16le");
  const result = new Map();
  for (const [,kind,body] of cmap.matchAll(/begin(bfchar|bfrange)\b([^]*?)end\1/g)) {
    for (const line of body.split("\n").filter(line => line.includes("<"))) {
      const values = [...line.matchAll(/<([0-9a-f]+)>/gi)].map(match => match[1]);
      const start = parseInt(values[0],16);
      if (kind === "bfchar") result.set(start,unicode(values[1]));
      else {
        const end = parseInt(values[1],16);
        for (let i = start; i <= end; i++) {
          const hex = line.includes("[") ? values[2+i-start] :
            (parseInt(values[2],16)+i-start).toString(16).padStart(values[2].length,"0");
          result.set(i,unicode(hex));
        }
      }
    }
  }
  return result;
}

// Chromium emits the page streams and font maps as ordinary, unencrypted PDF objects.
function inspect(pdf) {
  const source = pdf.toString("latin1");
  const definitions = new Map();
  for (const match of source.matchAll(/^(\d+) 0 obj\r?\n/gm)) {
    const offset = match.index + match[0].length;
    const head = source.slice(offset,source.indexOf("\nendobj",offset));
    const stream = /\bstream\r?\n/.exec(head);
    const dictionary = stream ? head.slice(0,stream.index) : head;
    definitions.set(Number(match[1]),{dictionary,offset:stream ? offset+stream.index+stream[0].length : null});
  }
  const read = id => {
    const {dictionary,offset} = definitions.get(id);
    const length = Number(dictionary.match(/\/Length\s+(\d+)/)?.[1]);
    const data = pdf.subarray(offset,offset+length);
    return (dictionary.includes("/FlateDecode") ? inflateSync(data) : data).toString("latin1");
  };
  return [...definitions.values()].filter(({dictionary}) => /\/Type\s*\/Page\b/.test(dictionary)).map(({dictionary}) => {
    const fonts = new Map();
    const resources = dictionary.match(/\/Font\s*<<([^]*?)>>/)?.[1] ?? "";
    for (const [,key,id] of resources.matchAll(/\/(F\d+)\s+(\d+) 0 R/g)) {
      const font = definitions.get(Number(id)).dictionary;
      const mapping = Number(font.match(/\/ToUnicode\s+(\d+) 0 R/)?.[1]);
      if (mapping) fonts.set(key,glyphs(read(mapping)));
    }
    const content = read(Number(dictionary.match(/\/Contents\s+(\d+) 0 R/)[1]));
    let active, text = "";
    for (const match of content.matchAll(/\/(F\d+)\s+[\d.]+\s+Tf|(<[0-9a-f]+>|\[[^\]\r\n]*\])\s*T[Jj]|\bET\b/gi)) {
      if (match[1]) active = fonts.get(match[1]);
      else if (match[2]) {
        for (const [,hex] of match[2].matchAll(/<([0-9a-f]+)>/gi)) {
          for (const code of hex.match(/.{1,4}/g)) text += active?.get(parseInt(code,16)) ?? "";
        }
      } else text += "\n";
    }
    const size = dictionary.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+)\s+([\d.]+)\s*\]/)?.slice(1).map(Number);
    return {text,size};
  });
}

module.exports = {inspect};
