import { NavLink, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Ellipsis,
  Factory,
  Palette,
  Plus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "../../auth/AuthContext";

interface MobileNavProps {
  onMoreClick?: () => void;
}

interface Tab {
  label: string;
  path: string;
  icon: LucideIcon;
}

function TabLink({ tab }: { tab: Tab }) {
  const Icon = tab.icon;

  return (
    <NavLink
      to={tab.path}
      className={({ isActive }) =>
        [
          "flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
          isActive ? "text-indigo-600" : "text-slate-500",
        ].join(" ")
      }
    >
      <Icon size={20} aria-hidden="true" />
      <span>{tab.label}</span>
    </NavLink>
  );
}

/**
 * Barra inferior para celular y tablet. Muestra las secciones de uso diario
 * y, para quienes gestionan pedidos, un botón central para crear uno nuevo.
 */
export function MobileNav({ onMoreClick }: MobileNavProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canManage = user?.role === "OWNER" || user?.role === "ADMIN" || user?.role === "MANAGER";

  const left: Tab[] = canManage
    ? [
        { label: "Pedidos", path: "/orders", icon: ClipboardList },
        { label: "Clientes", path: "/customers", icon: Users },
      ]
    : [
        { label: "Producción", path: "/production", icon: Factory },
        { label: "Pedidos", path: "/orders", icon: ClipboardList },
      ];

  const right: Tab[] = canManage
    ? [{ label: "Producción", path: "/production", icon: Factory }]
    : [
        { label: "Logos", path: "/logos", icon: Palette },
      ];

  return (
    <nav
      aria-label="Navegación rápida"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {left.map((tab) => (
          <TabLink key={tab.path} tab={tab} />
        ))}

        {canManage ? (
          <button
            type="button"
            onClick={() => navigate("/orders/new")}
            aria-label="Nuevo pedido"
            className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-indigo-700"
          >
            <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg ring-4 ring-white">
              <Plus size={24} aria-hidden="true" />
            </span>
            <span>Nuevo</span>
          </button>
        ) : (
          <TabLink tab={{ label: "Clientes", path: "/customers", icon: Users }} />
        )}

        {right.map((tab) => (
          <TabLink key={tab.path} tab={tab} />
        ))}

        <button
          type="button"
          onClick={onMoreClick}
          className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500"
        >
          <Ellipsis size={20} aria-hidden="true" />
          <span>Más</span>
        </button>
      </div>
    </nav>
  );
}
