import type { RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function useLandingMotion(root: RefObject<HTMLDivElement | null>) {
  useGSAP(
    () => {
      const page = root.current;
      if (!page) {
        return;
      }
      const media = gsap.matchMedia();
      let disposed = false;
      media.add("(prefers-reduced-motion: reduce)", () => {
        // Reverted with this page's GSAP context when navigating away.
        gsap.set(document.documentElement, { scrollBehavior: "auto" });
      });
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-intro]", {
          y: 35,
          opacity: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "all",
        });
        gsap.utils
          .toArray<HTMLElement>(page.querySelectorAll("[data-reveal]"))
          .forEach((element) => {
            gsap.from(element, {
              y: 30,
              opacity: 0,
              duration: 0.75,
              ease: "power2.out",
              clearProps: "all",
              scrollTrigger: { trigger: element, start: "top 93%", once: true },
            });
          });
      });
      media.add(
        "(min-width: 1000px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)",
        () => {
          const assembly = page.querySelector<HTMLElement>("[data-assembly]")!;
          const grid = page.querySelector<HTMLElement>("[data-assembly-grid]")!;
          const cells = Array.from(
            page.querySelectorAll<HTMLElement>("[data-cell]"),
          );
          const story = page.querySelector<HTMLElement>("[data-story]")!;
          const captions = Array.from(
            page.querySelectorAll<HTMLElement>("[data-story-caption]"),
          );
          const visuals = Array.from(
            page.querySelectorAll<HTMLElement>("[data-story-visual]"),
          );
          story.setAttribute("data-motion-ready", "");
          gsap
            .timeline({
              scrollTrigger: {
                trigger: assembly,
                start: "top top",
                end: () => `+=${window.innerHeight}`,
                pin: true,
                scrub: 0.6,
                invalidateOnRefresh: true,
              },
            })
            .from(
              grid,
              { rotateX: 17, rotateZ: -9, scale: 0.85, duration: 1 },
              0,
            )
            .from(
              cells,
              {
                x: (i) => (((i * 37) % 9) - 4) * 42,
                y: (i) => (((i * 17) % 7) - 3) * 32,
                rotation: (i) => ((i % 5) - 2) * 7,
                opacity: 0.3,
                stagger: { amount: 0.25 },
                duration: 0.75,
                ease: "power2.out",
              },
              0,
            )
            .to(grid, { rotateZ: 0, duration: 0.3 }, 0.8);
          gsap.set(captions.slice(1), { autoAlpha: 0, y: 22 });
          gsap.set(visuals.slice(1), { autoAlpha: 0, y: 15 });
          const timeline = gsap.timeline({
            scrollTrigger: {
              trigger: story,
              start: "top top",
              end: () => `+=${window.innerHeight * 2}`,
              pin: true,
              scrub: 0.45,
              invalidateOnRefresh: true,
            },
          });
          for (let step = 1; step < 3; step++) {
            const position = step - 0.25;
            timeline
              .to(
                [captions[step - 1], visuals[step - 1]],
                { autoAlpha: 0, y: -15, duration: 0.2 },
                position,
              )
              .to(
                [captions[step], visuals[step]],
                { autoAlpha: 1, y: 0, duration: 0.25 },
                position + 0.2,
              );
          }
          timeline.to(
            "[data-story-progress]",
            { scaleX: 1, duration: 2.15, ease: "none" },
            0,
          );
          return () => story.removeAttribute("data-motion-ready");
        },
      );
      media.add(
        "(hover: hover) and (pointer: fine) and (min-width: 641px) and (prefers-reduced-motion: no-preference)",
        () => {
          const cursor = page.querySelector<HTMLElement>("[data-cursor]")!;
          const x = gsap.quickTo(cursor, "x", {
            duration: 0.3,
            ease: "power3.out",
          });
          const y = gsap.quickTo(cursor, "y", {
            duration: 0.3,
            ease: "power3.out",
          });
          let visible = false;
          let expanded = false;
          const hide = () => {
            visible = false;
            page.removeAttribute("data-custom-cursor");
            gsap.set(cursor, { opacity: 0 });
          };
          const move = (event: PointerEvent) => {
            const target = event.target;
            if (
              !(target instanceof Element) ||
              event.pointerType !== "mouse" ||
              target.closest(
                "[data-native-cursor],input,textarea,select,code,pre",
              )
            ) {
              hide();
              return;
            }
            if (!visible) {
              gsap.set(cursor, {
                x: event.clientX - 12,
                y: event.clientY - 12,
                opacity: 1,
              });
              page.setAttribute("data-custom-cursor", "");
              visible = true;
            }
            x(event.clientX - 12);
            y(event.clientY - 12);
            const nextExpanded = !!target.closest("a,button,summary");
            if (nextExpanded !== expanded) {
              expanded = nextExpanded;
              gsap.to(cursor, {
                scale: expanded ? 1.7 : 1,
                rotation: expanded ? 90 : 0,
                duration: 0.25,
                overwrite: "auto",
              });
            }
          };
          const keyboard = (event: KeyboardEvent) => {
            if (event.key === "Tab") {
              hide();
            }
          };
          page.addEventListener("pointermove", move, { passive: true });
          page.addEventListener("pointerleave", hide);
          window.addEventListener("blur", hide);
          window.addEventListener("keydown", keyboard);
          return () => {
            hide();
            x.tween.kill();
            y.tween.kill();
            gsap.killTweensOf(cursor);
            page.removeEventListener("pointermove", move);
            page.removeEventListener("pointerleave", hide);
            window.removeEventListener("blur", hide);
            window.removeEventListener("keydown", keyboard);
          };
        },
      );
      void document.fonts.ready.then(() => {
        if (!disposed) {
          ScrollTrigger.refresh();
        }
      });
      return () => {
        disposed = true;
        media.revert();
      };
    },
    { scope: root },
  );
}
