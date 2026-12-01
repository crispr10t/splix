const FALLBACK_TOKENS = {
  chart1: "rgb(29, 144, 92)",
  chart2: "rgb(216, 162, 19)",
  chart3: "rgb(35, 134, 159)",
  chart4: "rgb(77, 92, 199)",
  chart5: "rgb(131, 82, 194)",
  person1: "rgb(19, 126, 216)",
  person2: "rgb(214, 41, 116)",
  person3: "rgb(218, 108, 27)",
  person4: "rgb(45, 159, 132)",
  person5: "rgb(169, 66, 169)",
  neutral: "rgb(108, 137, 124)",
  track: "rgb(232, 238, 235)",
  grid: "rgb(220, 229, 224)",
  axisText: "rgb(70, 93, 83)",
  valueText: "rgb(16, 30, 23)",
  surface: "rgb(255, 255, 255)",
  owed: "rgb(21, 132, 82)",
  owe: "rgb(211, 57, 34)",
  tooltipBg: "rgb(24, 43, 35)",
  tooltipText: "rgb(249, 251, 250)",
  tooltipBorder: "rgb(45, 67, 58)",
  tooltipPositive: "rgb(101, 225, 168)",
  tooltipNegative: "rgb(246, 133, 118)",
  fontFamily:
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
};

let colorNormCtx = null;

/**
 * Normalizes modern CSS color strings (space-separated hsl(), oklch(), lab(),
 * color-mix(), custom properties) into standard comma-separated rgb()/rgba()
 * strings so ECharts canvas & emphasis color parsers never turn hovered shapes white.
 */
export function normalizeCssColor(colorStr, fallback) {
  const raw = typeof colorStr === "string" ? colorStr.trim() : "";
  if (!raw) return fallback;
  if (typeof document === "undefined") return raw;

  try {
    if (!colorNormCtx) {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      colorNormCtx = canvas.getContext("2d", { willReadFrequently: true });
    }
    if (!colorNormCtx) return fallback;

    const sentinel = "rgba(1, 2, 3, 0.5)";
    colorNormCtx.fillStyle = sentinel;
    colorNormCtx.fillStyle = raw;
    if (colorNormCtx.fillStyle === sentinel && raw !== sentinel) {
      return fallback;
    }

    colorNormCtx.clearRect(0, 0, 1, 1);
    colorNormCtx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = colorNormCtx.getImageData(0, 0, 1, 1).data;
    if (a === 255) {
      return `rgb(${r}, ${g}, ${b})`;
    }
    const alpha = Math.round((a / 255) * 1000) / 1000;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch {
    return fallback;
  }
}

export function withColorAlpha(rgbStr, alpha = 0.2) {
  const match = String(rgbStr || "").match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!match) return rgbStr;
  return `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${alpha})`;
}

export function getSliceColorByIndex(colorIndex, tokens) {
  const palette = [
    tokens.chart1,
    tokens.chart2,
    tokens.chart3,
    tokens.chart4,
    tokens.chart5
  ];
  return colorIndex >= 0 ? palette[colorIndex % palette.length] : tokens.neutral;
}

export function getPersonColorByIndex(colorIndex, tokens) {
  const palette = [
    tokens.person1,
    tokens.person2,
    tokens.person3,
    tokens.person4,
    tokens.person5
  ];
  return colorIndex >= 0 ? palette[colorIndex % palette.length] : tokens.neutral;
}

function readCssVar(styles, name, fallback) {
  const value = styles.getPropertyValue(name)?.trim();
  return normalizeCssColor(value, fallback);
}

/**
 * Reads computed CSS variables from :root and normalizes all colors to rgb()/rgba()
 * so ECharts canvas renders and hover states match the active Splix theme cleanly.
 */
export function getEChartsTokens() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { ...FALLBACK_TOKENS };
  }

  const rootStyles = getComputedStyle(document.documentElement);
  const bodyStyles = document.body ? getComputedStyle(document.body) : rootStyles;

  return {
    chart1: readCssVar(rootStyles, "--chart-1", FALLBACK_TOKENS.chart1),
    chart2: readCssVar(rootStyles, "--chart-2", FALLBACK_TOKENS.chart2),
    chart3: readCssVar(rootStyles, "--chart-3", FALLBACK_TOKENS.chart3),
    chart4: readCssVar(rootStyles, "--chart-4", FALLBACK_TOKENS.chart4),
    chart5: readCssVar(rootStyles, "--chart-5", FALLBACK_TOKENS.chart5),
    person1: readCssVar(rootStyles, "--chart-person-1", FALLBACK_TOKENS.person1),
    person2: readCssVar(rootStyles, "--chart-person-2", FALLBACK_TOKENS.person2),
    person3: readCssVar(rootStyles, "--chart-person-3", FALLBACK_TOKENS.person3),
    person4: readCssVar(rootStyles, "--chart-person-4", FALLBACK_TOKENS.person4),
    person5: readCssVar(rootStyles, "--chart-person-5", FALLBACK_TOKENS.person5),
    neutral: readCssVar(rootStyles, "--chart-neutral", FALLBACK_TOKENS.neutral),
    track: readCssVar(rootStyles, "--chart-track", FALLBACK_TOKENS.track),
    grid: readCssVar(rootStyles, "--chart-grid", FALLBACK_TOKENS.grid),
    axisText: readCssVar(rootStyles, "--chart-axis-text", FALLBACK_TOKENS.axisText),
    valueText: readCssVar(rootStyles, "--chart-value-text", FALLBACK_TOKENS.valueText),
    surface: readCssVar(rootStyles, "--chart-surface", FALLBACK_TOKENS.surface),
    owed: readCssVar(rootStyles, "--status-owed", FALLBACK_TOKENS.owed),
    owe: readCssVar(rootStyles, "--status-owe", FALLBACK_TOKENS.owe),
    tooltipBg: readCssVar(rootStyles, "--chart-tooltip-bg", FALLBACK_TOKENS.tooltipBg),
    tooltipText: readCssVar(rootStyles, "--chart-tooltip-text", FALLBACK_TOKENS.tooltipText),
    tooltipBorder: readCssVar(rootStyles, "--chart-tooltip-border", FALLBACK_TOKENS.tooltipBorder),
    tooltipPositive: readCssVar(
      rootStyles,
      "--chart-tooltip-positive",
      FALLBACK_TOKENS.tooltipPositive
    ),
    tooltipNegative: readCssVar(
      rootStyles,
      "--chart-tooltip-negative",
      FALLBACK_TOKENS.tooltipNegative
    ),
    fontFamily: bodyStyles.fontFamily || FALLBACK_TOKENS.fontFamily
  };
}

/**
 * Builds shared ECharts option defaults (palette, typography, tooltip, grid, axes, emphasis)
 * from normalized CSS variable tokens.
 */
export function buildEChartsBaseTheme(tokens = getEChartsTokens()) {
  return {
    color: [
      tokens.chart1,
      tokens.chart2,
      tokens.chart3,
      tokens.chart4,
      tokens.chart5
    ],
    tokens,
    baseOption: {
      color: [
        tokens.chart1,
        tokens.chart2,
        tokens.chart3,
        tokens.chart4,
        tokens.chart5
      ],
      textStyle: {
        fontFamily: tokens.fontFamily,
        color: tokens.axisText,
        fontSize: 11
      },
      tooltip: {
        confine: true,
        backgroundColor: tokens.tooltipBg,
        borderColor: tokens.tooltipBorder,
        borderWidth: 1,
        padding: [8, 10],
        textStyle: {
          color: tokens.tooltipText,
          fontFamily: tokens.fontFamily,
          fontSize: 12
        },
        extraCssText:
          "border-radius: 10px; box-shadow: 0 8px 24px rgba(15, 32, 24, 0.18); font-variant-numeric: tabular-nums;"
      },
      grid: {
        containLabel: true,
        top: 12,
        right: 12,
        bottom: 8,
        left: 8
      },
      legend: {
        textStyle: {
          color: tokens.axisText,
          fontFamily: tokens.fontFamily,
          fontSize: 11
        }
      },
      emphasis: {
        focus: "none"
      },
      axisDefaults: {
        axisLabel: {
          color: tokens.axisText,
          fontFamily: tokens.fontFamily,
          fontSize: 11
        },
        splitLine: {
          lineStyle: {
            color: tokens.grid,
            width: 1
          }
        },
        axisLine: {
          lineStyle: {
            color: tokens.grid
          }
        }
      }
    }
  };
}

/**
 * Subscribes to theme attribute changes (`class`, `data-theme`, `style`) on `<html>`
 * so mounted ECharts instances can re-read CSS variables automatically.
 */
export function subscribeThemeChange(onChange) {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
    return () => {};
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        onChange();
        break;
      }
    }
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"]
  });

  return () => observer.disconnect();
}
