MedAI — Antigravity Full-Stack Build Specification
0. Purpose
Build a software-only MVP of MedAI, an AI-powered medication management and medication-action verification system.
The hardware has NOT been purchased or assembled yet. Therefore, the application must work completely using:
Simulated ESP32 sensor events
Manually created medication events
Uploaded images/videos for computer-vision inference
Supabase as the backend
A React Native mobile application
The system must be designed so that real ESP32 hardware can replace the simulator later without rewriting the application.
This is an academic prototype, not a certified medical device. Never claim that the system proves swallowing. Use wording such as:
"Medication-taking action detected"
"Visual evidence consistent with medication-taking"
"High-confidence medication event"
"Uncertain event"
"Swallowing cannot be medically confirmed"
---
1. Product Requirements
1.1 Main User Roles
Implement these roles:
Patient/User
Can:
Register and log in
Create and manage a medicine box
Add medications
Assign medications to Breakfast, Lunch, or Dinner compartments
Set dosage and schedule
View today's schedule
View medication-event history
View sensor-event history
Upload a video/image for AI analysis
View AI analysis results
View overall adherence/event statistics
Caregiver
Can:
View linked patient's medication status
View missed or uncertain events
View medication history
View alerts
For the initial MVP, caregiver linking may be implemented with a simple invite code or manually assigned relationship.
Admin/Developer
Can:
Use the sensor simulator
Inspect raw events
Trigger test events
View AI inference logs
Do not build complex admin permissions unless needed. Keep the MVP manageable.
---
2. Recommended Technology Stack
Mobile
React Native
Expo
TypeScript
Expo Router
React Query or TanStack Query
Supabase JavaScript client
React Hook Form where useful
Zod for validation
Expo Image Picker / Document Picker
Expo Notifications if practical
A clean responsive UI
Backend
Supabase
PostgreSQL
Supabase Auth
Supabase Storage
Supabase Realtime
Supabase Edge Functions where suitable
AI/ML
Python
Ultralytics YOLO
OpenCV
Optional MediaPipe Face Mesh or Face Landmarker
Simple temporal-rule engine for the first version
FastAPI inference service for local development
Important architecture decision:
The React Native app must NOT attempt to run YOLO directly inside the mobile app for the initial MVP.
Use:
React Native → Supabase Storage / API → Python inference service → Supabase → React Native
The Python inference service can run locally on the developer laptop during development. Provide a clean interface so it can later be deployed.
Development Tools
VS Code
Python virtual environment
Git
`.env` files
Supabase CLI only if useful
No hard-coded secrets
---
3. High-Level Architecture
```text
                    SOFTWARE-ONLY MVP

┌─────────────────────────────┐
│       React Native App     │
│                             │
│ Dashboard                   │
│ Medication Schedule         │
│ Medication History          │
│ Sensor Simulator            │
│ AI Video Upload             │
│ AI Results                  │
│ Analytics                   │
└──────────────┬──────────────┘
               │
               │ Supabase SDK / HTTPS
               ▼
┌─────────────────────────────┐
│          Supabase           │
│                             │
│ Auth                        │
│ PostgreSQL                  │
│ Storage                     │
│ Realtime                    │
│ Edge Functions (optional)   │
└──────────────┬──────────────┘
               │
               │ Inference request
               ▼
┌─────────────────────────────┐
│      Python AI Service      │
│                             │
│ YOLO object detection       │
│ Person/hand/tablet classes  │
│ Object tracking             │
│ Mouth-region analysis       │
│ Temporal action rules       │
│ Result generation           │
└─────────────────────────────┘

Future hardware replacement:

ESP32 → Supabase API → Existing application
```
---
4. Required Repository Structure
Create a maintainable monorepo:
```text
medai/
├── README.md
├── .gitignore
├── .env.example
├── package.json
├── apps/
│   └── mobile/
│       ├── app/
│       ├── src/
│       │   ├── components/
│       │   ├── screens/
│       │   ├── navigation/
│       │   ├── services/
│       │   ├── hooks/
│       │   ├── types/
│       │   ├── utils/
│       │   └── constants/
│       ├── assets/
│       ├── app.json
│       └── package.json
├── services/
│   └── ai-inference/
│       ├── app/
│       │   ├── main.py
│       │   ├── config.py
│       │   ├── schemas.py
│       │   ├── inference.py
│       │   ├── tracking.py
│       │   ├── temporal_rules.py
│       │   └── storage.py
│       ├── models/
│       │   └── README.md
│       ├── scripts/
│       ├── requirements.txt
│       ├── .env.example
│       └── README.md
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── functions/
└── docs/
    ├── architecture.md
    ├── database-schema.md
    ├── ai-pipeline.md
    ├── api-contract.md
    └── hardware-integration-plan.md
```
If the agent chooses a simpler structure, preserve the same logical separation.
---
5. Environment Variables and Secrets
Create `.env.example` files.
Never commit real secrets.
Required mobile variables:
```env
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_AI_API_URL=http://localhost:8000
```
Required AI service variables:
```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
AI_MODEL_PATH=models/best.pt
STORAGE_BUCKET=medai-videos
```
Rules:
The Supabase anon key may be used in the client when protected by RLS.
NEVER expose `SUPABASE_SERVICE_ROLE_KEY` in React Native.
Never hard-code keys.
Add `.env` to `.gitignore`.
Explain how to create a Supabase project and populate environment variables.
If credentials are missing, build the app with a clear setup screen and mock mode rather than inventing credentials.
---
6. Supabase Database Schema
Create SQL migrations for the following tables.
6.1 profiles
```sql
id uuid primary key references auth.users(id) on delete cascade,
full_name text,
role text not null default 'patient',
created_at timestamptz not null default now()
```
Allowed roles:
patient
caregiver
admin
Use a check constraint if appropriate.
6.2 medicine_boxes
```sql
id uuid primary key default gen_random_uuid(),
owner_id uuid not null references profiles(id) on delete cascade,
device_code text unique not null,
name text not null default 'My Medicine Box',
timezone text not null default 'Asia/Kolkata',
is_online boolean not null default false,
last_seen_at timestamptz,
created_at timestamptz not null default now()
```
The default timezone is India because the initial target audience is Indian users, but allow users to change it.
6.3 compartments
```sql
id uuid primary key default gen_random_uuid(),
box_id uuid not null references medicine_boxes(id) on delete cascade,
slot_key text not null,
display_name text not null,
sort_order integer not null,
created_at timestamptz not null default now(),
unique(box_id, slot_key)
```
Initial slot keys:
breakfast
lunch
dinner
6.4 medications
```sql
id uuid primary key default gen_random_uuid(),
owner_id uuid not null references profiles(id) on delete cascade,
compartment_id uuid references compartments(id) on delete set null,
medicine_name text not null,
dosage_text text,
quantity_per_dose numeric,
schedule_time time not null,
schedule_label text not null,
active boolean not null default true,
notes text,
created_at timestamptz not null default now(),
updated_at timestamptz not null default now()
```
Examples:
medicine_name: "Medicine A"
dosage_text: "1 tablet"
schedule_label: "Breakfast"
schedule_time: "08:00"
Do not infer pharmaceutical identity from weight. The medication name is entered by the user.
6.5 sensor_events
```sql
id uuid primary key default gen_random_uuid(),
box_id uuid not null references medicine_boxes(id) on delete cascade,
compartment_id uuid references compartments(id) on delete set null,
event_type text not null,
weight_before numeric,
weight_after numeric,
weight_difference numeric,
raw_payload jsonb,
occurred_at timestamptz not null,
created_at timestamptz not null default now()
```
Allowed event types:
compartment_opened
compartment_closed
weight_changed
device_online
device_offline
manual_test
6.6 ai_analysis_jobs
```sql
id uuid primary key default gen_random_uuid(),
owner_id uuid not null references profiles(id) on delete cascade,
box_id uuid references medicine_boxes(id) on delete set null,
storage_path text,
media_type text,
status text not null default 'queued',
model_name text,
error_message text,
created_at timestamptz not null default now(),
started_at timestamptz,
completed_at timestamptz
```
Allowed statuses:
queued
processing
completed
failed
6.7 ai_analysis_results
```sql
id uuid primary key default gen_random_uuid(),
job_id uuid not null references ai_analysis_jobs(id) on delete cascade,
person_detected boolean not null default false,
hand_detected boolean not null default false,
tablet_detected boolean not null default false,
mouth_region_detected boolean not null default false,
tablet_moved_toward_mouth boolean not null default false,
tablet_disappeared_near_mouth boolean not null default false,
action_status text not null,
confidence numeric,
frame_count integer,
annotated_output_path text,
details jsonb,
created_at timestamptz not null default now()
```
Allowed action statuses:
detected
not_detected
uncertain
unsupported
Do not call the result "swallowed".
6.8 medication_events
```sql
id uuid primary key default gen_random_uuid(),
owner_id uuid not null references profiles(id) on delete cascade,
box_id uuid references medicine_boxes(id) on delete set null,
medication_id uuid references medications(id) on delete set null,
compartment_id uuid references compartments(id) on delete set null,
scheduled_for timestamptz,
compartment_opened boolean not null default false,
weight_changed boolean not null default false,
camera_action_status text,
camera_confidence numeric,
final_status text not null default 'pending',
evidence jsonb,
recorded_at timestamptz not null default now(),
updated_at timestamptz not null default now()
```
Allowed final statuses:
pending
opened
weight_detected
visually_detected
verified
uncertain
missed
unexpected
6.9 caregiver_links
```sql
id uuid primary key default gen_random_uuid(),
patient_id uuid not null references profiles(id) on delete cascade,
caregiver_id uuid not null references profiles(id) on delete cascade,
status text not null default 'pending',
created_at timestamptz not null default now(),
unique(patient_id, caregiver_id)
```
Allowed statuses:
pending
accepted
rejected
---
7. Supabase Security / RLS
Enable Row Level Security on every user-owned table.
Implement policies so:
A patient can read/write their own profile.
A patient can CRUD their own medicine boxes.
A patient can CRUD compartments belonging to their boxes.
A patient can CRUD their own medications.
A patient can read/write their own sensor events through authorized flows.
A patient can read/write their own AI jobs/results.
A patient can read/write their own medication events.
A caregiver can read only data belonging to accepted linked patients.
Anonymous users cannot read application data.
For device ingestion:
Do not expose the service-role key in firmware or mobile.
For the software simulator, use an authenticated app flow or a secure Edge Function.
Create an Edge Function such as `ingest-sensor-event` if necessary.
Validate device code and ownership before inserting sensor events.
Add comments explaining that production hardware should use a device-specific credential or signed ingestion mechanism.
---
8. Storage Buckets
Create a private Supabase Storage bucket:
```text
medai-videos
```
Use it for:
Uploaded test videos
Uploaded images
Optional annotated inference outputs
Storage paths should be user-scoped:
```text
{user_id}/{job_id}/input.mp4
{user_id}/{job_id}/annotated.mp4
```
Add storage policies so users can access only their own files.
---
9. React Native Screens
Build a polished but simple application.
9.1 Authentication
Screens:
Welcome
Login
Sign up
Forgot password
Profile setup
Use Supabase Auth.
9.2 Main Dashboard
Show:
Greeting
Connected box status
Today's breakfast/lunch/dinner medication cards
Status badge for each medication event
Next scheduled dose
Quick actions:
Add medication
Simulate sensor event
Analyze video
View history
Example statuses:
Pending
Opened
Weight detected
Visually detected
Verified
Uncertain
Missed
Use neutral language.
9.3 Medication Management
Features:
Add medication
Edit medication
Delete/deactivate medication
Select compartment:
Breakfast
Lunch
Dinner
Set time
Set dosage text
Add notes
Validate all forms.
9.4 Medication History
Show a chronological list with:
Medication name
Scheduled time
Compartment
Sensor evidence
Camera evidence
Final status
Timestamp
Allow filtering by:
Today
Last 7 days
Last 30 days
Medication
Status
9.5 Sensor Simulator
This is required because hardware is not available yet.
Screen should allow the user to:
Select a medicine box
Select breakfast/lunch/dinner
Trigger compartment opened
Trigger compartment closed
Enter weight before
Enter weight after
Trigger weight changed
Trigger a combined test event
View recently generated events
Example simulator buttons:
"Open Breakfast"
"Close Breakfast"
"Remove Pill from Breakfast"
"Open Lunch"
"Remove Pill from Lunch"
"Reset Test Data"
Every simulator event must be inserted into `sensor_events` and update the relevant medication event when possible.
9.6 AI Analysis Screen
Features:
Select/upload image or video
Show upload progress
Create AI analysis job
Show queued/processing/completed/failed state
Display results:
Person detected
Hand detected
Tablet detected
Mouth region detected
Tablet movement toward mouth
Tablet disappearance near mouth
Overall action status
Confidence, if available
Display annotated output if available
Include a visible disclaimer:
"Computer vision identifies visual evidence consistent with a medication-taking action. It cannot medically confirm swallowing."
9.7 Analytics Screen
Show simple metrics calculated from medication events:
Total scheduled events
Verified events
Uncertain events
Missed events
Opened-only events
Weight-detected events
Event completion percentage
Do not label these as medically validated adherence scores.
Use labels such as:
"Recorded medication-event completion"
"Prototype event statistics"
9.8 Settings
Include:
Profile
Timezone
Box name
Device code
Mock mode toggle
Sign out
---
10. Medication Event Logic
Implement a service that maps sensor events to scheduled medication events.
Initial rules:
Find the medication scheduled for the matching compartment and nearby scheduled time.
If the correct compartment opens:
Set `compartment_opened = true`
Set final status to `opened` unless stronger evidence exists.
If weight decreases beyond a configurable threshold:
Set `weight_changed = true`
Set final status to `weight_detected`.
If AI action status is `detected`:
Set camera action status to `detected`
Set final status to `visually_detected` or `verified` only when the configured evidence rules are satisfied.
If signals conflict:
Set final status to `uncertain`.
If the wrong compartment opens:
Create an `unexpected` event or mark the event as unexpected.
Never automatically mark an event as medically confirmed.
Use a configurable weight threshold, for example:
```text
minimum_weight_change_grams = configurable
```
Do not hard-code a universal pill weight.
---
11. Python AI Inference Service
Build a FastAPI service.
11.1 Endpoints
GET `/health`
Returns:
```json
{
  "status": "ok",
  "service": "medai-ai-inference"
}
```
POST `/analyze/image`
Accepts an uploaded image.
Returns:
```json
{
  "job_id": "optional-id",
  "person_detected": true,
  "hand_detected": true,
  "tablet_detected": true,
  "mouth_region_detected": false,
  "tablet_moved_toward_mouth": false,
  "tablet_disappeared_near_mouth": false,
  "action_status": "uncertain",
  "confidence": 0.0,
  "details": {}
}
```
POST `/analyze/video`
Accepts an uploaded video.
Returns the same logical result plus:
```json
{
  "frame_count": 0,
  "annotated_output_path": null
}
```
POST `/analyze/job`
Accepts a Supabase Storage path and job ID, processes it, and updates Supabase.
Use authentication for non-local deployments. For local development, document a development-only mode.
---
12. YOLO Implementation Plan
12.1 Initial Model
Use a pretrained Ultralytics YOLO model.
Do not train from scratch.
The code must support a configurable model path:
```env
AI_MODEL_PATH=models/best.pt
```
If no custom model exists, use a pretrained model for baseline testing.
Important:
A generic pretrained model may not reliably detect tablets or hands. The system must clearly show unsupported/uncertain results rather than pretending detection is reliable.
12.2 Custom Classes
The intended custom dataset classes are:
person
hand
tablet
The exact class list must be configurable.
Create:
```text
services/ai-inference/models/README.md
```
Explain:
Where to place model weights
How to train/fine-tune later in Google Colab
Expected Ultralytics model format
How to change class names
12.3 Image Inference
Implement:
Load image
Run YOLO
Extract detections
Filter by confidence threshold
Return class names, confidence, and bounding boxes
Save an annotated image when requested
12.4 Video Inference
Implement:
Read video frame by frame using OpenCV
Run YOLO on frames
Track detected objects using a simple tracker or ByteTrack when available
Store tablet center coordinates over time
Detect person, hand, and tablet presence
Produce an annotated output video optionally
Do not over-engineer this stage.
---
13. Mouth-Region and Temporal Action Logic
Implement a baseline rule-based action recognizer.
This is not a medical swallowing detector.
13.1 Mouth Region
Use one of:
MediaPipe Face Mesh / Face Landmarker
A simple face/landmark method
A configurable approximate mouth region in controlled test videos
Prefer MediaPipe if it can be integrated reliably.
13.2 Baseline Sequence
A possible action sequence:
```text
1. Person detected
2. Tablet detected
3. Hand near tablet
4. Tablet moves upward/toward face
5. Tablet enters or approaches mouth region
6. Tablet is no longer visible near the mouth
```
If enough conditions are met:
```text
action_status = "detected"
```
If partial conditions are met:
```text
action_status = "uncertain"
```
Otherwise:
```text
action_status = "not_detected"
```
Use configurable thresholds:
Minimum number of frames
Distance threshold between tablet and mouth
Motion direction threshold
Tablet disappearance window
Confidence threshold
Document that these are experimental heuristics.
13.3 Important Limitation
The system must not claim:
"The pill was swallowed"
"The medicine definitely entered the stomach"
"The patient definitely took the medication"
Use:
"Visual medication-taking action detected"
"Evidence consistent with medication-taking"
"Unable to verify from available evidence"
---
14. Software-Only Demo Workflow
The completed software should support this demo without hardware:
Demo A — Medication Scheduling
Sign up
Create medicine box
Add breakfast medication
Add lunch medication
Add dinner medication
View dashboard
Demo B — Simulated Sensor Event
Open Sensor Simulator
Select Breakfast
Trigger compartment opened
Trigger weight change
Return to dashboard
See updated event status
Demo C — AI Analysis
Open AI Analysis
Upload a test image/video
Send it to Python service
Display YOLO detections
Display action-analysis result
Save result to Supabase
Show it in history
Demo D — Combined Event
Schedule breakfast medication
Simulate breakfast compartment opening
Simulate weight decrease
Analyze a test video
Save camera result
Display combined evidence:
Correct compartment
Weight change
Visual action result
Display final status as `verified` only if the configured evidence conditions are met; otherwise display `uncertain`.
---
15. Mock Mode
Because hardware is not available, implement a mock mode.
Mock mode should:
Generate sample medicine box data
Generate sample sensor events
Generate sample medication events
Allow the app to be demonstrated without a physical ESP32
Be clearly labeled "Demo/Mock Mode"
Do not mix fake data with real data silently.
Add a `source` field to event payloads or metadata:
simulator
esp32
manual
ai
If schema changes are needed, add a `source` column to `sensor_events` and `medication_events`.
---
16. Future ESP32 Integration Contract
Design the backend so the future ESP32 can send events in this shape:
```json
{
  "device_code": "MEDBOX_001",
  "compartment": "breakfast",
  "event_type": "weight_changed",
  "weight_before": 12.4,
  "weight_after": 10.8,
  "weight_difference": 1.6,
  "occurred_at": "2026-09-17T08:02:24Z",
  "source": "esp32"
}
```
Future ESP32 event flow:
```text
Reed switch / Load cell / RTC
        ↓
ESP32
        ↓ Wi-Fi HTTPS
Secure ingestion endpoint
        ↓
Supabase sensor_events
        ↓
Medication-event processing
        ↓
React Native Realtime
```
The app must not need to know whether the event came from a simulator or real hardware.
---
17. Realtime Updates
Use Supabase Realtime subscriptions for:
`sensor_events`
`medication_events`
`ai_analysis_jobs`
`ai_analysis_results`
When a new event arrives:
Update dashboard status
Refresh relevant history
Show a small non-intrusive notification/toast
Avoid excessive reloads
Clean up subscriptions when screens unmount.
---
18. Error Handling
Implement friendly errors for:
Missing Supabase environment variables
Invalid login
Network unavailable
AI service offline
Unsupported file type
File too large
AI inference failure
Missing model weights
Invalid sensor payload
Missing medication schedule
Unauthorized data access
When the AI service is offline, show:
"AI service is currently unavailable. You can retry or continue using medication scheduling and sensor simulation."
Do not crash the app.
---
19. UI/UX Direction
Design style:
Clean medical-tech interface
Light background
Navy/blue primary color
Subtle green for successful events
Amber for uncertain events
Red only for errors or missed events
Rounded cards
Clear typography
Accessible contrast
Simple navigation
Bottom tabs:
Dashboard
Medications
AI Verify
History
Settings
Use icons sparingly.
Avoid exaggerated medical claims and avoid making the UI look like a clinical diagnostic device.
---
20. Testing Requirements
Create basic tests for:
Frontend
Auth state
Medication form validation
Medication CRUD
Sensor simulator event creation
Status rendering
AI result rendering
Backend
RLS policies
Event insertion
Medication-event mapping
Unauthorized access prevention
AI
Health endpoint
Invalid file handling
Image inference response schema
Video inference response schema
No-model fallback/error
Rule-based action classification
Manual Scenarios
Test:
Correct compartment opened
Wrong compartment opened
Compartment opened without weight change
Weight changed without compartment opening
Correct compartment + weight change
AI result detected
AI result uncertain
AI service offline
Multiple users cannot access each other's data
---
21. Documentation Requirements
Generate these documents:
README.md
Include:
Project overview
Features
Architecture
Prerequisites
Installation
Supabase setup
Environment variables
How to run mobile app
How to run AI service
How to use mock mode
How to test the system
docs/database-schema.md
Explain all tables and relationships.
docs/ai-pipeline.md
Explain:
YOLO
Dataset requirements
Fine-tuning process
Object detection
Tracking
Mouth-region analysis
Temporal rules
Limitations
docs/hardware-integration-plan.md
Explain how real ESP32, reed switches, HX711/load cells, RTC, buzzer, and LEDs will later connect.
docs/api-contract.md
Document request and response schemas.
---
22. Build Order
Implement in this order:
Initialize React Native Expo TypeScript app
Configure navigation and basic theme
Configure Supabase client
Implement authentication
Create Supabase SQL migrations
Add RLS policies
Create medication-box and medication screens
Create dashboard
Create sensor simulator
Add medication-event processing
Add history and analytics
Add private storage bucket integration
Build Python FastAPI AI service
Add YOLO image inference
Add YOLO video inference
Add basic tracking and temporal rules
Connect AI jobs/results to Supabase
Connect AI screen in React Native
Add Realtime updates
Add mock mode and demo seed data
Add tests
Write documentation
Do not attempt hardware integration now.
---
23. Acceptance Criteria
The build is considered successful when:
A new user can register and log in.
A user can create a medicine box.
The app contains Breakfast, Lunch, and Dinner compartments.
A user can add medications and schedules.
The dashboard displays scheduled medications.
The sensor simulator can generate compartment and weight events.
Sensor events are stored in Supabase.
Medication events update based on simulated evidence.
A user can upload an image/video.
The Python AI service returns a structured result.
YOLO detections can be displayed.
AI results are stored in Supabase.
The app displays AI results and limitations clearly.
History and prototype event statistics work.
RLS prevents cross-user data access.
The app can run without hardware.
The architecture is ready for future ESP32 integration.
No secrets are exposed in the client.
No claim is made that the system medically proves swallowing.
---
24. Instructions to the Coding Agent
Act as a senior full-stack engineer and mentor.
Important behavior:
Do not pretend that Supabase has been connected if credentials are missing.
Do not invent Supabase URLs, keys, project IDs, or database results.
Create `.env.example` files and explain exactly where values go.
Use migrations instead of asking the user to manually create tables where possible.
Keep the project runnable after each milestone.
Prefer simple, maintainable code over unnecessary complexity.
Do not add LSTM, Transformer, or complex deep-learning action recognition in the first version.
Use pretrained YOLO first and make custom weights optional.
Clearly distinguish mock/simulated sensor data from real hardware data.
Never claim that camera analysis proves swallowing.
If an external service or credential is unavailable, provide a local/mock fallback.
Before making large changes, explain the plan and list files that will be created or modified.
Include setup commands and troubleshooting instructions.
Keep all medical language cautious and appropriate for an academic prototype.
At the end, provide a "How to run" section with exact commands.
Start by scaffolding the project and implementing the database/authentication foundation, then proceed incrementally through the build order above.