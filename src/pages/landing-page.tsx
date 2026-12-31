import { useRef, useState } from "react";
import "@fontsource-variable/space-grotesk";
import { SiteLink } from "../site/site-link";
import { GitHubLink } from "../site/github-link";
import { SupportLink } from "../site/support-link";
import { trackEvent } from "../site/analytics";
import { LivePreview } from "./landing/live-preview";
import { faqs } from "./landing/content";
import { useLandingMotion } from "./landing/use-landing-motion";
import s from "./landing/landing.module.css";

const rows = [
  ["01", "Astra Lager", "Future Brew", "98.4%", "Ready"],
  ["02", "Kilo Flora", "BioPioneer", "97.2%", "Ready"],
  ["03", "Nova Ale", "Gen Revolution", "94.6%", "Review"],
  ["04", "Helio Culture", "Quantum Flora", "96.8%", "Ready"],
  ["05", "Vera Cell", "Project Zero", "99.1%", "Ready"],
];

function GridArtwork({
  assembly = false,
  step = 0,
}: {
  assembly?: boolean;
  step?: number;
}) {
  return (
    <div className={s.artGrid} aria-hidden="true">
      <div className={s.artToolbar}>
        <span>
          <i /> strain-library
        </span>
        <span>
          5 records <b>↗</b>
        </span>
      </div>
      <div className={s.artRows}>
        {["#", "Name", "Project", "Viability", "Status"].map((value) => (
          <div className={s.artHead} key={value}>
            {value}
            <span>↓</span>
          </div>
        ))}
        {rows.flatMap((row, r) =>
          row.map((value, c) => (
            <div
              key={`${r}-${c}`}
              data-cell={assembly ? "" : undefined}
              className={`${s.artCell} ${c === 0 ? s.rowNumber : ""} ${c === 4 ? s.statusCell : ""} ${c === 1 && r < (step === 0 ? 2 : 4) ? s.selectedCell : ""} ${step === 1 && c === 1 && r > 0 && r < 4 ? s.changedCell : ""}`}
            >
              {c === 4 ? (
                <span>
                  <i />
                  {value}
                </span>
              ) : step === 1 && c === 1 && r > 0 && r < 4 ? (
                "Astra Lager"
              ) : (
                value
              )}
              {c === 1 && r === (step === 0 ? 1 : 3) ? (
                <b className={s.fillHandle} />
              ) : null}
            </div>
          )),
        )}
      </div>
      <div className={s.artBottom}>
        <span>
          {step === 2
            ? "↶ Changes restored"
            : step === 1
              ? "4 cells updated"
              : "2 cells selected"}
        </span>
        <span>GIGATABLE / REACT</span>
      </div>
    </div>
  );
}

function InstallCommand() {
  const [message, setMessage] = useState("Copy command");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText("npx gigatable init");
      setMessage("Copied!");
    } catch {
      setMessage("Select the command to copy");
    }
  };
  return (
    <div className={s.command} data-native-cursor>
      <span aria-hidden="true">$</span>
      <code>npx gigatable init</code>
      <button type="button" onClick={copy} aria-label={message}>
        {message === "Copied!" ? "Copied ✓" : "Copy ↗"}
      </button>
      <span className={s.srOnly} role="status">
        {message}
      </span>
    </div>
  );
}

export function LandingPage({
  navigate,
}: {
  navigate: (href: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLandingMotion(root);
  const install = () => trackEvent("Installation CTA Clicked");
  const demo = () => trackEvent("Demo Opened");
  return (
    <div ref={root} className={s.page}>
      <a href="#main-content" className={s.skip}>
        Skip to content
      </a>
      <div className={s.cursor} data-cursor aria-hidden="true">
        <span />
      </div>
      <header className={s.header}>
        <SiteLink
          href="/"
          navigate={navigate}
          className={s.brand}
          aria-label="Gigatable home"
        >
          <span className={s.brandMark}>▦</span> gigatable
        </SiteLink>
        <nav aria-label="Primary">
          <SiteLink href="/docs/" navigate={navigate}>
            Documentation <span>↗</span>
          </SiteLink>
          <SiteLink href="/demo" navigate={navigate} onClick={demo}>
            Live demo <span>↗</span>
          </SiteLink>
          <GitHubLink className={s.github} />
        </nav>
        <span className={s.headerNote}>
          <i /> OPEN SOURCE. OPEN POSSIBILITIES.
        </span>
      </header>
      <main id="main-content">
        <section className={s.hero}>
          <div className={s.heroMeta}>
            <span>
              <i /> THE REACT DATA GRID, REIMAGINED.
            </span>
            <span>BUILT FOR YOUR NEXT BIG THING ↘</span>
          </div>
          <div className={s.wordmark} data-intro aria-hidden="true">
            gigatable<span>✳</span>
          </div>
          <div className={s.heroBottom}>
            <h1 data-intro>
              Spreadsheet feel.
              <br />
              <span>Your source.</span>
            </h1>
            <div data-intro>
              <p>
                A React data grid with the interactions you already know. Built
                on TanStack. Installed as TypeScript. Entirely yours.
              </p>
              <div className={s.actions}>
                <SiteLink
                  className={s.primary}
                  href="/docs/installation/"
                  navigate={navigate}
                  onClick={install}
                >
                  Start building <span>↗</span>
                </SiteLink>
                <SiteLink
                  className={s.textLink}
                  href="/demo"
                  navigate={navigate}
                  onClick={demo}
                >
                  Try it live <span>↗</span>
                </SiteLink>
              </div>
            </div>
          </div>
          <div className={s.heroFoot}>
            <span>
              REACT 19+ <b>/</b> TYPESCRIPT <b>/</b> MIT LICENSED
            </span>
            <a href="#assembly">
              SCROLL TO CONNECT THE CELLS <span>↓</span>
            </a>
          </div>
        </section>

        <section
          id="assembly"
          className={s.assembly}
          data-assembly
          aria-labelledby="assembly-title"
        >
          <div className={s.assemblyTop}>
            <span className={s.label}>01 / EVERYTHING IN ITS PLACE</span>
            <span className={s.coordinate}>[ ROW 01 : COL 01 ]</span>
          </div>
          <h2 id="assembly-title">
            A little structure.
            <br />
            <em>A lot of possibility.</em>
          </h2>
          <div className={s.assemblyStage}>
            <div className={s.orbitLabel}>DATA, MEET POSSIBILITY.</div>
            <div data-assembly-grid>
              <GridArtwork assembly />
            </div>
            <span className={s.crossOne}>+</span>
            <span className={s.crossTwo}>+</span>
          </div>
          <div className={s.assemblyFoot}>
            <span>YOUR DATA. YOUR WORKFLOW. YOUR RULES.</span>
            <p>
              From scattered records to a workspace
              <br />
              people actually want to use.
            </p>
            <span>↓</span>
          </div>
        </section>

        <section className={s.story} data-story aria-labelledby="story-title">
          <div className={s.storyHeader}>
            <span className={s.label}>02 / FEELS LIKE SECOND NATURE</span>
            <span>FEATURE WALKTHROUGH</span>
          </div>
          <h2 id="story-title">
            Less clicking.
            <br />
            <span>More doing.</span>
          </h2>
          <div className={s.storyLayout}>
            <div className={s.storyCaptions}>
              {[
                [
                  "01",
                  "Find your flow.",
                  "Click a cell. Select a range. Move with the keyboard. Familiar gestures, right where you expect them.",
                  "SHIFT + ↗",
                  "SELECT / EDIT",
                ],
                [
                  "02",
                  "Make one move.\nUpdate many.",
                  "Paste from Excel or Google Sheets. Drag to fill a range. Your data moves at the speed of your ideas.",
                  "⌘ / CTRL + V",
                  "PASTE / FILL",
                ],
                [
                  "03",
                  "Room to experiment.",
                  "Every edit, paste, and fill belongs in your history. Undo a change. Redo a good idea. Keep moving.",
                  "⌘ / CTRL + Z",
                  "UNDO / REDO",
                ],
              ].map(([number, title, description, shortcut, label], step) => (
                <article
                  key={number}
                  data-story-caption
                  className={s.storyCaption}
                >
                  <span className={s.chapterNumber}>
                    {number}
                    <span> / 03</span>
                  </span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <kbd>{shortcut}</kbd>
                  <div className={s.mobileArtwork}>
                    <GridArtwork step={step} />
                  </div>
                  <span className={s.captionLabel}>{label}</span>
                </article>
              ))}
            </div>
            <div className={s.storyVisual} aria-hidden="true">
              {[0, 1, 2].map((step) => (
                <div key={step} data-story-visual className={s.storyFrame}>
                  <GridArtwork step={step} />
                  <div className={s.keyHint}>
                    {step === 0
                      ? "↖ Select. Edit. Repeat."
                      : step === 1
                        ? "↓ A little drag goes a long way."
                        : "↶ Good ideas deserve a redo."}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className={s.storyProgress} aria-hidden="true">
            <span data-story-progress />
          </div>
        </section>

        <section id="playground" className={`${s.section} ${s.playground}`}>
          <div className={s.sectionHeading} data-reveal>
            <div>
              <span className={s.label}>03 / TAKE IT FOR A SPIN</span>
              <h2>
                Go on.
                <br />
                <em>Get hands-on.</em>
              </h2>
            </div>
            <div>
              <p>
                This one's real. Click, edit, paste, fill, resize.
                <br />
                The same component that lands in your app.
              </p>
              <SiteLink
                className={s.textLink}
                href="/demo"
                navigate={navigate}
                onClick={demo}
              >
                Open the full demo ↗
              </SiteLink>
            </div>
          </div>
          <div className={s.liveFrame} data-native-cursor>
            <div className={s.liveBar}>
              <span>
                <i /> LIVE PLAYGROUND
              </span>
              <span>strain-library.tsx</span>
              <span>↗ EDIT ME</span>
            </div>
            <LivePreview />
            <div className={s.liveGuide}>
              <span>Double-click to edit</span>
              <span>Drag to select & fill</span>
              <span>⌘ / Ctrl + Z to undo</span>
            </div>
          </div>
          <div className={s.specStrip}>
            <span>FAMILIAR BY DESIGN.</span>
            <span>Keyboard first</span>
            <span>Typed clipboard</span>
            <span>Row & column virtualization</span>
          </div>
        </section>

        <section className={`${s.section} ${s.source}`}>
          <div data-reveal>
            <span className={s.label}>04 / NO BLACK BOXES</span>
            <h2>
              Your app.
              <br />
              Your grid.
              <br />
              <em>Your call.</em>
            </h2>
            <p>
              Install the source, not a limitation. Every component, editor, and
              interaction lives in your repository. Shape it around your
              product.
            </p>
            <SiteLink
              className={s.textLink}
              href="/docs/custom-inputs/"
              navigate={navigate}
            >
              Explore custom editors ↗
            </SiteLink>
          </div>
          <div className={s.sourcePanel} data-reveal>
            <div className={s.sourcePanelTop}>
              <span>MAKE YOURSELF AT HOME</span>
              <span>↙</span>
            </div>
            <InstallCommand />
            <div className={s.fileTree} data-native-cursor>
              <span>your-app/</span>
              <span>└── src/</span>
              <strong>
                　　└── gigatable/ <b>← yours to change</b>
              </strong>
              <span>　　　　├── features/</span>
              <span>　　　　├── grid/</span>
              <span>　　　　├── cells/</span>
              <span>　　　　├── theme/</span>
              <span>　　　　└── index.ts</span>
            </div>
            <div className={s.sourceBadges}>
              <span>100% TypeScript</span>
              <span>MIT licensed</span>
              <span>Source installed</span>
            </div>
          </div>
        </section>
        <section
          className={s.detailsSection}
          aria-label="Built on solid foundations"
        >
          {[
            [
              "01",
              "A familiar foundation.",
              "TanStack Table for state. TanStack Virtual for rendering. The tools you trust, working together.",
            ],
            [
              "02",
              "Only what you need.",
              "Enable interactions explicitly. Bring your own editors, customize your theme, and shape rows and cells.",
            ],
            [
              "03",
              "Built for real work.",
              "Internal tools, admin panels, operational data. Give structured work a little more freedom.",
            ],
          ].map(([n, t, p]) => (
            <article key={n} data-reveal>
              <span>{n} /</span>
              <h3>{t}</h3>
              <p>{p}</p>
            </article>
          ))}
        </section>
        <section className={`${s.section} ${s.resources}`}>
          <div data-reveal>
            <span className={s.label}>05 / A LITTLE MORE CONTEXT</span>
            <h2>
              Good questions.
              <br />
              <em>Clear answers.</em>
            </h2>
            <div className={s.resourceLinks}>
              <SiteLink
                href="/guides/editable-tanstack-table/"
                navigate={navigate}
              >
                The TanStack guide <span>↗</span>
              </SiteLink>
              <SiteLink href="/features/excel-copy-paste/" navigate={navigate}>
                Excel-compatible clipboard <span>↗</span>
              </SiteLink>
              <SiteLink href="/compare/" navigate={navigate}>
                Compare React data grids <span>↗</span>
              </SiteLink>
            </div>
          </div>
          <div className={s.faq}>
            {faqs.map(([q, a], i) => (
              <details key={q}>
                <summary>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {q}
                  <b aria-hidden="true">+</b>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className={s.finalCta}>
          <span className={s.label}>
            YOUR NEXT GREAT INTERFACE STARTS HERE.
          </span>
          <h2 data-reveal>
            Make room
            <br />
            for <em>more.</em>
            <span aria-hidden="true">↗</span>
          </h2>
          <div>
            <p>
              A better way to work with data.
              <br />
              One command away.
            </p>
            <SiteLink
              href="/docs/installation/"
              navigate={navigate}
              className={s.darkButton}
              onClick={install}
            >
              Install Gigatable <span>↗</span>
            </SiteLink>
          </div>
        </section>
      </main>
      <footer className={s.footer}>
        <div className={s.footerTop}>
          <SiteLink href="/" navigate={navigate} className={s.brand}>
            ▦ gigatable
          </SiteLink>
          <p>OPEN SOURCE. ENTIRELY YOURS.</p>
          <nav aria-label="Footer">
            <SiteLink href="/docs/" navigate={navigate}>
              Docs ↗
            </SiteLink>
            <SiteLink href="/demo" navigate={navigate} onClick={demo}>
              Demo ↗
            </SiteLink>
            <GitHubLink className={s.github} />
            <a href="/llms.txt">llms.txt ↗</a>
          </nav>
        </div>
        <div className={s.footerBottom}>
          <span>
            Made by{" "}
            <a href="https://aiken.si" target="_blank" rel="noreferrer">
              Aiken T. Ahac ↗
            </a>
          </span>
          <SupportLink className={s.support} />
          <a
            className={s.sponsor}
            href="https://thinktank.preskok.si/en/"
            target="_blank"
            rel="noreferrer"
          >
            <span>SUPPORTED BY</span>
            <img
              src="/preskok_thinktank.png"
              alt="Preskok ThinkTank"
              width="132"
              height="34"
              loading="lazy"
            />
          </a>
          <span>MIT LICENSED / BUILT TO BE YOURS</span>
        </div>
      </footer>
    </div>
  );
}
