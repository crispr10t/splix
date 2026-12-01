import * as echarts from "echarts/core";
import {
  BarChart,
  GaugeChart,
  HeatmapChart,
  LineChart,
  PieChart,
  TreemapChart
} from "echarts/charts";
import {
  CalendarComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

/**
 * Tree-shaken Apache ECharts registry.
 * Register additional chart series here as Group 5 is added.
 */
echarts.use([
  CanvasRenderer,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  CalendarComponent,
  VisualMapComponent,
  MarkLineComponent,
  GaugeChart,
  BarChart,
  PieChart,
  TreemapChart,
  LineChart,
  HeatmapChart
]);

export { echarts };
