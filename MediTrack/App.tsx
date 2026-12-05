/**
 * MediTrack - AI-Based Medication Monitoring
 * Main Application Entry with Navigation and Auth
 */

import 'react-native-url-polyfill/auto';
import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  LogBox,
} from 'react-native';

LogBox.ignoreAllLogs();

// Context
import {AuthProvider, useAuth} from './src/context/AuthContext';
import {MockModeProvider, useMockMode} from './src/context/MockModeContext';
import {isSupabaseConfigured} from './src/services/supabase';

// Screens
import WelcomeScreen from './src/screens/WelcomeScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import ProfileSetupScreen from './src/screens/ProfileSetupScreen';
import SetupRequiredScreen from './src/screens/SetupRequiredScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import MedicationsScreen from './src/screens/MedicationsScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AddMedicationScreen from './src/screens/AddMedicationScreen';
import MedicationDetailScreen from './src/screens/MedicationDetailScreen';
import SensorSimulatorScreen from './src/screens/SensorSimulatorScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import AlertDetailScreen from './src/screens/AlertDetailScreen';

import {Colors} from './src/theme/colors';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function TabIcon({
  symbol,
  focused,
  size = 20,
}: {
  symbol: string;
  focused: boolean;
  size?: number;
}) {
  return (
    <Text
      style={{
        fontSize: size,
        color: focused ? Colors.primary : Colors.onSurfaceVariant,
      }}>
      {symbol}
    </Text>
  );
}

function renderTabIcon(symbol: string, size = 20) {
  return ({focused}: {focused: boolean}) => (
    <TabIcon symbol={symbol} focused={focused} size={size} />
  );
}

// Bottom Tab Navigator (Main app)
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surfaceContainer,
          borderTopColor: Colors.outlineVariant,
          borderTopWidth: 1,
          height: 80,
          paddingBottom: 15,
          paddingTop: 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.onSurfaceVariant,
        tabBarShowLabel: true,
        tabBarLabelStyle: {fontSize: 11, fontWeight: '500'},
      }}>
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: renderTabIcon('⊞', 22),
        }}
      />
      <Tab.Screen
        name="Medications"
        component={MedicationsScreen}
        options={{
          tabBarLabel: 'Meds',
          tabBarIcon: renderTabIcon('💊'),
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          tabBarLabel: 'History',
          tabBarIcon: renderTabIcon('📋'),
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{
          tabBarLabel: 'Reports',
          tabBarIcon: renderTabIcon('📊'),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: 'Settings',
          tabBarIcon: renderTabIcon('⚙️'),
        }}
      />
    </Tab.Navigator>
  );
}

// Loading screen while checking auth
function LoadingScreen() {
  return (
    <View style={loadingStyles.container}>
      <Text style={loadingStyles.logo}>💊</Text>
      <Text style={loadingStyles.title}>MediTrack</Text>
      <ActivityIndicator
        color={Colors.primary}
        size="large"
        style={loadingStyles.spinner}
      />
    </View>
  );
}

const loadingStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {fontSize: 48},
  title: {fontSize: 28, fontWeight: '700', color: Colors.primary, marginTop: 12},
  spinner: {marginTop: 24},
});

// Root navigator that handles auth & setup routing
export function RootNavigator() {
  const {session, loading, profileLoading, needsProfileSetup} = useAuth();
  const {isMockMode, mockModeLoaded} = useMockMode();

  if (loading || !mockModeLoaded || (session && profileLoading)) {
    return <LoadingScreen />;
  }

  if (!isSupabaseConfigured && !isMockMode) {
    return (
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="SetupRequired" component={SetupRequiredScreen} />
      </Stack.Navigator>
    );
  }

  if (!session && !isMockMode) {
    return (
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      </Stack.Navigator>
    );
  }

  if (session && !isMockMode && needsProfileSetup) {
    return (
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="AddMedication" component={AddMedicationScreen} />
      <Stack.Screen
        name="MedicationDetail"
        component={MedicationDetailScreen}
      />
      <Stack.Screen name="SensorSimulator" component={SensorSimulatorScreen} />
      <Stack.Screen name="Alerts" component={AlertsScreen} />
      <Stack.Screen name="AlertDetail" component={AlertDetailScreen} />
    </Stack.Navigator>
  );
}

// Root App
function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <MockModeProvider>
        <AuthProvider>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </AuthProvider>
      </MockModeProvider>
    </SafeAreaProvider>
  );
}

export default App;
