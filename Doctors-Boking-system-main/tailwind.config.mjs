/**
 * MediAI — "Sanjeevani Pulse" design tokens.
 *
 * A warm clinical-editorial system: ink-on-paper light theme, deep forest
 * green primary, coral/vital accent. Colors are exposed as CSS variables
 * (RGB triplets) so light/dark swap without duplicating the palette.
 */
const withAlpha = (variable) => `rgb(var(${variable}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // surfaces + text
        bg: withAlpha("--c-bg"),
        surface: withAlpha("--c-surface"),
        "surface-2": withAlpha("--c-surface-2"),
        ink: withAlpha("--c-ink"),
        muted: withAlpha("--c-muted"),
        line: withAlpha("--c-line"),
        // brand
        primary: {
          DEFAULT: withAlpha("--c-primary"),
          ink: withAlpha("--c-primary-ink"),
          soft: withAlpha("--c-primary-soft"),
        },
        // vital / accent (heart-urgent coral)
        accent: {
          DEFAULT: withAlpha("--c-accent"),
          ink: withAlpha("--c-accent-ink"),
          soft: withAlpha("--c-accent-soft"),
        },
        // amber used for "pending" states
        marigold: {
          DEFAULT: withAlpha("--c-marigold"),
          ink: withAlpha("--c-marigold-ink"),
          soft: withAlpha("--c-marigold-soft"),
        },
        focus: withAlpha("--c-focus"),
        // skeletons / shimmer base
        bone: withAlpha("--c-bone"),
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", '"Times New Roman"', "serif"],
        sans: ["var(--font-sans)", "system-ui", "-apple-system", '"Segoe UI"', "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", '"Cascadia Mono"', "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(23 33 28 / 0.04), 0 12px 28px -22px rgb(23 33 28 / 0.35)",
        lift: "0 2px 4px rgb(23 33 28 / 0.06), 0 24px 44px -26px rgb(23 33 28 / 0.45)",
        pop: "0 18px 48px -18px rgb(23 33 28 / 0.35)",
        hairline: "inset 0 0 0 1px rgb(var(--c-line) / 1)",
      },
      borderRadius: {
        card: "1rem",
        pill: "999px",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-180% 0" },
          "100%": { backgroundPosition: "180% 0" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.72)", opacity: "0.9" },
          "70%": { transform: "scale(1.5)", opacity: "0" },
          "100%": { transform: "scale(1.5)", opacity: "0" },
        },
        "bell-pop": {
          "0%": { transform: "scale(0.4)" },
          "60%": { transform: "scale(1.35)" },
          "100%": { transform: "scale(1)" },
        },
        "caret-blink": {
          "0%, 45%": { opacity: "1" },
          "50%, 95%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-up": {
          from: { transform: "translateY(10px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "draw-line": {
          from: { transform: "scaleX(0)" },
          to: { transform: "scaleX(1)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s linear infinite",
        "pulse-ring": "pulse-ring 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "bell-pop": "bell-pop 500ms cubic-bezier(0.34, 1.56, 0.64, 1)",
        "caret-blink": "caret-blink 1.1s step-end infinite",
        "slide-up": "slide-up 420ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "draw-line": "draw-line 900ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      transitionTimingFunction: {
        pulse: "cubic-bezier(0.22, 1, 0.36, 1)",
        spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
    },
  },
  plugins: [],
};
