import {
  CapabilitiesGrid,
  ClosingFooter,
  FaqSection,
  HeroCollage,
  MetricsStatementSection,
  SiteNav,
  WorkflowAppFrame,
} from "@/components/LandingSections";
import { KitRuntime } from "@/components/KitRuntime";
import { WorkspaceAccess } from "@/components/WorkspaceAccess";

export default function Home() {
  return (
    <>
      <KitRuntime />
      <SiteNav />
      <main tabIndex={-1}>
        <HeroCollage />
        <MetricsStatementSection />
        <WorkflowAppFrame />
        <CapabilitiesGrid />
        <section
          id="workspace"
          className="section section--workspace"
          data-screen="free"
          tabIndex={-1}
          aria-labelledby="workspace-section-title"
        >
          <div className="wrap workspace-shell">
            <div className="section-head workspace-intro">
              <h2 id="workspace-section-title">Check your EB-1A evidence</h2>
              <p className="workspace-intro__lead">
                Paste an achievement to compare it with the 10 EB-1A criteria. No sign-in needed to start.
              </p>
            </div>
            <WorkspaceAccess />
          </div>
        </section>
        <FaqSection />
      </main>
      <ClosingFooter />
    </>
  );
}
