import type { ReactNode } from "react";
import NavLinks from "./NavLinks";

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <p className="brand-kicker">Visual Analytics</p>
          <h1>CausalYogya</h1>
          <p>Customer satisfaction explorer for Yogyakarta food &amp; beverage reviews.</p>
        </div>
        <NavLinks />
        <div className="sidebar-footer">
          Tugas Besar<br />
          Visual Analytics for Causal Modeling Analysis
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="topbar-title">Yogyakarta F&amp;B Causality Explorer</div>
          <div className="dataset-badge">13,489 raw reviews</div>
        </header>
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
