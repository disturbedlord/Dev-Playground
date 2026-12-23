/**
 * @file ConfigForm.tsx
 * @description Renders a form of typed inputs from a component's `configSchema`
 * so users can tweak parameters (like RPS, latency, or worker count) without
 * editing JavaScript directly.
 */

import type { ParamDef } from "../Types/design";

type ConfigFormProps = {
  schema: ParamDef[];
  values: Record<string, number | string | boolean>;
  disabled: boolean;
  onChange: (nextValues: Record<string, number | string | boolean>) => void;
};

/**
 * Schema-driven parameter editor rendered inside the Inspector's Config tab.
 */
export function ConfigForm({
  schema,
  values,
  disabled,
  onChange,
}: ConfigFormProps) {
  if (schema.length === 0) {
    return (
      <div className="p-4 text-xs text-slate-500">
        This component has no configurable parameters. Switch to the{" "}
        <span className="font-semibold text-slate-700">Code</span> tab to edit
        its script directly.
      </div>
    );
  }

  const updateField = (key: string, value: number | string | boolean) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <div className="p-4 flex flex-col gap-4 overflow-y-auto">
      {schema.map((param) => {
        const currentVal = values[param.key] ?? param.default;

        return (
          <div key={param.key} className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-700">
              {param.label}
              <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-400">
                config.{param.key}
              </span>
            </label>

            {param.type === "boolean" ? (
              <input
                type="checkbox"
                disabled={disabled}
                checked={Boolean(currentVal)}
                onChange={(e) => updateField(param.key, e.target.checked)}
                className="w-4 h-4 accent-blue-600 cursor-pointer disabled:cursor-not-allowed"
              />
            ) : param.type === "number" ? (
              <input
                type="number"
                disabled={disabled}
                value={Number(currentVal)}
                step="any"
                onChange={(e) => {
                  const parsed = parseFloat(e.target.value);
                  updateField(param.key, Number.isNaN(parsed) ? 0 : parsed);
                }}
                className="border border-slate-300 rounded px-2.5 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
              />
            ) : (
              <input
                type="text"
                disabled={disabled}
                value={String(currentVal)}
                onChange={(e) => updateField(param.key, e.target.value)}
                className="border border-slate-300 rounded px-2.5 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
              />
            )}

            {param.help && (
              <p className="text-[11px] text-slate-500">{param.help}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
