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
              <p className="t-label muted">Live workspace</p>
              <h2 id="workspace-section-title">Interactive EB-1A evidence workspace</h2>
              <p className="workspace-intro__lead">
                Sign in with your workspace code to log achievement entries,
                review suggested EB-1A criteria, and attach local file metadata.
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
