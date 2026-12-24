import HardwareSpecs from "../../spec-fields/HardwareSpecs";
import SpecsEditor from "../fields/SpecsEditor";
import type { TabProps } from "./types";

export default function SpecsTab({
  form,
  set,
  errors,
  optionFields,
  savedSpecKeys,
}: TabProps & { optionFields?: Set<string>; savedSpecKeys?: readonly string[] }) {
  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-1 text-base font-semibold text-gray-800 dark:text-white/90">Hardware specifications</h3>
        <p className="mb-4 text-sm text-gray-500">
          Pick from the lists or type a number and choose its unit. Empty fields are not shown in the app.
        </p>
        <HardwareSpecs
          hardware={form.hardware}
          onChange={(hardware) => set("hardware", hardware)}
          errors={errors}
          optionFields={optionFields}
          savedKeys={savedSpecKeys}
        />
      </div>
      <div>
        <h3 className="mb-1 text-base font-semibold text-gray-800 dark:text-white/90">Other specifications</h3>
        <SpecsEditor rows={form.specifications} errors={errors} onChange={(rows) => set("specifications", rows)} />
      </div>
    </div>
  );
}
