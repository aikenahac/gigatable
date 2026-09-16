import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { RootProvider } from "fumadocs-ui/provider/react-router";
import { ThemeProvider } from "./site/theme";
import "./styles.css";

const firstPaintStyles = `
html,
body {
  background: #07090f;
}

body {
  margin: 0;
}

html[data-theme="light"],
html[data-theme="light"] body {
  background: #f7f9fc;
}

.site-boot-screen {
  display: none;
}

html[data-site-booting] .site-boot-screen {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  background: #07090f;
  color: #f5f7fa;
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", sans-serif;
  font-size: 1rem;
  font-weight: 750;
  letter-spacing: 0.02em;
}

html[data-theme="light"][data-site-booting] .site-boot-screen {
  background: #f7f9fc;
  color: #111827;
}

.site-boot-mark {
  color: #67e8f9;
  animation: site-boot-pulse 1.2s ease-in-out infinite alternate;
}

html[data-theme="light"] .site-boot-mark {
  color: #087f8c;
}

@keyframes site-boot-pulse {
  from {
    opacity: 0.45;
  }
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-boot-mark {
    animation: none;
  }
}
`;

const firstPaintBootstrap = `
(function () {
  var root = document.documentElement;
  var mode = "system";

  try {
    var storedMode = localStorage.getItem("gigatable-site-theme");
    if (storedMode === "light" || storedMode === "dark" || storedMode === "system") {
      mode = storedMode;
    }
  } catch (_) {}

  var theme = mode === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : mode;

  root.classList.add(theme);
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-site-booting", "");
  root.style.colorScheme = theme;

  var themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute("content", theme === "dark" ? "#07090f" : "#f7f9fc");
  }
})();
`;

const revealAfterStyles = `
(function () {
  var root = document.documentElement;
  var stylesheets = Array.prototype.slice.call(
    document.querySelectorAll('link[rel="stylesheet"]')
  );
  var remaining = stylesheets.length;
  var revealed = false;

  function reveal() {
    if (revealed) return;
    revealed = true;
    root.removeAttribute("data-site-booting");
    root.setAttribute("data-site-styles-ready", "");
  }

  if (document.readyState === "complete" || remaining === 0) {
    reveal();
    return;
  }

  window.addEventListener("load", reveal, { once: true });

  stylesheets.forEach(function (stylesheet) {
    var settled = false;

    function settle() {
      if (settled) return;
      settled = true;
      remaining -= 1;
      if (remaining === 0) reveal();
    }

    stylesheet.addEventListener("load", settle, { once: true });
    stylesheet.addEventListener("error", settle, { once: true });
    if (stylesheet.sheet) settle();
  });
})();
`;

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#07090f" />
        <link
          rel="icon"
          type="image/svg+xml"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='10' fill='%23f2f1e9'/%3E%3Cpath d='M12 12h40v40H12zM12 25.33h40M12 38.67h40M25.33 12v40M38.67 12v40' fill='none' stroke='%23df3b3b' stroke-width='4'/%3E%3C/svg%3E"
        />
        <Meta />
        <style
          data-site-boot-style=""
          dangerouslySetInnerHTML={{ __html: firstPaintStyles }}
        />
        <script
          data-site-boot=""
          dangerouslySetInnerHTML={{ __html: firstPaintBootstrap }}
        />
        <Links />
      </head>
      <body>
        <div className="site-boot-screen" aria-hidden="true">
          <span className="site-boot-mark">▦</span>
          <span>gigatable</span>
        </div>
        <script
          data-site-styles-ready=""
          dangerouslySetInnerHTML={{ __html: revealAfterStyles }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)};",
          }}
        />
        <script
          defer
          data-domain="gigatable.dev"
          src="https://plausible.aerio.cloud/js/script.outbound-links.js"
        />
        <noscript>You need to enable JavaScript to run this app.</noscript>
        <ThemeProvider>
          <RootProvider
            theme={{ enabled: false }}
            search={{ options: { type: "static" } }}
          >
            {children}
          </RootProvider>
        </ThemeProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}
