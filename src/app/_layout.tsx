/**
 * Mise en page racine : gestes, polices, thème de navigation, base SQLite et pile d'écrans.
 *
 * L'écran de démarrage reste affiché jusqu'au chargement des polices et à l'ouverture
 * (et la migration) de la base.
 */
import { IMFellEnglish_400Regular, IMFellEnglish_400Regular_Italic } from '@expo-google-fonts/im-fell-english';
import { Kalam_300Light, Kalam_400Regular, Kalam_700Bold } from '@expo-google-fonts/kalam';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Loading } from '@/components/ui';
import { Fonts, Paper } from '@/constants/theme';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/schema';

// Garde l'écran de démarrage tant que l'application n'est pas prête.
SplashScreen.preventAutoHideAsync();

/** Masque l'écran de démarrage dès qu'il est rendu, c'est-à-dire une fois la base prête. */
function HideSplash() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  return null;
}

/** Couleurs « papier » appliquées aux en-têtes et fonds de navigation. */
const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Paper.background,
    card: Paper.header,
    text: Paper.text,
    primary: Paper.ink,
    border: Paper.border,
  },
};

/** Racine de l'application, chargée par Expo Router. */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    IMFellEnglish_400Regular,
    IMFellEnglish_400Regular_Italic,
    Kalam_300Light,
    Kalam_400Regular,
    Kalam_700Bold,
    SpecialElite_400Regular,
  });

  // L'écran de démarrage reste affiché tant que les polices ne sont pas prêtes
  // (en cas d'erreur, on continue avec les polices système).
  if (!fontsLoaded && !fontError) return null;

  // Racine des gestes (feuilletage du Rolodex) : elle doit envelopper toute l'application.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style="dark" />
        <Suspense fallback={<Loading />}>
          <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded} useSuspense>
            <HideSplash />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: Paper.header },
                headerTintColor: Paper.text,
                headerTitleStyle: { fontFamily: Fonts.title, fontSize: 24, color: Paper.text },
                headerShadowVisible: true,
                contentStyle: { backgroundColor: Paper.background },
              }}>
              <Stack.Screen name="index" options={{ title: "Carnet d'entretien" }} />
              <Stack.Screen name="vehicle/[id]" options={{ title: '' }} />
              <Stack.Screen name="vehicle-form" options={{ title: 'Véhicule', presentation: 'modal' }} />
              <Stack.Screen name="fuel-form" options={{ title: 'Plein', presentation: 'modal' }} />
              <Stack.Screen name="maintenance-form" options={{ title: 'Entretien', presentation: 'modal' }} />
              <Stack.Screen name="repair-form" options={{ title: 'Panne / réparation', presentation: 'modal' }} />
              <Stack.Screen name="import" options={{ title: 'Importer', presentation: 'modal' }} />
              <Stack.Screen name="analysis" options={{ title: 'Analyse' }} />
              <Stack.Screen name="fuel-list" options={{ title: 'Carburant' }} />
            </Stack>
          </SQLiteProvider>
        </Suspense>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
