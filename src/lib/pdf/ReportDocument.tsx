/**
 * Renders a markdown report (with ```chart blocks) as an APA-styled PDF:
 * Times 12 pt, numbered figures and tables with italic titles, parenthetical in-text
 * citations for linked sources, and a References page with hanging indents.
 */
import { Document, Page, Text, View, Link, StyleSheet, Svg, Line, Polyline, Circle, Rect, G, Font } from "@react-pdf/renderer";

// No automatic hyphenation: it breaks URLs and citations mid-word.
Font.registerHyphenationCallback((word) => [word]);
import { marked, type Token, type Tokens } from "marked";
import type { ReactElement, ReactNode } from "react";
import { apaInText, apaReference, sortKey, unknownRef, type CitationRegistry, type Ref } from "../citations";
import type { ChartSpec } from "../chart-spec";

const SLOTS = ["#257de0", "#f47230", "#00b894", "#f2a600"];

const s = StyleSheet.create({
  page: { paddingTop: 72, paddingBottom: 72, paddingHorizontal: 72, fontFamily: "Times-Roman", fontSize: 12, lineHeight: 1.5, color: "#111" },
  header: { position: "absolute", top: 36, left: 72, right: 72, flexDirection: "row", justifyContent: "space-between", fontSize: 9, color: "#555" },
  title: { fontFamily: "Times-Bold", fontSize: 16, textAlign: "center", marginBottom: 4 },
  subtitle: { textAlign: "center", fontSize: 11, color: "#444", marginBottom: 2 },
  h1: { fontFamily: "Times-Bold", textAlign: "center", marginTop: 14, marginBottom: 6 },
  h2: { fontFamily: "Times-Bold", marginTop: 12, marginBottom: 4 },
  h3: { fontFamily: "Times-BoldItalic", marginTop: 10, marginBottom: 3 },
  p: { marginBottom: 8 },
  bold: { fontFamily: "Times-Bold" },
  italic: { fontFamily: "Times-Italic" },
  link: { color: "#1b4fa0", textDecoration: "none" },
  li: { flexDirection: "row", marginBottom: 3 },
  bullet: { width: 14 },
  label: { fontFamily: "Times-Bold", marginTop: 10 },
  caption: { fontFamily: "Times-Italic", marginBottom: 4 },
  table: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#111", marginBottom: 10, fontSize: 10, lineHeight: 1.3 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#ccc" },
  th: { flex: 1, paddingVertical: 3, paddingRight: 6, fontFamily: "Times-Bold" },
  td: { flex: 1, paddingVertical: 3, paddingRight: 6 },
  ref: { paddingLeft: 36, textIndent: -36, marginBottom: 6 },
  footer: { position: "absolute", bottom: 36, left: 72, right: 72, fontSize: 9, color: "#555", textAlign: "center" },
  disclaimer: { fontSize: 9, color: "#555", marginTop: 14, lineHeight: 1.3 },
});


export interface ReportInput {
  title: string;
  subtitle?: string;
  markdown: string;
  registry: CitationRegistry;
  generatedAt?: Date;
}

export function ReportDocument({ title, subtitle, markdown, registry, generatedAt = new Date() }: ReportInput) {
  const cited = new Map<string, Ref>();
  const counters = { figure: 0, table: 0 };
  const ctx: Ctx = { registry, cited, counters };
  const tokens = marked.lexer(stripLeadingTitle(markdown, title));
  const body = tokens.map((t, i) => {
    const caption = tableCaption(t);
    if (caption && tokens.slice(i + 1).find((x) => x.type !== "space")?.type === "table") return null;
    const prev = tokens.slice(0, i).reverse().find((x) => x.type !== "space");
    return block(t, i, { ...ctx, caption: prev ? tableCaption(prev) : null });
  });
  const date = (r: Ref) => (r.kind === "report" ? r.published ?? "" : "");
  const refs = [...cited.values()].sort(
    (a, b) => sortKey(a).localeCompare(sortKey(b)) || date(a).localeCompare(date(b)) || a.url.localeCompare(b.url),
  );
  const dateStr = generatedAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <Document title={title} author="Pretrial Atlas" creator="Pretrial Atlas">
      <Page size="LETTER" style={s.page} wrap>
        <View style={s.header} fixed>
          <Text>{title.toUpperCase().slice(0, 60)}</Text>
          <Text render={({ pageNumber }) => String(pageNumber)} />
        </View>
        <Text style={s.title}>{title}</Text>
        {subtitle && <Text style={s.subtitle}>{subtitle}</Text>}
        <Text style={[s.subtitle, { marginBottom: 18 }]}>Pretrial Atlas · {dateStr}</Text>
        {body}
        <Text style={s.disclaimer}>
          This report provides legal information and public court data, not legal advice. Figures are reproduced from
          the official publications listed in the References; confirm current law before relying on it.
        </Text>
        {refs.length > 0 && (
          <View break>
            <Text style={s.h1}>References</Text>
            {refs.map((r) => (
              <Text key={r.url} style={s.ref}>
                {joinPunctuation(apaReference(r, generatedAt)).map((seg, i) =>
                  seg.italic ? (
                    <Text key={i} style={s.italic}>
                      {seg.text}
                    </Text>
                  ) : (
                    <Text key={i}>{seg.text}</Text>
                  ),
                )}
              </Text>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
}

interface Ctx {
  caption?: string | null;
  registry: CitationRegistry;
  cited: Map<string, Ref>;
  counters: { figure: number; table: number };
}

/** A paragraph like "*Table: Title*" captions the table after it (APA table title). */
function tableCaption(t: Token) {
  if (t.type !== "paragraph") return null;
  const m = (t as Tokens.Paragraph).text.match(/^\*Table:\s*(.+)\*$/);
  return m ? m[1] : null;
}

/** Drops a leading "# Title" that repeats the report title. */
function stripLeadingTitle(md: string, title: string) {
  const m = md.match(/^\s*#\s+(.+)\n/);
  return m && m[1].trim().toLowerCase() === title.trim().toLowerCase() ? md.slice(m[0].length) : md;
}

function cite(href: string, text: string, ctx: Ctx) {
  const known = ctx.registry[href];
  if (!known && !/^https?:/i.test(href)) return null;
  const ref = known ?? unknownRef(href, text);
  ctx.cited.set(href, ref);
  return apaInText(ref);
}

function inline(tokens: Token[] | undefined, ctx: Ctx): ReactElement[] {
  return (tokens ?? []).map((t, i) => {
    switch (t.type) {
      case "strong":
        return <Text key={i} style={s.bold}>{inline((t as Tokens.Strong).tokens, ctx)}</Text>;
      case "em":
        return <Text key={i} style={s.italic}>{inline((t as Tokens.Em).tokens, ctx)}</Text>;
      case "link": {
        const l = t as Tokens.Link;
        const inText = cite(l.href, l.text, ctx);
        const label = l.text === l.href ? "" : l.text;
        return (
          <Text key={i}>
            {label && !/^https?:/i.test(l.href) && <Text>{inline(l.tokens, ctx)}</Text>}
            {label && /^https?:/i.test(l.href) && (
              <Link src={l.href} style={s.link}>
                <Text>{inline(l.tokens, ctx)}</Text>
              </Link>
            )}
            {inText ? `${label ? " " : ""}${inText}` : label ? "" : l.href}
          </Text>
        );
      }
      case "codespan":
        return <Text key={i}>{decode((t as Tokens.Codespan).text)}</Text>;
      case "br":
        return <Text key={i}>{"\n"}</Text>;
      case "del":
        return <Text key={i}>{inline((t as Tokens.Del).tokens, ctx)}</Text>;
      case "text": {
        const tt = t as Tokens.Text;
        return <Text key={i}>{tt.tokens ? inline(tt.tokens, ctx) : decode(tt.text)}</Text>;
      }
      default:
        return <Text key={i}>{decode("text" in t ? String(t.text) : t.raw)}</Text>;
    }
  });
}

function block(t: Token, key: number, ctx: Ctx): ReactNode {
  switch (t.type) {
    case "heading": {
      const h = t as Tokens.Heading;
      const style = h.depth <= 1 ? s.h1 : h.depth === 2 ? s.h2 : s.h3;
      return <Text key={key} style={style} minPresenceAhead={140}>{inline(h.tokens, ctx)}</Text>;
    }
    case "paragraph":
      return <Text key={key} style={s.p}>{inline((t as Tokens.Paragraph).tokens, ctx)}</Text>;
    case "list": {
      const l = t as Tokens.List;
      return (
        <View key={key} style={{ marginBottom: 8 }}>
          {l.items.map((item, i) => (
            <View key={i} style={s.li} wrap={false}>
              <Text style={s.bullet}>{l.ordered ? `${Number(l.start || 1) + i}.` : "•"}</Text>
              <Text style={{ flex: 1 }}>
                {item.tokens.flatMap((it, j) =>
                  it.type === "text" || it.type === "paragraph"
                    ? inline((it as Tokens.Text).tokens ?? [it], ctx)
                    : [<Text key={`n${j}`}>{decode("text" in it ? String(it.text) : "")}</Text>],
                )}
              </Text>
            </View>
          ))}
        </View>
      );
    }
    case "table": {
      const tb = t as Tokens.Table;
      const n = ++ctx.counters.table;
      return (
        <View key={key} wrap={false}>
          <Text style={s.label}>Table {n}</Text>
          {ctx.caption && <Text style={s.caption}>{ctx.caption}</Text>}
          <View style={s.table}>
            <View style={[s.tr, { borderColor: "#111" }]}>
              {tb.header.map((c, i) => (
                <Text key={i} style={s.th}>{inline(c.tokens, ctx)}</Text>
              ))}
            </View>
            {tb.rows.map((r, i) => (
              <View key={i} style={s.tr}>
                {r.map((c, j) => (
                  <Text key={j} style={s.td}>{inline(c.tokens, ctx)}</Text>
                ))}
              </View>
            ))}
          </View>
        </View>
      );
    }
    case "code": {
      const c = t as Tokens.Code;
      if (c.lang === "chart") {
        try {
          const spec = JSON.parse(c.text) as ChartSpec;
          return <Figure key={key} spec={spec} n={++ctx.counters.figure} />;
        } catch {
          return null;
        }
      }
      return <Text key={key} style={[s.p, { fontFamily: "Courier", fontSize: 9 }]}>{c.text}</Text>;
    }
    case "blockquote":
      return (
        <View key={key} style={{ paddingLeft: 18, marginBottom: 8 }}>
          {(t as Tokens.Blockquote).tokens.map((x, i) => block(x, i, ctx))}
        </View>
      );
    case "hr":
    case "space":
      return null;
    default:
      return "text" in t ? <Text key={key} style={s.p}>{decode(String(t.text))}</Text> : null;
  }
}

// ---------- Charts drawn with PDF vector primitives ----------

const W = 450;
const H = 200;
const PAD = { l: 52, r: 12, t: 10, b: 26 };

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) return [min];
  const step0 = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= step0) ?? step0;
  const ticks: number[] = [];
  const top = Math.ceil(max / step) * step;
  for (let v = Math.floor(min / step) * step; v <= top + step * 0.001; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

function Figure({ spec, n }: { spec: ChartSpec; n: number }) {
  const series = spec.series.slice(0, SLOTS.length);
  const firstSeen = [...new Set(series.flatMap((se) => se.points.map((p) => String(p.x))))];
  // Time axes sort chronologically; categories keep the order given (e.g. largest group first).
  const xs = firstSeen.every((x) => /^\d{4}/.test(x)) ? [...firstSeen].sort() : firstSeen;
  const ys = series.flatMap((se) => se.points.map((p) => p.y));
  const lo = Math.min(0, ...ys);
  const ticks = niceTicks(lo, Math.max(...ys));
  const yMax = ticks[ticks.length - 1] || 1;
  const yMin = Math.min(lo, ticks[0]);
  const pw = W - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  const numericX = xs.every((x) => /^\d{4}$/.test(x));
  const xNums = xs.map(Number);
  const yearScale = spec.type === "line" && numericX;
  const markers = yearScale ? spec.markers ?? [] : [];
  const [a, b] = [
    Math.min(...xNums, ...markers.map((m) => Math.floor(m.x))),
    Math.max(...xNums, ...markers.map((m) => Math.ceil(m.x))),
  ];
  const yearPos = (v: number) => PAD.l + 8 + ((pw - 16) * (v - a)) / (b - a || 1);
  const xPos = (x: string) => {
    if (!yearScale || a === b) return PAD.l + (pw * (xs.indexOf(x) + 0.5)) / xs.length;
    return yearPos(Number(x));
  };
  const yPos = (y: number) => PAD.t + ph - (ph * (y - yMin)) / (yMax - yMin);
  const pct = spec.unit.includes("%");
  const fmt = (v: number) => (pct ? `${v}%` : v >= 10000 ? `${Math.round(v / 1000)}k` : v.toLocaleString());
  const slot = pw / xs.length;
  const barW = Math.min(28, (slot * 0.7) / series.length);

  return (
    <View wrap={false} style={{ marginBottom: 10 }}>
      <Text style={s.label}>Figure {n}</Text>
      <Text style={s.caption}>{spec.title}</Text>
      <Svg width={W} height={H}>
        {ticks.map((tk) => (
          <G key={tk}>
            <Line x1={PAD.l} x2={W - PAD.r} y1={yPos(tk)} y2={yPos(tk)} stroke="#e2e2e2" strokeWidth={0.5} />
            <Text x={PAD.l - 6} y={yPos(tk) + 3} style={{ fontSize: 8, fill: "#555" }} textAnchor="end">
              {fmt(tk)}
            </Text>
          </G>
        ))}
        <Line x1={PAD.l} x2={W - PAD.r} y1={yPos(yMin)} y2={yPos(yMin)} stroke="#888" strokeWidth={0.75} />
        {markers.map((m, i) => (
          <G key={`m${i}`}>
            <Line x1={yearPos(m.x)} x2={yearPos(m.x)} y1={PAD.t + 6} y2={yPos(yMin)} stroke="#6b6b6b" strokeWidth={0.75} strokeDasharray="3 2" />
            <Circle cx={yearPos(m.x)} cy={PAD.t + 1} r={5} fill="#fff" stroke="#6b6b6b" strokeWidth={0.75} />
            <Text x={yearPos(m.x)} y={PAD.t + 3.5} style={{ fontSize: 7, fill: "#191919" }} textAnchor="middle">
              {String(i + 1)}
            </Text>
          </G>
        ))}
        {xs.map((x) => (
          <Text key={x} x={xPos(x)} y={H - 8} style={{ fontSize: 8, fill: "#555" }} textAnchor="middle">
            {x}
          </Text>
        ))}
        {series.map((se, si) =>
          spec.type === "bar" ? (
            <G key={se.name}>
              {se.points.map((p) => {
                const cx = xPos(String(p.x)) - (barW * series.length) / 2 + si * barW;
                const y = yPos(p.y);
                return <Rect key={String(p.x)} x={cx + 1} y={y} width={barW - 2} height={yPos(yMin) - y} fill={SLOTS[si]} />;
              })}
            </G>
          ) : (
            <G key={se.name}>
              <Polyline
                points={[...se.points]
                  .sort((a, b) => String(a.x).localeCompare(String(b.x)))
                  .map((p) => `${xPos(String(p.x))},${yPos(p.y)}`)
                  .join(" ")}
                stroke={SLOTS[si]}
                strokeWidth={1.5}
                fill="none"
              />
              {se.points.map((p) => (
                <Circle key={String(p.x)} cx={xPos(String(p.x))} cy={yPos(p.y)} r={2.5} fill={SLOTS[si]} stroke="#fff" strokeWidth={1} />
              ))}
            </G>
          ),
        )}
      </Svg>
      {series.length > 1 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 2 }}>
          {series.map((se, i) => (
            <View key={se.name} style={{ flexDirection: "row", alignItems: "center", marginRight: 12 }}>
              <View style={{ width: 8, height: 8, backgroundColor: SLOTS[i], marginRight: 4 }} />
              <Text style={{ fontSize: 9 }}>{se.name}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={{ fontSize: 10, marginTop: 4 }}>
        <Text style={s.italic}>Note.</Text> Values in {spec.unit}.
        {markers.length
          ? ` Dashed lines mark reforms taking effect: ${markers.map((m, i) => `(${i + 1}) ${m.label}`).join("; ")}.`
          : ""}
        {spec.source ? ` ${spec.source}` : " Sources are listed with the table that follows and in the References."}
      </Text>
    </View>
  );
}

/**
 * The PDF engine treats "Title" + "." in two styled runs as one word and hyphenates
 * between them when the line wraps. Moving punctuation that touches a run onto it avoids that.
 */
function joinPunctuation(segs: { text: string; italic?: boolean }[]) {
  const out = segs.map((x) => ({ ...x }));
  for (let i = 0; i < out.length - 1; i++) {
    const m = out[i + 1].text.match(/^[^\s]+/);
    if (m && !/\s$/.test(out[i].text)) {
      out[i].text += m[0];
      out[i + 1].text = out[i + 1].text.slice(m[0].length);
    }
  }
  return out.filter((x) => x.text);
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
