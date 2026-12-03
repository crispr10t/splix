import * as echarts from "echarts/core";
import {
  BarChart,
  ChordChart,
  GaugeChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  PieChart,
  SankeyChart,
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
  HeatmapChart,
  SankeyChart,
  ChordChart,
  GraphChart
]);

export { echarts };
