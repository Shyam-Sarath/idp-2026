// Supabase Edge Function: ingest-sensor-event
// Supports both authenticated app simulator requests (Bearer JWT) and
// future ESP32 hardware requests (x-device-secret header).
// Production hardware must NEVER embed SUPABASE_SERVICE_ROLE_KEY in firmware.

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {handleIngestSensorEvent, type IngestAdminClient} from './handler.ts';

Deno.serve(req =>
  handleIngestSensorEvent(req, {
    getEnv: name => Deno.env.get(name),
    createAdminClient: (url, serviceRoleKey) =>
      createClient(url, serviceRoleKey, {
        auth: {persistSession: false},
      }) as unknown as IngestAdminClient,
  }),
);
