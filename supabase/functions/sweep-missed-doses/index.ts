// Supabase Edge Function: sweep-missed-doses
// Intended to run on a scheduled cron (e.g. every 15 minutes via Supabase Cron)
// or on-demand by an authenticated user for their own doses.

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {handleSweepMissedDoses, type SweepAdminClient} from './handler.ts';

Deno.serve(req =>
  handleSweepMissedDoses(req, {
    getEnv: name => Deno.env.get(name),
    createAdminClient: (url, serviceRoleKey) =>
      createClient(url, serviceRoleKey, {
        auth: {persistSession: false},
      }) as unknown as SweepAdminClient,
  }),
);
