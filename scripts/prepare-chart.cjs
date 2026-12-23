// A local, version-locked copy for the native WebView and the browser iframe.
const fs = require("node:fs");
const library = fs.readFileSync(
  "node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.js",
  "utf8",
);
const license = fs.readFileSync(
  "node_modules/lightweight-charts/LICENSE",
  "utf8",
);
fs.writeFileSync(
  "src/charts/chart-runtime.js",
  "/*" + license + "*/\nmodule.exports=" + JSON.stringify(library) + ";\n",
);
