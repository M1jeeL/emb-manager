import { NavLink } from "react-router-dom";
import { X } from "lucide-react";

import { useAuth } from "../../auth/AuthContext";
import { visibleNavigation } from "./navigation";

interface SidebarProps {
  collapsed?: boolean;
  onNavigate?: () => void;
  /** Muestra el botón de cerrar (menú móvil). */
  onClose?: () => void;
}

export function Sidebar({ collapsed = false, onNavigate, onClose }: SidebarProps) {
  const { user } = useAuth();
  const sections = visibleNavigation(user?.role);

  return (
    <aside
      className={[
        "flex h-full flex-col border-r border-slate-200 bg-white",
        "transition-all duration-200",
        collapsed ? "w-20" : "w-72 lg:w-64",
      ].join(" ")}
    >
      {/* Logo */}
      <div
        className={[
          "flex h-16 shrink-0 items-center border-b border-slate-200",
          collapsed ? "justify-center px-2" : "justify-between px-5",
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            B
          </div>

          {!collapsed && (
            <div>
              <p className="text-sm font-bold text-slate-900">Bordados</p>
              <p className="text-xs text-slate-500">Gestión</p>
            </div>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navegación principal">
        {sections.map((section, sectionIndex) => (
          <div key={section.title ?? `section-${sectionIndex}`} className={sectionIndex > 0 ? "mt-6" : ""}>
            {!collapsed && section.title && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {section.title}
              </p>
            )}

            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      [
                        "group flex items-center rounded-lg text-sm font-medium transition-colors",
                        collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-3 lg:py-2.5",
                        isActive
                          ? "bg-indigo-50 text-indigo-700"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                      ].join(" ")
                    }
                  >
                    <Icon size={18} className="shrink-0" aria-hidden="true" />
                    {!collapsed && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-200 p-3">
        {!collapsed ? (
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-xs font-medium text-slate-700">Sistema de gestión</p>
            <p className="mt-0.5 text-xs text-slate-400">v1.0.0</p>
          </div>
        ) : (
          <div className="flex justify-center text-xs text-slate-400">v1</div>
        )}
      </div>
    </aside>
  );
}
