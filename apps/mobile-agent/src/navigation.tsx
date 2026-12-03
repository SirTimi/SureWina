import { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useAuth } from './auth';
import { Icon, type IconName } from './icons';
import type { HomeStackParams } from './routes';
import { AddBankAccountScreen } from './screens/AddBankAccountScreen';
import { WalletScreen } from './screens/WalletScreen';
import { EarningsScreen } from './screens/EarningsScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { WithdrawScreen } from './screens/WithdrawScreen';
import { WithdrawalPinScreen } from './screens/WithdrawalPinScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MoreScreen } from './screens/MoreScreen';
import { PayoutScreen } from './screens/PayoutScreen';
import { SellScreen } from './screens/SellScreen';
import { SalesScreen } from './screens/SalesScreen';
import { SignInScreen } from './screens/SignInScreen';
import { LoadingScreen, OfflineScreen } from './screens/StatusScreens';
import { colors } from './theme';

// Four tabs: Home, Sell, Pay out, Account. Wallet opens from the Home
// balance card and the full sales history from "See all" on Home.
export type TabParams = {
  Home: undefined;
  Sell: undefined;
  Payout: undefined;
  Account: undefined;
};

const Tab = createBottomTabNavigator<TabParams>();
const HomeStack = createNativeStackNavigator<HomeStackParams>();

function tabIcon(active: IconName, idle: IconName) {
  return ({ focused, color }: { focused: boolean; color: string }) => (
    <Icon name={focused ? active : idle} size={26} color={color} />
  );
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

function HomeMain() {
  return (
    <StayOnHome>
      <HomeScreen />
    </StayOnHome>
  );
}

// Home and the screens that open from it. Android back walks back through
// them; only on Home itself does it do nothing.
function HomeTab() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <HomeStack.Screen name="HomeMain" component={HomeMain} />
      <HomeStack.Screen name="Wallet" component={WalletScreen} />
      <HomeStack.Screen name="Withdraw" component={WithdrawScreen} />
      <HomeStack.Screen name="AddBankAccount" component={AddBankAccountScreen} />
      <HomeStack.Screen name="WithdrawalPin" component={WithdrawalPinScreen} />
      <HomeStack.Screen name="Sales" component={SalesScreen} />
      <HomeStack.Screen name="Earnings" component={EarningsScreen} />
      <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
    </HomeStack.Navigator>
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
        options={{ tabBarIcon: tabIcon('home-variant', 'home-variant-outline') }}
      />
      <Tab.Screen
        name="Sell"
        component={SellScreen}
        options={{ tabBarIcon: tabIcon('ticket-confirmation', 'ticket-confirmation-outline') }}
      />
      <Tab.Screen
        name="Payout"
        component={PayoutScreen}
        options={{ title: 'Pay out', tabBarIcon: tabIcon('trophy', 'trophy-outline') }}
      />
      <Tab.Screen
        name="Account"
        component={MoreScreen}
        options={{ tabBarIcon: tabIcon('account-circle', 'account-circle-outline') }}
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
});
