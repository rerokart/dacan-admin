// `node --import ./scripts/test/register.mjs --test ...`: installs alias-hooks.mjs.
import { registerHooks } from "node:module";
import { load, resolve } from "./alias-hooks.mjs";

registerHooks({ resolve, load });
