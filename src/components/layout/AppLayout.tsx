import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { Header } from "./Header";
import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";

const COLLAPSE_KEY = "emb-manager:sidebar-collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const [lastPath, setLastPath] = useState(location.pathname);

  // Al cambiar de página se cierra el menú móvil (incluye atrás/adelante).
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    if (mobileMenuOpen) setMobileMenuOpen(false);
  }

  // Cada pantalla nueva empieza arriba (el desplazamiento vive en <main>).
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, sidebarCollapsed ? "1" : "0");
    } catch {
      // Almacenamiento no disponible: se mantiene solo en memoria.
    }
  }, [sidebarCollapsed]);

  // Menú móvil: Esc para cerrar y sin desplazamiento del fondo.
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    const previousOverflow = document.body.style.overflow;

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex h-dvh overflow-hidden">
        <div className="hidden lg:flex">
          <Sidebar collapsed={sidebarCollapsed} />
        </div>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
            <button
              type="button"
              aria-label="Cerrar menú"
              className="absolute inset-0 bg-slate-950/40"
              onClick={() => setMobileMenuOpen(false)}
            />

            <div className="relative h-full w-72 max-w-[85vw] shadow-xl">
              <Sidebar
                onNavigate={() => setMobileMenuOpen(false)}
                onClose={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            onMenuClick={() => setMobileMenuOpen(true)}
            onSidebarToggle={() => setSidebarCollapsed((current) => !current)}
            sidebarCollapsed={sidebarCollapsed}
          />

          <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto">
            <div className="mx-0 w-full max-w-[1600px] px-3 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      <MobileNav onMoreClick={() => setMobileMenuOpen(true)} />
    </div>
  );
}
