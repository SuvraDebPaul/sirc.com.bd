// tests/stubs/icons.cjs
// Icons need a browser version of React. In the tests an icon is just its name.

module.exports = new Proxy(
  { __esModule: true },
  { get: (known, name) => known[name] ?? { icon: String(name) } },
);
