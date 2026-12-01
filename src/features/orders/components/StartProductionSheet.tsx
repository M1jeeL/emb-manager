import { useState } from "react";
import { Cpu, UserRound } from "lucide-react";

import type { ProductionOption, useProductionDefaults } from "../../../hooks/useProductionDefaults";

interface StartProductionSheetProps {
  orderNumber: number;
  units: number;
  loading?: boolean;
  defaults: ReturnType<typeof useProductionDefaults>;
  onClose: () => void;
  onStart: (assignment: { machineId?: string; employeeId?: string }) => void;
}

/** Hoja rápida para empezar a bordar: máquina y bordador preseleccionados. */
export function StartProductionSheet({ orderNumber, units, loading = false, defaults, onClose, onStart }: StartProductionSheetProps) {
  const [machineId, setMachineId] = useState(defaults.machineId);
  const [employeeId, setEmployeeId] = useState(defaults.employeeId);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="start-production-title">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl">
        <h2 id="start-production-title" className="text-lg font-bold text-slate-950">
          Empezar pedido #{orderNumber}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {units} {units === 1 ? "prenda" : "prendas"} quedan en máquina. Al marcar el pedido como listo se cierran los trabajos.
        </p>

        <ChoiceGroup
          title="Máquina"
          icon={<Cpu size={16} aria-hidden="true" />}
          options={defaults.machines}
          value={machineId}
          onChange={setMachineId}
          empty="No hay máquinas activas: se iniciará sin máquina."
        />
        <ChoiceGroup
          title="Bordador"
          icon={<UserRound size={16} aria-hidden="true" />}
          options={defaults.employees}
          value={employeeId}
          onChange={setEmployeeId}
          empty="No hay bordadores activos: se iniciará sin asignar."
        />

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:py-2.5"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={() => onStart({ machineId, employeeId })}
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-5 py-3 text-base font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 sm:py-2.5 sm:text-sm"
          >
            {loading ? "Iniciando…" : "Empezar ahora"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ChoiceGroup({
  title,
  icon,
  options,
  value,
  onChange,
  empty,
}: {
  title: string;
  icon: React.ReactNode;
  options: ProductionOption[];
  value?: string;
  onChange: (id: string) => void;
  empty: string;
}) {
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
        {icon}
        {title}
      </legend>
      {options.length === 0 ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{empty}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => {
            const selected = option.id === value;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(option.id)}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                  selected
                    ? "border-indigo-500 bg-indigo-50 font-semibold text-indigo-800 ring-1 ring-indigo-500"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {option.label}
                {option.hint && <span className="ml-1.5 text-xs font-normal text-slate-500">{option.hint}</span>}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
