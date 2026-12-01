import { useMemo } from "react";

import { useAuth } from "../auth/AuthContext";
import { useEmployees } from "./useEmployees";
import { useMachines } from "./useMachines";

const LAST_KEY = "emb-manager:last-production-assignment";

interface LastAssignment {
  machineId?: string;
  employeeId?: string;
}

function readLast(): LastAssignment {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}") as LastAssignment;
  } catch {
    return {};
  }
}

export function rememberAssignment(value: LastAssignment) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(value));
  } catch {
    // Sin almacenamiento: solo se pierde la preferencia.
  }
}

export interface ProductionOption {
  id: string;
  label: string;
  hint?: string;
}

/**
 * Opciones de máquina y bordador con la elección por defecto:
 * la última usada, el bordador vinculado al usuario o la única disponible.
 */
export function useProductionDefaults() {
  const { user } = useAuth();
  const machinesQuery = useMachines({ page: 1, limit: 100, status: "ACTIVE" });
  const employeesQuery = useEmployees({ page: 1, limit: 100, status: "ACTIVE" });

  return useMemo(() => {
    const machines: ProductionOption[] = (machinesQuery.data?.data ?? []).map((machine) => ({
      id: machine.id,
      label: machine.name,
      hint: machine.headCount ? `${machine.headCount} cabezales` : undefined,
    }));
    const employees: ProductionOption[] = (employeesQuery.data?.data ?? []).map((employee) => ({
      id: employee.id,
      label: `${employee.firstName} ${employee.lastName}`.trim(),
      hint: employee.userId && employee.userId === user?.id ? "Tú" : employee.position ?? undefined,
    }));

    const last = readLast();
    const ownEmployee = (employeesQuery.data?.data ?? []).find((employee) => employee.userId === user?.id);

    const machineId =
      machines.find((machine) => machine.id === last.machineId)?.id ?? machines[0]?.id;
    const employeeId =
      employees.find((employee) => employee.id === last.employeeId)?.id ??
      ownEmployee?.id ??
      employees[0]?.id;

    return {
      machines,
      employees,
      machineId,
      employeeId,
      loading: machinesQuery.isLoading || employeesQuery.isLoading,
      /** Con una sola opción en cada lista no hace falta preguntar. */
      needsChoice: machines.length > 1 || employees.length > 1,
    };
  }, [machinesQuery.data, machinesQuery.isLoading, employeesQuery.data, employeesQuery.isLoading, user?.id]);
}

