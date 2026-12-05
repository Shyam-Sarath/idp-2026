/* eslint-env jest */
jest.setTimeout(15000);
const mockMemoryStorage = new Map();

if (typeof global.WebSocket === 'undefined') {
  global.WebSocket = function MockWebSocket() {
    return {
      close: jest.fn(),
      send: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    };
  };
}

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn((key, value) => {
    mockMemoryStorage.set(key, value);
    return Promise.resolve();
  }),
  getItem: jest.fn(key =>
    Promise.resolve(
      mockMemoryStorage.has(key) ? mockMemoryStorage.get(key) : null,
    ),
  ),
  removeItem: jest.fn(key => {
    mockMemoryStorage.delete(key);
    return Promise.resolve();
  }),
  clear: jest.fn(() => {
    mockMemoryStorage.clear();
    return Promise.resolve();
  }),
}));

jest.mock('react-native-screens', () => {
  const React = require('react');
  const {View} = require('react-native');
  const Passthrough = ({children}) => React.createElement(View, null, children);
  return {
    enableScreens: jest.fn(),
    screensEnabled: jest.fn(() => true),
    Screen: Passthrough,
    ScreenContainer: Passthrough,
    ScreenStack: Passthrough,
    ScreenStackItem: Passthrough,
    ScreenStackHeaderConfig: Passthrough,
    ScreenStackHeaderSubview: Passthrough,
    ScreenStackHeaderLeftView: Passthrough,
    ScreenStackHeaderRightView: Passthrough,
    ScreenStackHeaderCenterView: Passthrough,
    ScreenStackHeaderBackButtonImage: Passthrough,
    SearchBar: Passthrough,
    FullWindowOverlay: Passthrough,
    compatibilityFlags: {
      usesNewAndroidHeaderHeightImplementation: false,
    },
    featureFlags: {
      experiment: {
        usesNewAndroidHeaderHeightImplementation: false,
      },
    },
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const {View} = require('react-native');
  const inset = {top: 0, right: 0, bottom: 0, left: 0};
  const frame = {x: 0, y: 0, width: 390, height: 844};
  const SafeAreaInsetsContext = React.createContext(inset);
  const SafeAreaFrameContext = React.createContext(frame);
  return {
    SafeAreaProvider: ({children}) => React.createElement(View, null, children),
    SafeAreaView: ({children, ...props}) =>
      React.createElement(View, props, children),
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: {insets: inset, frame},
  };
});
