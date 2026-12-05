describe('Phase 1 — Environment & Supabase Config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = {...originalEnv};
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('reports missing env vars and returns null supabase client when unconfigured', () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

    const {env} = require('../src/config/env');
    const {supabase, isSupabaseConfigured} = require('../src/services/supabase');

    expect(env.isSupabaseConfigured).toBe(false);
    expect(env.missingEnvVars).toEqual([
      'EXPO_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY',
    ]);
    expect(isSupabaseConfigured).toBe(false);
    expect(supabase).toBeNull();
  });

  test('creates supabase client when env vars are provided', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

    const {env} = require('../src/config/env');
    const {supabase, isSupabaseConfigured} = require('../src/services/supabase');

    expect(env.isSupabaseConfigured).toBe(true);
    expect(env.missingEnvVars).toEqual([]);
    expect(isSupabaseConfigured).toBe(true);
    expect(supabase).not.toBeNull();
  });
});

describe('Phase 1 — Auth Gating, Mock Mode & Settings', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('shows SetupRequiredScreen when Supabase env vars are missing and Mock Mode is off', async () => {
    jest.doMock('../src/services/supabase', () => ({
      supabase: null,
      isSupabaseConfigured: false,
    }));

    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    const App = require('../App').default;
    let tree: any;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(React.createElement(App));
    });

    const textContent = JSON.stringify(tree.toJSON());
    expect(textContent).toContain('Supabase Configuration Required');
    expect(textContent).toContain('Continue in Demo/Mock Mode');
  });

  test('gates unauthenticated users to WelcomeScreen when Supabase is configured', async () => {
    const mockAuth = {
      getSession: jest.fn().mockResolvedValue({data: {session: null}, error: null}),
      onAuthStateChange: jest.fn(() => ({
        data: {subscription: {unsubscribe: jest.fn()}},
      })),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      signOut: jest.fn(),
    };

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: mockAuth,
        from: jest.fn(),
      },
    }));

    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    const App = require('../App').default;
    let tree: any;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(React.createElement(App));
    });

    const textContent = JSON.stringify(tree.toJSON());
    expect(textContent).toContain('MediTrack');
    expect(textContent).toContain('Forgot password?');
    expect(textContent).not.toContain("Today's Adherence");
  });

  test('routes authenticated user without profile name to ProfileSetupScreen', async () => {
    const mockSession = {user: {id: 'user-1', email: 'test@example.com'}};
    const mockAuth = {
      getSession: jest.fn().mockResolvedValue({
        data: {session: mockSession},
        error: null,
      }),
      onAuthStateChange: jest.fn(() => ({
        data: {subscription: {unsubscribe: jest.fn()}},
      })),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      signOut: jest.fn(),
    };

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: mockAuth,
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              maybeSingle: jest.fn().mockResolvedValue({data: null, error: null}),
            })),
          })),
        })),
      },
    }));

    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    const App = require('../App').default;
    let tree: any;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(React.createElement(App));
    });

    const textContent = JSON.stringify(tree.toJSON());
    expect(textContent).toContain('Complete Your Profile');
    expect(textContent).toContain('Save & Continue');
  });

  test('SettingsScreen renders Asia/Kolkata default, empty box state, and Demo/Mock Mode toggle', async () => {
    const mockSession = {user: {id: 'user-2', email: 'patient@example.com'}};
    const mockAuth = {
      getSession: jest.fn().mockResolvedValue({
        data: {session: mockSession},
        error: null,
      }),
      onAuthStateChange: jest.fn(() => ({
        data: {subscription: {unsubscribe: jest.fn()}},
      })),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      signOut: jest.fn().mockResolvedValue({error: null}),
    };

    jest.doMock('../src/services/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: mockAuth,
        from: jest.fn((table: string) => {
          if (table === 'profiles') {
            return {
              select: jest.fn(() => ({
                eq: jest.fn(() => ({
                  maybeSingle: jest.fn().mockResolvedValue({
                    data: {id: 'user-2', full_name: 'Aarav', role: 'patient'},
                    error: null,
                  }),
                })),
              })),
            };
          }
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                order: jest.fn(() => ({
                  limit: jest.fn(() => ({
                    maybeSingle: jest.fn().mockResolvedValue({data: null, error: null}),
                  })),
                })),
              })),
            })),
          };
        }),
      },
    }));

    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    const {MockModeProvider} = require('../src/context/MockModeContext');
    const {AuthProvider} = require('../src/context/AuthContext');
    const SettingsScreen = require('../src/screens/SettingsScreen').default;

    let tree: any;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        React.createElement(
          MockModeProvider,
          null,
          React.createElement(
            AuthProvider,
            null,
            React.createElement(SettingsScreen),
          ),
        ),
      );
    });

    const textContent = JSON.stringify(tree.toJSON());
    expect(textContent).toContain('Settings');
    expect(textContent).toContain('Asia/Kolkata');
    expect(textContent).toContain('No medicine box connected yet');
    expect(textContent).toContain('Demo/Mock Mode');
    expect(textContent).toContain('Sign Out');
  });
});
