import {
  Calculator,
  ChartColumn,
  ClipboardList,
  Cpu,
  Factory,
  LayoutDashboard,
  Palette,
  ReceiptText,
  Settings,
  Shirt,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type Role = "OWNER" | "ADMIN" | "MANAGER" | "EMPLOYEE";

export interface NavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
  roles?: Role[];
}

export interface NavigationSection {
  title?: string;
  items: NavigationItem[];
}

const MANAGEMENT: Role[] = ["OWNER", "ADMIN", "MANAGER"];

export const navigation: NavigationSection[] = [
  {
    items: [
      { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, roles: MANAGEMENT },
    ],
  },
  {
    title: "Operación",
    items: [
      { label: "Pedidos", path: "/orders", icon: ClipboardList },
      { label: "Cotizador", path: "/quote", icon: Calculator, roles: MANAGEMENT },
      { label: "Clientes", path: "/customers", icon: Users },
      { label: "Producción", path: "/production", icon: Factory },
    ],
  },
  {
    title: "Catálogo",
    items: [
      { label: "Logos", path: "/logos", icon: Palette },
      { label: "Prendas", path: "/garments", icon: Shirt },
    ],
  },
  {
    title: "Recursos",
    items: [
      { label: "Empleados", path: "/employees", icon: UserCog, roles: MANAGEMENT },
      { label: "Máquinas", path: "/machines", icon: Cpu, roles: MANAGEMENT },
    ],
  },
  {
    title: "Administración",
    items: [
      { label: "Facturación", path: "/billing", icon: ReceiptText, roles: MANAGEMENT },
      { label: "Pagos", path: "/payments", icon: Wallet, roles: MANAGEMENT },
      { label: "Reportes", path: "/reports", icon: ChartColumn, roles: MANAGEMENT },
      { label: "Configuración", path: "/settings", icon: Settings, roles: ["OWNER", "ADMIN"] },
    ],
  },
];

export function canSee(item: { roles?: Role[] }, role?: string) {
  return !item.roles || (role ? item.roles.includes(role as Role) : false);
}

export function visibleNavigation(role?: string) {
  return navigation
    .map((section) => ({ ...section, items: section.items.filter((item) => canSee(item, role)) }))
    .filter((section) => section.items.length > 0);
}
