import * as echarts from "echarts/core";
import {
  BarChart,
  GaugeChart,
  PieChart,
  RadarChart,
  TreemapChart
} from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

/**
 * Tree-shaken Apache ECharts registry.
 * Register additional chart series here as Groups 4-5 are added.
 */
echarts.use([
  CanvasRenderer,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  GaugeChart,
  BarChart,
  PieChart,
  TreemapChart,
  RadarChart
]);

export { echarts };
