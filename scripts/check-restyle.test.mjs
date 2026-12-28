import test from "node:test";
import assert from "node:assert/strict";
import { compare, isProtected } from "./check-restyle.mjs";

const same = (a, b) => compare("x.tsx", a, b).diff === null;
const tokens = (a, b) => compare("x.tsx", a, b).tokens;
const c = (body) => `export default function C({ on, s, save }) { return (${body}); }`;

test("class-only edits pass", () => {
  assert.ok(same(c('<div className="p-4 text-gray-500">Hi</div>'), c('<div className="p-3  text-gray-600">Hi</div>')));
  assert.ok(same(c("<td>Hi</td>"), c('<td className="px-2">Hi</td>')));
  assert.ok(same(c('<div className={on ? "bg-red-500" : "bg-gray-100"}>Hi</div>'), c('<div className={on ? "bg-red-50" : ""}>Hi</div>')));
  assert.ok(same(c("<div className={`h-9 ${on ? 'w-4' : ''}`}>Hi</div>"), c("<div className={`h-8 px-1 ${on ? 'w-5' : ''}`}>Hi</div>")));
  assert.ok(same('const box = "rounded-lg border p-4"; export const B = box;', 'const box = "rounded-xl p-4"; export const B = box;'));
  assert.ok(same(c('<div className="p-4">\n  Hi\n</div>'), c('<div className="p-4">Hi</div>')));
});

test("feature edits fail", () => {
  assert.ok(!same(c("<button>Save changes</button>"), c("<button>Save</button>")), "label");
  assert.ok(!same(c("<button onClick={save}>S</button>"), c("<button onClick={on}>S</button>")), "handler");
  assert.ok(!same(c('<input placeholder="search by name" />'), c('<input placeholder="search by phone" />')), "attribute");
  assert.ok(!same('const msg = "sale saved";', 'const msg = "sale failed";'), "message constant");
  assert.ok(!same(c('<div className={s === "active" ? "a-1" : "b-1"}>x</div>'), c('<div className={s === "done" ? "a-1" : "b-1"}>x</div>')), "comparison inside className");
  assert.ok(!same(c('<div className={on ? "a-1" : "b-1"}>x</div>'), c('<div className={!on ? "a-1" : "b-1"}>x</div>')), "condition inside className");
  assert.ok(!same(c('<div style={{ height: on ? 40 : 0 }}>x</div>'), c('<div style={{ height: 40 }}>x</div>')), "style value");
  assert.ok(!same(c("<div><b>x</b></div>"), c("<div><i>x</i></div>")), "element");
  assert.ok(!same(c('<div>{on && <b className="p-1">x</b>}</div>'), c('<div><b className="p-1">x</b></div>')), "permission condition");
});

test("locked and visibility classes are reported", () => {
  assert.deepEqual(tokens(c('<div className="modal p-4" />'), c('<div className="dialog p-4" />')), { added: [], removed: ["modal"] });
  assert.deepEqual(tokens(c('<div className="p-4" />'), c('<div className="p-4 hidden md:block" />')), { added: ["hidden", "md:block"], removed: [] });
  assert.deepEqual(tokens(c('<div className="truncate z-10" />'), c('<div className="truncate z-10 p-2" />')), { added: [], removed: [] });
});

test("protected paths", () => {
  for (const f of ["src/services/a.ts", "src/hooks/a.ts", "src/utils/a.ts", "src/context/a.tsx", "src/providers/a.tsx", "package.json", "src/components/x/a.test.ts", "src/components/pos/print/BillView80.tsx", "src/components/products/labels/LabelView.tsx"]) assert.ok(isProtected(f), f);
  assert.ok(!isProtected("src/components/ui/button/Button.tsx"));
});
