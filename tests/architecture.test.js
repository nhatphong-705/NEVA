const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const root = require("../server/paths");

test("runtime modules resolve locally and respect layer boundaries", () => {
  const graph = new Map();
  const allowed = {
    src: ["src", "shared"],
    server: ["server", "shared"],
    shared: ["shared"],
  };
  for (const [layer, targets] of Object.entries(allowed)) {
    const dir = path.join(root, layer);
    for (const name of fs.readdirSync(dir, { recursive: true })) {
      if (!name.endsWith(".js") || name.endsWith("chart-runtime.js")) continue;
      const file = path.join(dir, name);
      const dependencies = [];
      graph.set(file, dependencies);
      const source = fs.readFileSync(file, "utf8");
      const imports =
        /(?:\bfrom\s*|\brequire\(\s*|\bimport\s*\(?\s*)["'](\.[^"']+)["']/g;
      for (const [, specifier] of source.matchAll(imports)) {
        const resolved = require.resolve(
          path.resolve(path.dirname(file), specifier),
        );
        dependencies.push(resolved);
        const [target, area, feature] = path
          .relative(root, resolved)
          .split(path.sep);
        if (layer === "src" && target === "src") {
          const [owner, moduleName] = name.split(path.sep);
          if (owner !== "app") assert.notEqual(area, "app", file);
          if (area === "features" && owner !== "app") {
            assert.equal(owner, "features", file);
            assert.equal(feature, moduleName, file);
          }
          if (owner === "api") assert.equal(area, "api", file);
        }
        assert.ok(targets.includes(target), `${file} imports ${specifier}`);
      }
    }
  }
  const visited = new Set();
  const active = new Set();
  function visit(file) {
    if (visited.has(file)) return;
    assert.ok(
      !active.has(file),
      "Circular dependency: " + [...active, file].join(" -> "),
    );
    active.add(file);
    for (const dependency of graph.get(file) || []) visit(dependency);
    active.delete(file);
    visited.add(file);
  }
  for (const file of graph.keys()) visit(file);
});

test("the server resolves Python entry points from the project root", () => {
  assert.equal(root, path.resolve(__dirname, ".."));
  for (const file of ["eod.py", "infer.py", "report_mail.py"]) {
    assert.ok(fs.statSync(path.join(root, "AI_MODEL", file)).isFile());
  }
});
