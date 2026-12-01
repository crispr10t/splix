import { useEffect, useMemo, useRef, useState } from "react";
import { echarts } from "@/lib/echarts";
import {
  buildEChartsBaseTheme,
  getEChartsTokens,
  subscribeThemeChange
} from "@/lib/echartsTheme";

const mountedCharts = new Set();

function handleDocumentPointerDown(event) {
  for (const entry of mountedCharts) {
    if (entry.el && !entry.el.contains(event.target) && !entry.instance.isDisposed()) {
      entry.instance.dispatchAction({ type: "hideTip" });
    }
  }
}

function registerChartInstance(entry) {
  if (typeof document === "undefined") return;
  if (mountedCharts.size === 0) {
    document.addEventListener("pointerdown", handleDocumentPointerDown, true);
  }
  mountedCharts.add(entry);
}

function unregisterChartInstance(entry) {
  mountedCharts.delete(entry);
  if (typeof document !== "undefined" && mountedCharts.size === 0) {
    document.removeEventListener("pointerdown", handleDocumentPointerDown, true);
  }
}

function mergeTooltipOption(baseTooltip, optionTooltip) {
  if (optionTooltip === false) return false;
  return {
    ...baseTooltip,
    ...(optionTooltip && typeof optionTooltip === "object" ? optionTooltip : {}),
    confine: true,
    textStyle: {
      ...baseTooltip.textStyle,
      ...(optionTooltip?.textStyle || {})
    }
  };
}

/**
 * Responsive, StrictMode-safe Apache ECharts wrapper.
 * Automatically binds CSS-variable theming, ResizeObserver updates,
 * `confine: true` tooltips, outside-tap tooltip dismissal, and `touch-action: pan-y`.
 */
export function EChart({
  option,
  height = 240,
  className = "",
  style,
  onEvents,
  onChartReady,
  notMerge = false,
  lazyUpdate = true,
  ariaLabel
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const [themeVersion, setThemeVersion] = useState(0);

  useEffect(() => {
    return subscribeThemeChange(() => {
      setThemeVersion((v) => v + 1);
    });
  }, []);

  const theme = useMemo(() => {
    void themeVersion;
    return buildEChartsBaseTheme(getEChartsTokens());
  }, [themeVersion]);

  const resolvedOption = useMemo(() => {
    const raw = typeof option === "function" ? option(theme) : option;
    if (!raw) return null;

    const { baseOption } = theme;
    return {
      color: raw.color || baseOption.color,
      textStyle: {
        ...baseOption.textStyle,
        ...(raw.textStyle || {})
      },
      ...raw,
      tooltip: mergeTooltipOption(baseOption.tooltip, raw.tooltip)
    };
  }, [option, theme]);

  // Initialize ECharts instance on mount & clean up on unmount (StrictMode safe)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const instance = echarts.init(el, undefined, {
      renderer: "canvas",
      devicePixelRatio:
        typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 2
    });
    chartRef.current = instance;
    const registryEntry = { instance, el };
    registerChartInstance(registryEntry);
    onChartReady?.(instance);

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        if (!instance.isDisposed()) {
          instance.resize();
        }
      });
      resizeObserver.observe(el);
    }

    return () => {
      unregisterChartInstance(registryEntry);
      onChartReady?.(null);
      resizeObserver?.disconnect();
      if (!instance.isDisposed()) {
        instance.dispose();
      }
      chartRef.current = null;
    };
  }, []);

  // Sync option updates smoothly without tearing down the chart instance
  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || instance.isDisposed() || !resolvedOption) return;
    instance.setOption(resolvedOption, { notMerge, lazyUpdate });
  }, [resolvedOption, notMerge, lazyUpdate]);

  // Bind optional ECharts event handlers cleanly
  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || instance.isDisposed() || !onEvents) return undefined;

    const entries = Object.entries(onEvents).filter(
      ([, handler]) => typeof handler === "function"
    );
    for (const [eventName, handler] of entries) {
      instance.on(eventName, handler);
    }

    return () => {
      if (instance.isDisposed()) return;
      for (const [eventName, handler] of entries) {
        instance.off(eventName, handler);
      }
    };
  }, [onEvents]);

  const boxHeight = typeof height === "number" ? `${height}px` : height;

  return (
    <div
      ref={containerRef}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      className={`w-full min-w-0 overflow-hidden touch-pan-y select-none ${className}`.trim()}
      style={{
        height: boxHeight,
        touchAction: "pan-y",
        ...style
      }}
    />
  );
}
