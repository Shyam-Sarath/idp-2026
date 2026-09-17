/**
 * MediTrack - AI-Based Medication Monitoring
 * Main Application Entry with Navigation
 */

import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {View, Text, StyleSheet, StatusBar, LogBox} from 'react-native';

LogBox.ignoreAllLogs();

// Screens
import WelcomeScreen from './src/screens/WelcomeScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import MedicationsScreen from './src/screens/MedicationsScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import AddMedicationScreen from './src/screens/AddMedicationScreen';
import MedicationDetailScreen from './src/screens/MedicationDetailScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import AlertDetailScreen from './src/screens/AlertDetailScreen';

import {Colors} from './src/theme/colors';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

type TabIconProps = {focused: boolean; label: string; icon: string; activeIcon: string};

function TabIcon({focused, label, icon, activeIcon}: TabIconProps) {
  return (
    <View style={[tabStyles.tabItem, focused && tabStyles.tabItemActive]}>
      <Text style={[tabStyles.tabIcon, focused && tabStyles.tabIconActive]}>
        {focused ? activeIcon : icon}
      </Text>
      <Text style={[tabStyles.tabLabel, focused && tabStyles.tabLabelActive]}>{label}</Text>
    </View>
  );
}

const tabStyles = StyleSheet.create({
  tabItem: {alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999},
  tabItemActive: {backgroundColor: Colors.secondaryContainer},
  tabIcon: {fontSize: 22, color: Colors.onSurfaceVariant},
  tabIconActive: {color: Colors.onSecondaryContainer},
  tabLabel: {fontSize: 11, fontWeight: '500', color: Colors.onSurfaceVariant, marginTop: 2},
  tabLabelActive: {color: Colors.onSecondaryContainer},
});

// Bottom Tab Navigator (Main app)
function MainTabs() {
  const insets = useSafeAreaInsets();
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
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '500',
        },
      }}>
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({focused}) => (
            <Text style={{fontSize: 22, color: focused ? Colors.primary : Colors.onSurfaceVariant}}>⊞</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Medications"
        component={MedicationsScreen}
        options={{
          tabBarLabel: "Meds",
          tabBarIcon: ({focused}) => (
            <Text style={{fontSize: 20, color: focused ? Colors.primary : Colors.onSurfaceVariant}}>💊</Text>
          ),
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          tabBarLabel: "History",
          tabBarIcon: ({focused}) => (
            <Text style={{fontSize: 20, color: focused ? Colors.primary : Colors.onSurfaceVariant}}>📋</Text>
          ),
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{
          tabBarLabel: "Reports",
          tabBarIcon: ({focused}) => (
            <Text style={{fontSize: 20, color: focused ? Colors.primary : Colors.onSurfaceVariant}}>📊</Text>
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// Root Stack Navigator
function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{headerShown: false}}
          initialRouteName="Welcome">
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="AddMedication" component={AddMedicationScreen} />
          <Stack.Screen name="MedicationDetail" component={MedicationDetailScreen} />
          <Stack.Screen name="Alerts" component={AlertsScreen} />
          <Stack.Screen name="AlertDetail" component={AlertDetailScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;
