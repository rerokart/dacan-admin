// `node --import ./scripts/test/register.mjs --test ...`: installs alias-hooks.mjs.
import { register } from "node:module";

register("./alias-hooks.mjs", import.meta.url);
