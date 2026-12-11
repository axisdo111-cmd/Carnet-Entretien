/**
 * Fiche qui encadre un graphique de l'analyse : titre (ce que montre le graphique) et note facultative.
 */
import { type ReactNode } from 'react';
import { Text } from 'react-native';

import { Card, T } from '@/components/ui';
import { Fonts, Paper } from '@/constants/theme';

/**
 * @param title Ce que montre le graphique, unité comprise (« Dépenses par mois (€) »).
 * @param note  Précaution de lecture affichée sous le graphique (ex. méthode de calcul du CO₂).
 */
export function ChartCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card>
      <T style={{ fontFamily: Fonts.title, fontSize: 20 }}>{title}</T>
      {children}
      {note ? <Text style={{ fontFamily: Fonts.hand, fontSize: 13, color: Paper.textSecondary, marginTop: 4 }}>{note}</Text> : null}
    </Card>
  );
}
