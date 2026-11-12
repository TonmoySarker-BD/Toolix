"use client";

import React, { useId, useMemo, useRef, useState } from "react";

export interface AreaSeriesConfig<T> {
  key: keyof T & string;
  label: string;
  color: string;
  fillOpacityTop?: number;
  fillOpacityBottom?: number;
}

interface SmoothAreaChartProps<T extends Record<string, unknown>> {
  data: T[];
  xKey: keyof T & string;
  series: AreaSeriesConfig<T>[];
  height?: number;
  formatXLabel?: (raw: string) => string;
  formatTooltipTitle?: (raw: string) => string;
}

interface Point {
  x: number;
  y: number;
}

// Fritsch-Carlson monotone cubic Hermite spline (identical to d3.curveMonotoneX — smooth & never overshoots below 0)
function buildMonotoneCubicLinePath(pts: Point[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(
      2
    )} ${pts[1].y.toFixed(2)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const deltaX = pts[i + 1].x - pts[i].x || 1;
    const deltaY = pts[i + 1].y - pts[i].y;
    dx.push(deltaX);
    dy.push(deltaY);
    m.push(deltaY / deltaX);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const alpha = tangents[i] / m[i];
      const beta = tangents[i + 1] / m[i];
      const s = alpha * alpha + beta * beta;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        tangents[i] = tau * alpha * m[i];
        tangents[i + 1] = tau * beta * m[i];
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = pts[i].x + h;
    const cp1y = pts[i].y + tangents[i] * h;
    const cp2x = pts[i + 1].x - h;
    const cp2y = pts[i + 1].y - tangents[i + 1] * h;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(
      2
    )} ${cp2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(
      2
    )}`;
  }

  return d;
}

function computeNiceYTicks(maxVal: number, tickCount = 4): {
  yMax: number;
  ticks: number[];
} {
  if (maxVal <= 0) {
    return { yMax: 4, ticks: [0, 1, 2, 3, 4] };
  }
  const roughStep = maxVal / tickCount;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const residual = roughStep / mag;

  let niceFraction = 1;
  if (residual > 5) niceFraction = 10;
  else if (residual > 2) niceFraction = 5;
  else if (residual > 1) niceFraction = 2;

  const step = Math.max(1, Math.ceil(niceFraction * mag));
  const yMax = Math.max(step * tickCount, Math.ceil(maxVal / step) * step);
  const count = Math.round(yMax / step);
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    ticks.push(i * step);
  }
  return { yMax, ticks };
}

function defaultDateShort(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const dt = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function SmoothAreaChart<T extends Record<string, unknown>>({
  data,
  xKey,
  series,
  height = 250,
  formatXLabel = defaultDateShort,
  formatTooltipTitle = (s) => s,
}: SmoothAreaChartProps<T>) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const viewWidth = 680;
  const viewHeight = height;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 30;

  const plotW = viewWidth - padLeft - padRight;
  const plotH = viewHeight - padTop - padBottom;
  const baselineY = padTop + plotH;

  const { yMax, yTicks, seriesGeometries, xCoords } = useMemo(() => {
    let rawMax = 0;
    for (const row of data) {
      for (const s of series) {
        const v = Number(row[s.key] ?? 0);
        if (v > rawMax) rawMax = v;
      }
    }

    const { yMax: computedMax, ticks } = computeNiceYTicks(rawMax, 4);
    const n = data.length;

    const xs = data.map((_, idx) =>
      n <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (n - 1)) * plotW
    );

    const geoms = series.map((s) => {
      const pts: Point[] = data.map((row, idx) => {
        const val = Math.max(0, Number(row[s.key] ?? 0));
        const y = padTop + plotH - (val / computedMax) * plotH;
        return { x: xs[idx], y };
      });

      const linePath = buildMonotoneCubicLinePath(pts);
      const areaPath =
        pts.length > 1
          ? `${linePath} L ${pts[pts.length - 1].x.toFixed(
              2
            )} ${baselineY.toFixed(2)} L ${pts[0].x.toFixed(
              2
            )} ${baselineY.toFixed(2)} Z`
          : "";

      return {
        config: s,
        points: pts,
        linePath,
        areaPath,
      };
    });

    return {
      yMax: computedMax,
      yTicks: ticks,
      seriesGeometries: geoms,
      xCoords: xs,
    };
  }, [data, series, padLeft, padTop, plotW, plotH, baselineY]);

  // Pick evenly spaced X-axis label indices so labels never overlap on 30D / 90D windows
  const visibleXIndices = useMemo(() => {
    const n = data.length;
    if (n <= 8) return data.map((_, i) => i);
    const maxLabels = 7;
    const step = Math.ceil((n - 1) / (maxLabels - 1));
    const indices: number[] = [];
    for (let i = 0; i < n; i += step) {
      indices.push(i);
    }
    if (indices[indices.length - 1] !== n - 1) {
      indices.push(n - 1);
    }
    return indices;
  }, [data]);

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!data.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * viewWidth;
    let closest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < xCoords.length; i++) {
      const dist = Math.abs(xCoords[i] - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  if (!data.length) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center text-xs text-slate-500"
      >
        No timeline data available.
      </div>
    );
  }

  const activeRow = hoverIdx !== null ? data[hoverIdx] : null;
  const activeX = hoverIdx !== null ? xCoords[hoverIdx] : null;
  const activeLeftPct =
    activeX !== null ? (activeX / viewWidth) * 100 : 50;

  return (
    <div ref={containerRef} className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="h-auto w-full overflow-visible"
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          {seriesGeometries.map(({ config }) => (
            <linearGradient
              key={config.key}
              id={`grad-${uid}-${config.key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={config.color}
                stopOpacity={config.fillOpacityTop ?? 0.36}
              />
              <stop
                offset="100%"
                stopColor={config.color}
                stopOpacity={config.fillOpacityBottom ?? 0.02}
              />
            </linearGradient>
          ))}
        </defs>

        {/* Horizontal Dashed Grid Lines + Y-Axis Ticks */}
        {yTicks.map((tickVal) => {
          const y = padTop + plotH - (tickVal / yMax) * plotH;
          return (
            <g key={`ytick-${tickVal}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={padLeft + plotW}
                y2={y}
                stroke="rgba(148, 163, 184, 0.14)"
                strokeDasharray={tickVal === 0 ? undefined : "3 3"}
                strokeWidth={1}
              />
              {/* Small Y-axis tick mark */}
              <line
                x1={padLeft - 4}
                y1={y}
                x2={padLeft}
                y2={y}
                stroke="rgba(148, 163, 184, 0.35)"
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {/* Vertical Dashed Grid Lines + X-Axis Ticks */}
        {visibleXIndices.map((idx) => {
          const x = xCoords[idx];
          const rawLabel = String(data[idx][xKey] ?? "");
          return (
            <g key={`xtick-${idx}`}>
              <line
                x1={x}
                y1={padTop}
                x2={x}
                y2={baselineY}
                stroke="rgba(148, 163, 184, 0.1)"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <line
                x1={x}
                y1={baselineY}
                x2={x}
                y2={baselineY + 4}
                stroke="rgba(148, 163, 184, 0.35)"
                strokeWidth={1}
              />
              <text
                x={x}
                y={baselineY + 17}
                textAnchor={
                  idx === 0
                    ? "start"
                    : idx === data.length - 1
                    ? "end"
                    : "middle"
                }
                className="fill-slate-400 font-mono text-[10px]"
              >
                {formatXLabel(rawLabel)}
              </text>
            </g>
          );
        })}

        {/* Left Y-Axis Spine & Bottom X-Axis Spine */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={baselineY}
          stroke="rgba(148, 163, 184, 0.3)"
          strokeWidth={1}
        />
        <line
          x1={padLeft}
          y1={baselineY}
          x2={padLeft + plotW}
          y2={baselineY}
          stroke="rgba(148, 163, 184, 0.3)"
          strokeWidth={1}
        />

        {/* Smooth Gradient Area Fills */}
        {seriesGeometries.map(({ config, areaPath }) =>
          areaPath ? (
            <path
              key={`area-${config.key}`}
              d={areaPath}
              fill={`url(#grad-${uid}-${config.key})`}
            />
          ) : null
        )}

        {/* Smooth Monotone Spline Strokes */}
        {seriesGeometries.map(({ config, linePath }) => (
          <path
            key={`line-${config.key}`}
            d={linePath}
            fill="none"
            stroke={config.color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Interactive Hover Crosshair + Active Curve Dots */}
        {hoverIdx !== null && activeX !== null && (
          <g>
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={baselineY}
              stroke="rgba(226, 232, 240, 0.35)"
              strokeWidth={1}
            />
            {seriesGeometries.map(({ config, points }) => {
              const pt = points[hoverIdx];
              if (!pt) return null;
              return (
                <g key={`dot-${config.key}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={6}
                    fill={config.color}
                    fillOpacity={0.22}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={3.8}
                    fill={config.color}
                    stroke="#0c0e16"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {/* Floating Tooltip Card (Matches Reference Simple Area Chart Style) */}
      {hoverIdx !== null && activeRow && (
        <div
          style={{
            left: `${Math.min(82, Math.max(12, activeLeftPct))}%`,
            top: "18%",
          }}
          className="pointer-events-none absolute z-20 min-w-[132px] -translate-x-1/2 rounded-lg border border-white/15 bg-[#08090e]/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-md"
        >
          <p className="border-b border-white/[0.08] pb-1 font-mono text-[11px] font-semibold text-white">
            {formatTooltipTitle(String(activeRow[xKey] ?? ""))}
          </p>
          <div className="mt-1.5 space-y-1">
            {series.map((s) => (
              <div
                key={s.key}
                className="flex items-center justify-between gap-3 font-mono text-[11px]"
              >
                <span
                  style={{ color: s.color }}
                  className="inline-flex items-center gap-1.5 font-medium"
                >
                  <span
                    style={{ backgroundColor: s.color }}
                    className="h-2 w-2 rounded-full"
                  />
                  {s.label} :
                </span>
                <strong style={{ color: s.color }} className="font-semibold">
                  {Number(activeRow[s.key] ?? 0).toLocaleString()}
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
