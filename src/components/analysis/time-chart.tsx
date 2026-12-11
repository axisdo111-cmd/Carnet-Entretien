/**
 * Graphique mensuel en SVG : barres (empilées si plusieurs séries) ou courbes, sur un seul axe.
 *
 * Règles de lecture : graduations rondes, grille discrète, barres fines arrondies en haut,
 * 2 px de séparation entre segments empilés, courbes interrompues les mois sans donnée.
 * Toucher un mois affiche sa valeur au-dessus du graphique ; au-delà de la largeur de
 * l'écran, le graphique défile horizontalement et s'ouvre sur les mois les plus récents.
 */
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Fonts, Paper } from '@/constants/theme';

/** Encres des séries (validées : contraste ≥ 3:1 sur le papier, distinctes pour les daltoniens). */
export const SERIES_COLORS = ['#2F5EA3', '#B0681A'] as const;

/** Mois abrégés, pour l'axe horizontal. */
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** Mois en toutes lettres, pour la lecture d'une valeur. */
const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/**
 * Mois lisible.
 *
 * @example monthLabel('2026-05') → « mai 2026 »
 */
export function monthLabel(m: string): string {
  const [y, mo] = m.split('-').map(Number);
  return `${MONTHS_LONG[mo - 1]} ${y}`;
}

/** Largeur de la colonne des graduations verticales. */
const AXIS_W = 46;
/** Hauteur réservée aux libellés des mois. */
const X_AXIS_H = 30;
/** Séparation entre deux segments empilés. */
const GAP = 2;

/**
 * Graduations « rondes » (pas de 1, 2, 2,5 ou 5 × 10ⁿ) couvrant l'intervalle demandé.
 *
 * @param count Nombre approximatif d'intervalles souhaité.
 */
function niceTicks(min: number, max: number, count = 4): number[] {
  if (max === min) max = min + 1;
  const raw = (max - min) / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw)!;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

/** Graduation compacte, sans unité (l'unité figure dans le titre) : 15 000 → « 15 k ». */
function axisLabel(v: number): string {
  if (Math.abs(v) >= 10000) return `${Math.round(v / 1000)} k`;
  if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1).replace('.', ',').replace(',0', '')} k`;
  return String(Math.round(v * 1000) / 1000).replace('.', ',');
}

/** Rectangle à coins arrondis en haut seulement (extrémité de la donnée), base droite sur l'axe. */
function topRoundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

/** Série affichée : son nom (légende, lecture) et sa couleur. */
export interface ChartSeries {
  name: string;
  color: string;
}

/**
 * Graphique d'une ou plusieurs séries mensuelles.
 *
 * @param months    Mois en abscisse (« aaaa-mm »), consécutifs.
 * @param values    `values[série][mois]` ; `null` = pas de donnée ce mois-là.
 * @param kind      `bar` (barres, empilées si plusieurs séries) ou `line` (courbes).
 * @param format    Mise en forme d'une valeur pour la lecture (« 118 € »).
 * @param zeroBased Axe partant de zéro (par défaut pour les barres ; les courbes zooment sur leurs valeurs).
 */
export function TimeChart({
  months,
  values,
  series,
  kind,
  format,
  height = 170,
  zeroBased = kind === 'bar',
}: {
  months: string[];
  /** values[série][mois] ; null = pas de donnée ce mois-là */
  values: (number | null)[][];
  series: ChartSeries[];
  kind: 'bar' | 'line';
  format: (v: number) => string;
  height?: number;
  zeroBased?: boolean;
}) {
  const [width, setWidth] = useState(0);
  // Sélection mémorisée par mois (et non par position) : un changement de période ne la décale pas.
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const n = months.length;
  const found = selectedMonth ? months.indexOf(selectedMonth) : -1;
  const selected = found >= 0 ? found : null;

  const { ticks, lo, hi } = useMemo(() => {
    let max = 0;
    let min = Infinity;
    for (let i = 0; i < n; i++) {
      if (kind === 'bar') {
        max = Math.max(max, values.reduce((s, sv) => s + (sv[i] ?? 0), 0));
        min = 0;
      } else {
        for (const sv of values) {
          const v = sv[i];
          if (v != null) {
            max = Math.max(max, v);
            min = Math.min(min, v);
          }
        }
      }
    }
    if (!Number.isFinite(min)) min = 0;
    if (zeroBased) min = 0;
    else {
      const pad = (max - min) * 0.1 || Math.abs(max) * 0.05 || 1;
      min = Math.max(0, min - pad);
      max = max + pad;
    }
    const t = niceTicks(min, max || 1);
    return { ticks: t, lo: t[0], hi: t[t.length - 1] };
  }, [values, n, kind, zeroBased]);

  const plotW = Math.max(0, width - AXIS_W);
  const minStep = kind === 'bar' ? 14 : 10;
  const step = n > 0 ? Math.max(plotW / n, minStep) : 0;
  const contentW = step * n;
  const plotH = height;
  const y = (v: number) => plotH - ((v - lo) / (hi - lo || 1)) * plotH;
  const labelEvery = Math.max(1, Math.ceil(46 / (step || 1)));
  const active = selected ?? lastWithData(values, n);

  /** Dessine les barres ; la série du haut de chaque pile reçoit les coins arrondis. */
  const bars = () => {
    const bw = Math.max(4, Math.min(28, step * 0.66));
    const out: React.ReactNode[] = [];
    for (let i = 0; i < n; i++) {
      const x = i * step + (step - bw) / 2;
      let base = lo;
      const dim = selected != null && selected !== i;
      const visible = values.map((sv) => Math.max(0, sv[i] ?? 0));
      const topIndex = visible.reduce((t, v, si) => (v > 0 ? si : t), -1);
      visible.forEach((v, si) => {
        if (v <= 0) return;
        const yTop = y(base + v);
        const yBottom = y(base) - (base > lo ? GAP : 0);
        const h = Math.max(1, yBottom - yTop);
        out.push(
          <Path
            key={`${i}-${si}`}
            d={si === topIndex ? topRoundedRect(x, yTop, bw, h, 4) : `M${x},${yTop} h${bw} v${h} h${-bw} Z`}
            fill={series[si].color}
            opacity={dim ? 0.4 : 1}
          />,
        );
        base += v;
      });
    }
    return out;
  };

  /** Dessine une courbe par série, avec des points si les mois sont peu nombreux. */
  const lines = () =>
    values.map((sv, si) => {
      let d = '';
      let pen = false;
      sv.forEach((v, i) => {
        if (v == null) {
          pen = false;
          return;
        }
        const px = i * step + step / 2;
        d += `${pen ? 'L' : 'M'}${px.toFixed(1)},${y(v).toFixed(1)} `;
        pen = true;
      });
      const dots = n <= 24;
      return (
        <View key={si} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={contentW} height={plotH}>
            <Path d={d} stroke={series[si].color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {sv.map((v, i) =>
              v == null || (!dots && i !== active) ? null : (
                <Circle
                  key={i}
                  cx={i * step + step / 2}
                  cy={y(v)}
                  r={i === active ? 5 : 3}
                  fill={series[si].color}
                  stroke={Paper.card}
                  strokeWidth={2}
                />
              ),
            )}
          </Svg>
        </View>
      );
    });

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {series.length > 1 ? (
        <View style={styles.legend}>
          {series.map((s) => (
            <View key={s.name} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: s.color }]} />
              <Text style={styles.legendText}>{s.name}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Readout months={months} values={values} series={series} index={active} format={format} stacked={kind === 'bar'} />

      {width > 0 && n > 0 ? (
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: AXIS_W, height: plotH + X_AXIS_H }}>
            {ticks.map((t) => (
              <Text key={t} style={[styles.axisText, { position: 'absolute', right: 6, top: y(t) - 7 }]} numberOfLines={1}>
                {axisLabel(t)}
              </Text>
            ))}
          </View>
          <ScrollView
            ref={scroll}
            horizontal
            showsHorizontalScrollIndicator={contentW > plotW}
            scrollEnabled={contentW > plotW}
            onContentSizeChange={() => requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }))}
            onLayout={() => requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }))}>
            <Pressable
              onPress={(e) => setSelectedMonth(months[Math.min(n - 1, Math.max(0, Math.floor(e.nativeEvent.locationX / step)))])}
              accessibilityRole="adjustable"
              accessibilityLabel="Graphique : touchez un mois pour afficher sa valeur">
              <View style={{ width: contentW, height: plotH }}>
                <Svg width={contentW} height={plotH} style={StyleSheet.absoluteFill}>
                  {ticks.map((t) => (
                    <Line key={t} x1={0} x2={contentW} y1={y(t)} y2={y(t)} stroke={t === lo ? Paper.border : Paper.rule} strokeWidth={t === lo ? 1.2 : 1} />
                  ))}
                  {kind === 'line' && active != null ? (
                    <Line x1={active * step + step / 2} x2={active * step + step / 2} y1={0} y2={plotH} stroke={Paper.border} strokeWidth={1} strokeDasharray="3 3" />
                  ) : null}
                  {kind === 'bar' ? bars() : null}
                </Svg>
                {kind === 'line' ? lines() : null}
              </View>
              <View style={{ width: contentW, height: X_AXIS_H }}>
                {months.map((m, i) => {
                  if (i % labelEvery !== 0 && i !== active) return null;
                  if (i !== active && active != null && Math.abs(i - active) * step < 50) return null;
                  const [yr, mo] = m.split('-');
                  const showYear = mo === '01' || i === 0 || i === active;
                  return (
                    <Text
                      key={m}
                      style={[
                        styles.axisText,
                        {
                          position: 'absolute',
                          left: Math.min(Math.max(0, i * step + step / 2 - 23), contentW - 46),
                          width: 46,
                          textAlign: 'center',
                          top: 4,
                        },
                        i === active && { color: Paper.text },
                      ]}>
                      {MONTHS[Number(mo) - 1]}
                      {showYear ? `\n${yr}` : ''}
                    </Text>
                  );
                })}
              </View>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Index du dernier mois ayant une valeur non nulle (sélection par défaut). */
function lastWithData(values: (number | null)[][], n: number): number | null {
  for (let i = n - 1; i >= 0; i--) if (values.some((sv) => sv[i] != null && sv[i] !== 0)) return i;
  return n > 0 ? n - 1 : null;
}

/** Valeur(s) du mois sélectionné, au-dessus du graphique. */
function Readout({
  months,
  values,
  series,
  index,
  format,
  stacked,
}: {
  months: string[];
  values: (number | null)[][];
  series: ChartSeries[];
  index: number | null;
  format: (v: number) => string;
  stacked: boolean;
}) {
  if (index == null) return null;
  const parts = series.map((s, si) => ({ s, v: values[si][index] }));
  const total = parts.reduce((t, p) => t + (p.v ?? 0), 0);
  return (
    <View style={styles.readout}>
      <Text style={styles.readoutMonth}>{monthLabel(months[index])}</Text>
      {series.length === 1 || !stacked ? (
        <Text style={styles.readoutValue}>{parts[0].v == null ? '—' : format(parts[0].v)}</Text>
      ) : (
        <Text style={styles.readoutValue}>
          {format(total)}
          <Text style={styles.readoutDetail}>
            {'  '}
            {parts.map((p) => `${p.s.name} ${format(p.v ?? 0)}`).join(' · ')}
          </Text>
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { fontFamily: Fonts.typewriter, fontSize: 12, color: Paper.text },
  axisText: { fontFamily: Fonts.typewriter, fontSize: 10, color: Paper.textSecondary },
  readout: { minHeight: 46, marginBottom: 6 },
  readoutMonth: { fontFamily: Fonts.typewriter, fontSize: 12, color: Paper.textSecondary },
  readoutValue: { fontFamily: Fonts.handBold, fontSize: 20, color: Paper.ink },
  readoutDetail: { fontFamily: Fonts.hand, fontSize: 14, color: Paper.textSecondary },
});
