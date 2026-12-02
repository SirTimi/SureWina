import { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text } from 'react-native';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useAuth } from './auth';
import { HomeScreen } from './screens/HomeScreen';
import { MoreScreen } from './screens/MoreScreen';
import { SellScreen } from './screens/SellScreen';
import { SalesScreen } from './screens/SalesScreen';
import { SignInScreen } from './screens/SignInScreen';
import { LoadingScreen, OfflineScreen } from './screens/StatusScreens';
import { colors } from './theme';

// Final tabs: Home, Sell, Pay out (B4), Sales. Wallet opens from the Home
// balance card (B3) and More moves to a Home header button when Pay out
// arrives. No placeholder tabs.
export type TabParams = {
  Home: undefined;
  Sell: undefined;
  Sales: undefined;
  More: undefined;
};

const Tab = createBottomTabNavigator<TabParams>();

function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  return <Text style={[styles.icon, focused && styles.iconFocused]}>{glyph}</Text>;
}

// On the terminal SureWina is the home screen: the Android back button on
// Home does nothing rather than leaving the app.
function StayOnHome({ children }: { children: React.ReactNode }) {
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => sub.remove();
    }, []),
  );
  return <>{children}</>;
}

function HomeTab() {
  return (
    <StayOnHome>
      <HomeScreen />
    </StayOnHome>
  );
}

function SignedInTabs() {
  // Sit above the terminal's own navigation buttons, not under them.
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: styles.label,
        tabBarStyle: [styles.bar, { height: 58 + insets.bottom, paddingBottom: 6 + insets.bottom }],
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeTab}
        options={{ tabBarIcon: ({ focused }) => <TabIcon glyph="⌂" focused={focused} /> }}
      />
      <Tab.Screen
        name="Sell"
        component={SellScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon glyph="◈" focused={focused} /> }}
      />
      <Tab.Screen
        name="Sales"
        component={SalesScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon glyph="≡" focused={focused} /> }}
      />
      <Tab.Screen
        name="More"
        component={MoreScreen}
        options={{ tabBarIcon: ({ focused }) => <TabIcon glyph="⋯" focused={focused} /> }}
      />
    </Tab.Navigator>
  );
}

// The logo stays on screen at least this long at start-up.
const MIN_SPLASH_MS = 2500;

export function AppNavigator() {
  const { status } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSplashDone(true);
      void SplashScreen.hideAsync();
    }, MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  // Same look as the native splash, so the hand-over is seamless.
  if (!splashDone || status === 'loading') return <LoadingScreen />;
  if (status === 'signed-out') return <SignInScreen />;
  if (status === 'offline') return <OfflineScreen />;
  return (
    <NavigationContainer>
      <SignedInTabs />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  bar: { paddingTop: 6, borderTopColor: colors.border },
  label: { fontSize: 12, fontWeight: '700' },
  icon: { fontSize: 22, color: colors.muted },
  iconFocused: { color: colors.blue },
});
