import { PaperDossierStage } from "./PaperDossierStage";
import Link from "next/link";

export function SiteNav() {
  return (
    <header className="nav">
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <div className="wrap nav__bar">
        <a className="nav__logo" href="#top">
          Evidence Mapper
        </a>
        <div className="nav__links" id="nav-links">
          <div className="nav__item">
            <a className="nav__link" href="#workflow">
              Workflow
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#capabilities">
              Criteria
            </a>
          </div>
          <div className="nav__item">
            <Link className="nav__link" href="/dashboard">My dashboard</Link>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#faq">
              FAQ
            </a>
          </div>
        </div>
        <div className="nav__actions">
          <a className="btn btn--primary" href="#workspace">
            Start check
          </a>
        </div>
        <button
          className="nav__toggle"
          type="button"
          aria-label="Menu"
          aria-expanded="false"
          aria-controls="nav-links"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path
              d="M4 7h16M4 12h16M4 17h16"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}

export function HeroCollage() {
  return (
    <section
      id="top"
      className="section section--hero hero hero--collage bg-halo"
      data-enter=""
      aria-labelledby="workspace-title"
    >
      <div className="wrap grid hero-collage-grid">
        <div className="hero-text span-5">
          <p className="t-label hero__kicker">
            USCIS EB-1A · 10 criteria
          </p>
          <h1 id="workspace-title">EB-1A evidence workspace for petitioners</h1>
          <p className="lead hero__lead">
            Compare achievements with 10 EB-1A criteria and track proof
            records for review. Not legal advice; expert review required.
          </p>
          <div className="hero__actions mt-[2px] flex flex-wrap gap-2 sm:mt-[var(--s-1)] sm:gap-[var(--s-3)]">
            <a className="btn btn--primary" href="#workspace">
              Start check
            </a>
            <a className="btn btn--secondary" href="#workflow">
              See criteria
            </a>
          </div>
          <p className="hero__proof m-0 font-[family-name:var(--font-mono)] text-[11.5px] leading-[1.45] text-[var(--muted)] sm:text-[13px]">
            Screen sensitive details in your browser before sharing.
          </p>
        </div>

        <div className="hero__art">
          <div
            className="hero__studio panel"
            data-fx="fluted-glass"
            data-fx-params='{"ribWidth":32,"distortion":0.3,"highlight":0.1,"shadow":0.1,"blur":0.26,"speed":0.02,"calm":0.55,"calmX":0.5,"calmY":0.5}'
          >
            <PaperDossierStage />
          </div>
        </div>
      </div>
    </section>
  );
}

export function MetricsStatementSection() {
  const stats = [
    {
      figure: "10",
      label: "USCIS EB-1A regulatory criteria checked per achievement",
    },
    {
      figure: "2,000",
      label: "Character budget for detailed achievement context",
    },
    {
      figure: "3",
      label: "Explicit triage states from draft entry to approval",
    },
    {
      figure: "1",
      label: "Shared workspace ledger for petitioner and manager",
    },
  ];

  return (
    <section
      id="metrics"
      className="section statement"
      data-moment="counter-rolls"
      aria-labelledby="metrics-title"
    >
      <div className="wrap">
        <div className="section-head">
          <p className="t-label muted">Evidence structure</p>
          <h2 id="metrics-title">Structured around 10 EB-1A evidence rules</h2>
        </div>
        <dl className="stats">
          {stats.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>
                <strong className="t-stat">{item.figure}</strong>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function WorkflowAppFrame() {
  return (
    <section
      id="workflow"
      className="section app-frame"
      aria-labelledby="workflow-title"
    >
      <div className="wrap grid grid--top items-start gap-y-[var(--s-6)]">
        <div className="app-frame__copy span-5 em-grid content-start gap-[var(--s-4)]">
          <p className="t-label muted">Petitioner workflow</p>
          <h2 id="workflow-title">Review criteria and missing records</h2>
          <p className="app-frame__lead">
            Submit an achievement summary with consent, inspect typical USCIS
            proof requirements, and log file metadata before counsel review.
          </p>
          <ul className="checks mt-[var(--s-2)] text-[15px] leading-normal">
            <li>Matches entries to 10 regulatory EB-1A headings</li>
            <li>Builds a per-entry proof checklist with readiness states</li>
            <li>Requires your consent and manager approval for employer outreach</li>
          </ul>
        </div>

        <div
          className="panel app-frame__panel span-6 start-7 min-w-0 max-w-full max-lg:inset-x-auto"
          data-fx="grain-gradient"
          data-fx-params='{"speed":0.02,"calm":0.5,"calmX":0.35,"calmY":0.5}'
        >
          <div className="stage stage--fade-br">
            <div
              className="at-corner"
              style={{ ["--ax" as string]: "20px", ["--ay" as string]: "22px" }}
            >
              <div
                className="ui ui-panel ui-win"
                data-ui="window"
                data-ui-still=""
                data-open="Needs review"
                data-work="Checking"
                data-done="Approved"
              >
                <div className="ui-win__bar">
                  <span className="ui-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="ui-win__crumb">
                    Mapper <i>/</i> <b>Ledger</b>
                  </span>
                  <span className="ui-spacer" />
                  <span className="ui-win__search" aria-hidden="true">
                    <svg className="ui-icon" viewBox="0 0 16 16">
                      <circle cx="7" cy="7" r="4.5" />
                      <path d="m10.5 10.5 3 3" />
                    </svg>
                    <span className="ui-win__ph">Filter</span>
                    <span className="ui-kbd">/</span>
                  </span>
                </div>
                <div className="ui-win__body">
                  <nav className="ui-win__side" aria-hidden="true">
                    <span className="ui-win__nav is-on">
                      <svg className="ui-icon" viewBox="0 0 16 16">
                        <path d="M2.5 9h3l1 1.5h3l1-1.5h3" />
                        <path d="M2.5 9 4 3.5h8L13.5 9v3.5h-11z" />
                      </svg>
                      All entries<em>10</em>
                    </span>
                    <span className="ui-win__nav">
                      <svg className="ui-icon" viewBox="0 0 16 16">
                        <circle cx="8" cy="8" r="5.5" />
                        <path d="M8 5v3l2 1.5" />
                      </svg>
                      Needs proof<em>3</em>
                    </span>
                    <span className="ui-win__nav">
                      <svg className="ui-icon" viewBox="0 0 16 16">
                        <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />
                      </svg>
                      Approved<em>5</em>
                    </span>
                    <span className="ui-win__label">Criteria</span>
                    <span className="ui-win__nav">
                      <span className="ui-win__hash">#</span>Judging
                    </span>
                    <span className="ui-win__nav">
                      <span className="ui-win__hash">#</span>Critical role
                    </span>
                  </nav>
                  <div className="ui-win__main">
                    <div className="ui-win__cols" aria-hidden="true">
                      <span>Criterion</span>
                      <span>Evidence Summary</span>
                      <span>Status</span>
                      <span>Files</span>
                    </div>
                    <ul className="ui-win__rows">
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="1">C4</span>
                        <span className="ui-win__who">Criterion 04</span>
                        <span className="ui-win__sub">Judging panel &amp; peer reviews</span>
                        <span className="ui-win__st is-you" data-st="">Needs proof</span>
                        <span className="ui-win__age">2 / 3</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="3">C6</span>
                        <span className="ui-win__who">Criterion 06</span>
                        <span className="ui-win__sub">Peer-reviewed articles</span>
                        <span className="ui-win__st is-done" data-st="">Ready</span>
                        <span className="ui-win__age">3 / 3</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="4">C8</span>
                        <span className="ui-win__who">Criterion 08</span>
                        <span className="ui-win__sub">Principal engineering lead</span>
                        <span className="ui-win__st" data-st="">In review</span>
                        <span className="ui-win__age">2 / 2</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="5">C5</span>
                        <span className="ui-win__who">Criterion 05</span>
                        <span className="ui-win__sub">Original architecture adoption</span>
                        <span className="ui-win__st is-done" data-st="">Approved</span>
                        <span className="ui-win__age">4 / 4</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="2">C1</span>
                        <span className="ui-win__who">Criterion 01</span>
                        <span className="ui-win__sub">International engineering prize</span>
                        <span className="ui-win__st" data-st="">Needs review</span>
                        <span className="ui-win__age">1 / 2</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="1">C2</span>
                        <span className="ui-win__who">Criterion 02</span>
                        <span className="ui-win__sub">Selective society fellowship</span>
                        <span className="ui-win__st is-done" data-st="">Ready</span>
                        <span className="ui-win__age">2 / 2</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="3">C9</span>
                        <span className="ui-win__who">Criterion 09</span>
                        <span className="ui-win__sub">Executive compensation band</span>
                        <span className="ui-win__st" data-st="">Needs proof</span>
                        <span className="ui-win__age">1 / 2</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CapabilitiesGrid() {
  return (
    <section
      id="capabilities"
      className="section bg-band g2"
      aria-labelledby="capabilities-title"
    >
      <div className="wrap">
        <div className="group capabilities-group-top">
          <div className="section-head">
            <p className="t-label muted">Capabilities</p>
            <h2 id="capabilities-title">Four tools for EB-1A evidence preparation</h2>
          </div>

          <div className="grid cards-grid">
            <article className="card card--open card--row span-6">
              <h3>EB-1A criterion matching</h3>
              <p>
                Compares typed achievement records against all 10 EB-1A headings
                with clear explanation text.
              </p>
              <div className="panel" data-fx="grain-gradient">
                <div className="stage stage--fade-b">
                  <div className="at-corner to-edge" style={{ ["--ax" as string]: "24px", ["--ay" as string]: "22px" }}>
                    <div className="ui ui-doc" data-ui="doc" data-ui-still="">
                      <article className="ui-doc__page">
                        <div className="ui-doc__label">Achievement Entry #04</div>
                        <div className="ui-doc__title">Conference Judging Service</div>
                        <div className="ui-doc__text">
                          Reviewed{" "}
                          <mark className="ui-doc__mark is-on">14 papers</mark>{" "}
                          for peer program committee.
                        </div>
                        <div className="ui-doc__text">
                          Signed invitations and chair logs held for counsel.
                        </div>
                      </article>
                      <aside className="ui-doc__note ui-panel is-on" aria-live="polite">
                        <div className="ui-doc__kind">
                          <span className="ui-doc__dot" />
                          <span data-doc-kind="">Criterion 04</span>
                        </div>
                        <div className="ui-doc__msg" data-doc-msg="">
                          Judging match; collect chair letter.
                        </div>
                        <div className="ui-doc__where" data-doc-where="">
                          High match confidence
                        </div>
                      </aside>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            <article className="card card--open card--row span-6">
              <h3>EB-1A proof checklists</h3>
              <p>
                Creates document-by-document collection items tailored to the
                matched USCIS criterion.
              </p>
              <div className="panel" data-fx="gradient-mesh">
                <div className="stage stage--fade-b">
                  <div
                    className="at-rise fit"
                    style={{ ["--ax" as string]: "24px", ["--fit-max" as string]: "410px" }}
                  >
                    <div
                      className="ui ui-panel ui-checks"
                      data-ui="checklist"
                      data-ui-loop=""
                    >
                      <div className="ui-checks__head">
                        <div className="ui-title">Criterion 04 proof items</div>
                        <span className="ui-spacer" />
                        <div className="ui-meta" data-checks-count="">
                          2 of 4
                        </div>
                      </div>
                      <div className="ui-checks__bar">
                        <i data-checks-bar="" style={{ ["--k" as string]: "0.5" }} />
                      </div>
                      <ul className="ui-checks__list">
                        <li className="ui-check is-done">
                          <span className="ui-check__box">
                            <svg viewBox="0 0 16 16">
                              <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                            </svg>
                          </span>
                          <span className="ui-check__label">Program committee invitation PDF</span>
                        </li>
                        <li className="ui-check is-done">
                          <span className="ui-check__box">
                            <svg viewBox="0 0 16 16">
                              <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                            </svg>
                          </span>
                          <span className="ui-check__label">Peer review completion CSV</span>
                        </li>
                        <li className="ui-check">
                          <span className="ui-check__box">
                            <svg viewBox="0 0 16 16">
                              <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                            </svg>
                          </span>
                          <span className="ui-check__label">Committee chair confirmation</span>
                        </li>
                        <li className="ui-check">
                          <span className="ui-check__box">
                            <svg viewBox="0 0 16 16">
                              <path d="m4.5 8.2 2.3 2.3 4.7-5" />
                            </svg>
                          </span>
                          <span className="ui-check__label">Published proceedings masthead</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>

        <div className="grid cards-grid">
          <article className="card card--open card--row span-6">
            <h3>EB-1A metadata ledger</h3>
            <p>
              Logs file names, MIME types, and timestamps without uploading
              confidential documents.
            </p>
            <div className="panel" data-fx="painterly-landscape">
              <div className="stage stage--fade-br">
                <div className="at-right to-edge" style={{ ["--w" as string]: "520px" }}>
                  <div
                    className="ui ui-files"
                    data-ui="files"
                    data-ui-still=""
                    data-reading="Indexing {n} of {total}"
                  >
                    <div className="ui-files__status">
                      <span className="ui-dot" />
                      <span data-files-status="">4 file records logged</span>
                    </div>
                    <ul className="ui-files__grid">
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg className="ui-file__glyph" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5M9 18.5h4" />
                          </svg>
                        </span>
                        <span className="ui-file__name">Invitation_letter.pdf</span>
                        <span className="ui-file__kind">PDF · 2025-11-14</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="m4.5 8.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg className="ui-file__glyph" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5M9 18.5h4" />
                          </svg>
                        </span>
                        <span className="ui-file__name">Review_log.csv</span>
                        <span className="ui-file__kind">CSV · 2025-11-19</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="m4.5 8.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg className="ui-file__glyph" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5M9 18.5h4" />
                          </svg>
                        </span>
                        <span className="ui-file__name">Role_scope.docx</span>
                        <span className="ui-file__kind">DOCX · 2025-10-08</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="m4.5 8.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg className="ui-file__glyph" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5M9 18.5h4" />
                          </svg>
                        </span>
                        <span className="ui-file__name">Citations_index.pdf</span>
                        <span className="ui-file__kind">PDF · 2025-09-29</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="m4.5 8.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article className="card card--open card--row span-6">
            <h3>EB-1A manager review queue</h3>
            <p>
              Separates drafting from triage so reviewers can inspect statuses
              and save structured notes.
            </p>
            <div className="panel" data-fx="grain-gradient">
              <div className="stage stage--fade-b">
                <div className="at-center">
                  <div className="ui ui-notify" data-ui="notify" data-ui-still="">
                    <ul className="ui-notify__list" data-notify-list="">
                      <li className="ui-note">
                        <span className="ui-note__ico">
                          <svg className="ui-icon" viewBox="0 0 16 16">
                            <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />
                          </svg>
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Criterion 06 marked Approved
                            <time>2h</time>
                          </span>
                          <span className="ui-note__body">
                            3 supporting citation metadata files confirmed
                          </span>
                        </span>
                      </li>
                      <li className="ui-note">
                        <span className="ui-avatar ui-note__av" data-tone="1">
                          CM
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Case manager note saved
                            <time>1d</time>
                          </span>
                          <span className="ui-note__body">
                            Add chair confirmation date on Criterion 04
                          </span>
                        </span>
                      </li>
                      <li className="ui-note">
                        <span className="ui-avatar ui-note__av" data-tone="3">
                          PT
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Entry moved to Needs review
                            <time>3d</time>
                          </span>
                          <span className="ui-note__body">
                            Criterion 08 scope letter logged
                          </span>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const items = [
    {
      q: "Does Evidence Mapper workspace give legal advice?",
      a: "No. Automated matching highlights relevant EB-1A criteria and missing document types for organization. An immigration attorney must review any filing strategy.",
      icon: "M12 3 4 7v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4Zm-2 10.5 2 2 4-4.5",
    },
    {
      q: "Are uploaded files stored in the workspace?",
      a: "No file binaries leave your browser when tagging proof records. The database stores only each file name, MIME type, and timestamp.",
      icon: "M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6M10 17h4",
    },
    {
      q: "When does workspace analysis read achievement text?",
      a: "Only after you check the explicit disclosure consent box in the petitioner form and submit an entry.",
      icon: "M5 12l4 4L19 7",
    },
    {
      q: "How do petitioners share workspace evidence?",
      a: "Petitioners draft achievements and log proof items; case managers inspect the queue, record written notes, and set approval status.",
      icon: "M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3M6 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
    },
  ];

  return (
    <section id="faq" className="section faq-section" aria-labelledby="faq-title">
      <div className="wrap grid grid--top faq-split">
        <div className="span-5 faq-aside">
          <p className="t-label muted">Limits &amp; privacy</p>
          <h2 id="faq-title">Questions answered for the evidence workspace</h2>
          <div className="faq-highlights">
            <div className="ic-tile ic-tile--40 ic-tile--accent" aria-hidden="true">
              <svg className="ic ic-svg ic-24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3 4 7v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <strong>Metadata-only boundary</strong>
              <p>Document binaries remain local on your device.</p>
            </div>
          </div>
          <ul className="faq-badges" aria-label="Workspace privacy controls">
            <li>
              <svg className="ic ic-svg ic-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={items[0].icon} />
              </svg>
              Attorney review required
            </li>
            <li>
              <svg className="ic ic-svg ic-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={items[1].icon} />
              </svg>
              File names and dates only
            </li>
            <li>
              <svg className="ic ic-svg ic-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={items[2].icon} />
              </svg>
              Explicit consent gate
            </li>
            <li>
              <svg className="ic ic-svg ic-16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={items[3].icon} />
              </svg>
              Petitioner and reviewer split
            </li>
          </ul>
        </div>
        <div className="faq span-6 start-7">
          {items.map((item) => (
            <div className="faq__item" key={item.q}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ClosingFooter() {
  return (
    <footer
      className="footer closing footer--statement"
      aria-labelledby="close-title"
    >
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <p className="t-label muted">EB-1A workspace</p>
            <h2 id="close-title">Start EB-1A evidence check</h2>
            <p className="lead">
              Compare achievements against 10 EB-1A criteria and keep file
              metadata ready for attorney review.
            </p>
          </div>
          <a className="btn btn--primary btn--xl btn--wide" href="#workspace">
            <span>Start check</span>
            <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
              <path className="m-arrow__stem" d="M1 6h8" />
              <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
            </svg>
          </a>
        </div>

        <div className="closing__links">
          <div className="grid">
            <div className="span-5 footer__brand">
              <a className="footer__mark" href="#top">
                Evidence Mapper
              </a>
              <p className="footer__lede">
                Proof records store file names, MIME types, and dates only.
              </p>
            </div>
            <div className="footer__col span-3 start-7">
              <h3>Workspace</h3>
              <ul>
                <li>
                  <a href="#top">Overview</a>
                </li>
                <li>
                  <a href="#workflow">Workflow</a>
                </li>
                <li>
                  <a href="#capabilities">Criteria</a>
                </li>
              </ul>
            </div>
            <div className="footer__col span-3 start-10">
              <h3>Compliance</h3>
              <ul>
                <li>
                  <a href="#workspace">Access workspace</a>
                </li>
                <li>
                  <a href="#faq">Privacy rules</a>
                </li>
                <li>
                  <a href="#faq">Review process</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer__legal">
            <span>&copy; 2026 Evidence Mapper</span>
            <span>Not legal advice. Expert review required.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
