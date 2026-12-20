// Real React state and handlers, with native bridges replaced by local fixtures.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  Module = require("node:module");
global.React = require("react");
global.IS_REACT_ACT_ENVIRONMENT = true;
const { act, create } = require("react-test-renderer"),
  { seed } = require("../src/db/seed"),
  { money, today } = require("../src/engine/core");
const state = {
  l: seed(),
  fmt: money,
  commit: async (l) => {
    state.l = l;
  },
};
const history = [],
  alerts = [];
let lastCode,
  stored,
  index = 0;
const mods = {
  "react-native": {
    View: "View",
    Text: "Text",
    Alert: { alert: (...v) => alerts.push(v) },
    ToastAndroid: { show() {} },
    TextInput: "Field",
    ScrollView: "Scroll",
    Pressable: "Press",
    TouchableOpacity: "Press",
    Modal: "Modal",
    KeyboardAvoidingView: "Keyboard",
    ActivityIndicator: "Busy",
    StyleSheet: { create: (v) => v },
    Animated: {
      Image: "Image",
      Value: class {},
      loop: () => ({ start() {}, stop() {} }),
      timing() {},
      sequence() {},
    },
  },
  "react-native-safe-area-context": { SafeAreaView: "SafeArea" },
  "@expo/vector-icons": { Feather: "Feather" },
  "react-native-svg": {
    __esModule: true,
    default: "Svg",
    Line: "Line",
    Polyline: "Polyline",
    Circle: "Circle",
  },
  "expo-router": {
    useRouter: () => ({
      push: (p) => history.push(p),
      back: () => history.pop(),
    }),
  },
  "expo-crypto": { randomUUID: () => String(++index) },
  "expo-clipboard": {
    setStringAsync: async (s) => {
      lastCode = s;
    },
  },
  state: { useBook: () => state, confirm: (a, b, fn) => fn() },
  reminders: {
    schedule: async () => "Scheduled",
    clear: async () => {},
    recheck: async (d) => history.push(d),
  },
  capture: {
    listen: async () => "Spent 180 on chai",
    scan: async (source) => {
      history.push(source);
      return [];
    },
  },
  sync: {
    backup: async (l) => {
      stored = l;
      return { code: "a".repeat(64), message: "Saved" };
    },
    restore: async () => stored,
    purge: async () => {},
  },
};
const load = Module._load;
Module._load = function (id, ...rest) {
  if (id.endsWith(".png")) return 1;
  const key =
    id.match(/\/(?:db|services)\/(state|capture|sync|reminders)$/)?.[1] ?? id;
  return Object.hasOwn(mods, key) ? mods[key] : load.call(this, id, ...rest);
};
let app;
async function render(name) {
  const Page = require("../app/(tabs)/" + name + ".tsx").default;
  await act(async () => {
    app?.unmount();
    app = create(React.createElement(Page));
  });
}
function press(label) {
  return app.root
    .findAllByType("Press")
    .find((x) => x.props.accessibilityLabel === label);
}
async function click(label) {
  const b = press(label);
  assert.ok(b, label);
  assert.ok(!b.props.disabled, label + " is disabled");
  await act(async () => {
    await b.props.onPress();
  });
}
async function fill(label, v) {
  const f = app.root
    .findAllByType("Field")
    .find((x) => x.props.accessibilityLabel === label);
  assert.ok(f, label);
  await act(async () => f.props.onChangeText(v));
}
const visible = () => JSON.stringify(app.toJSON());
test("Home shortcuts, manual save and navigation", async () => {
  await render("index");
  await click("Add");
  assert.ok(press("Save entry").props.disabled);
  await fill("Amount in INR", "125");
  await fill("Merchant or source", "Corner shop");
  await click("Save entry");
  assert.equal(state.l.entries.at(-1).amount, 12500);
  await click("Scan");
  await click("Choose image");
  assert.equal(history.at(-1), "Image");
  await click("Close");
  await click("Speak");
  await click("Start recording");
  await click("Review note");
  assert.match(visible(), /chai/);
  await click("Close");
  await click("Can I afford it?");
  assert.equal(history.at(-1), "/simulate");
});
test("Review statement rows, omit duplicate and clear filters", async () => {
  await render("ledger");
  await click("Import statement");
  await fill(
    "Or paste statement rows",
    Array(2)
      .fill(today() + " Stationery 35.00 DR")
      .join("\n"),
  );
  assert.match(visible(), /Stationery/);
  await click("Review pasted rows");
  assert.match(visible(), /Duplicate/);
  await click("Import 1 of 2");
  assert.equal(
    state.l.entries.filter((e) => e.merchant === "Stationery").length,
    1,
  );
  await fill("Find a payment", "nonexistent");
  assert.match(visible(), /No matching/);
  await click("Clear search and filters");
  assert.match(visible(), /StreamBox/);
});
test("30 and 60 days, delay, repair, reserve and reset", async () => {
  state.l = seed();
  await render("simulate");
  assert.match(visible(), /1,400/);
  await click("60 days");
  await click("Salary arrives 7 days late");
  assert.match(visible(), /19 days/);
  await click("₹2,000 repair on day 2");
  assert.match(visible(), /3,400/);
  await fill("Keep in reserve", "500");
  assert.match(visible(), /3,900/);
  await click("Reset");
  assert.match(visible(), /1,400/);
});
test("Draft cancellation, copy and close", async () => {
  await render("leaks");
  await click("Draft cancellation");
  await click("Copy draft");
  assert.match(lastCode, /StreamBox/);
  await click("Close");
  assert.ok(!press("Copy draft"));
});
test("Coach questions, cap changes and goal changes", async () => {
  await render("copilot");
  await click("My balance");
  assert.match(visible(), /21,100/);
  await click("Why?");
  await click("Budgets");
  await fill("New Dining cap · 0 removes it", "4000");
  await click("Save budget");
  assert.equal(state.l.caps.Dining, 400000);
  await click("Goal");
  await fill("Goal name", "Travel");
  await click("Save goal");
  assert.equal(state.l.goal.name, "Travel");
});
test("Create backup, copy and restore using device bridge", async () => {
  await render("index");
  await click("Settings and privacy");
  await click("Create backup");
  await click("Copy code");
  assert.equal(lastCode, "a".repeat(64));
  await click("Restore with code");
  assert.equal(stored, state.l);
});
