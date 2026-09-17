# MediTrack — Stitch Design Prompt

## App Overview

**App Name:** MediTrack  
**Type:** Mobile Application (React Native)  
**Purpose:** AI-powered medication monitoring and adherence tracking for patients and caregivers.  
**Design Style:** Clean, modern medical UI. Dark navy/deep blue primary color palette with green (verified), amber (uncertain), and red (missed) status accents. Use card-based layouts, rounded corners, subtle shadows, and clear iconography.

---

## Navigation Structure

Bottom tab bar with 4 tabs:

| Tab | Icon | Label |
|-----|------|-------|
| 1 | Home/Grid | Home |
| 2 | Pill/Capsule | Medications |
| 3 | Clock/List | History |
| 4 | Bar Chart | Reports |

Alerts are accessible via a bell icon (badge with count) in the top-right of the Home screen header.

---

## Screen 1 — Welcome / Login Screen

**Purpose:** Entry point. User identifies themselves and selects their role.

**Layout:**
- Full-screen background with a soft gradient (deep navy to dark teal)
- MediTrack logo centered at top (pill icon + app name)
- Tagline below logo: *"Smart Medication. Verified."*
- Role selection cards (two large tappable cards side by side):
  - 🧑‍⚕️ **Patient** — "Manage your medications"
  - 👤 **Caregiver** — "Monitor a patient remotely"
- Below role cards: Email input field, Password input field
- **Sign In** primary button (full-width, rounded, accent color)
- "Don't have an account? Register" text link at bottom

**Key UI Elements:**
- Role selector cards with icon + label + subtitle
- Input fields with floating labels
- Primary CTA button

---

## Screen 2 — Dashboard (Home Tab)

**Purpose:** The main screen. Shows today's medication status at a glance.

**Header:**
- Greeting text: "Good morning, [Name] 👋"
- Date: "Thursday, 28 Aug 2026"
- Bell icon (top right) with red badge showing unread alert count

**Section 1 — Adherence Summary Card:**
- Large card with circular progress ring showing today's adherence percentage (e.g., 75%)
- Inside ring: percentage number + "Today's Adherence" label
- Below ring: three mini stat chips side by side:
  - ✅ Verified: 3
  - ⚠️ Uncertain: 1
  - ❌ Missed: 0

**Section 2 — Next Medication Card:**
- Card with pill icon
- Title: "Next Medication"
- Medicine name (bold, large): "Medicine B"
- Scheduled time: "01:00 PM"
- Compartment: "Box 2"
- Countdown timer: "in 2h 15m"

**Section 3 — Today's Schedule:**
- Section header: "Today's Schedule" with "View All" link
- Scrollable vertical list of medication event cards, each showing:
  - Time (left): e.g., "08:00 AM"
  - Medicine name + compartment number (center)
  - Status chip (right):
    - 🟢 Verified (green chip)
    - 🟡 Uncertain (amber chip)
    - ⏳ Upcoming (blue chip)
    - 🔴 Not Detected (red chip)

**Section 4 — Recent Alerts (if any):**
- Section header: "Recent Alerts" with "See All" link
- Max 2 compact alert cards:
  - Alert icon (⚠️), alert message, time ago label
  - Each tappable → goes to Alert Detail screen

---

## Screen 3 — Medications Tab

**Purpose:** List all active medications and manage schedules.

**Header:**
- Title: "My Medications"
- "+ Add" button (top right, accent color)

**Search Bar:**
- Full-width search input with magnifier icon: "Search medications..."

**Medication Cards (list):**
Each card shows:
- Left: colored pill icon (color-coded by compartment number)
- Center:
  - Medicine name (bold)
  - Time: "08:00 AM · Daily"
  - Compartment: "Box 1"
- Right: status badge ("Active" / "Inactive") + chevron arrow
- Tap card → go to Medication Detail screen

**Empty State:**
- Illustration of an empty pill box
- Text: "No medications added yet"
- "+ Add Medication" button

---

## Screen 4 — Add Medication Screen

**Purpose:** Form to create a new medication schedule entry.

**Header:**
- Back arrow + Title: "Add Medication"
- "Save" button (top right)

**Form Fields (vertical stack, card-wrapped):**

1. **Medicine Name** — text input, placeholder: "e.g. Metformin 500mg"
2. **Frequency** — segmented control or dropdown:
   - Options: Daily | Twice Daily | Weekly | Custom
3. **Scheduled Time** — time picker (clock UI), label: "Time"
4. **Compartment** — numbered selector (1–6 boxes shown as tappable squares, highlight selected)
5. **Notes (optional)** — multiline text input: "Add any notes..."

**Bottom CTA:**
- Full-width "Save Medication" button (primary accent color)

---

## Screen 5 — Medication Detail / Status Screen

**Purpose:** Shows the full detail and current event status of a single medication.

**Header:**
- Back arrow + Medicine name as title

**Status Banner (top card, color-coded):**
- Large status icon (✅ / ⚠️ / ❌)
- Status label: "Verified" / "Uncertain" / "Not Detected"
- Status description: e.g., "Evidence indicates the expected medication action occurred."

**Detail Info Cards:**

Card 1 — Schedule Info:
- Scheduled Time: 08:00 AM
- Frequency: Daily
- Compartment: Box 1

Card 2 — Event Info:
- Detected At: 08:04 AM
- Anomaly: No ✅ (or "Yes ⚠️" if flagged)

**Evidence Summary (if anomaly detected):**
- Card with ⚠️ header: "Unusual Timing Detected"
- Text: "This event was identified as unusual compared with your historical medication pattern."
- Scheduled: 08:00 PM · Detected: 02:00 AM

**Action Buttons (bottom):**
- "View Full History" (secondary outline button)
- "Edit Medication" (primary button)

---

## Screen 6 — History Tab

**Purpose:** Chronological log of all past medication events.

**Header:**
- Title: "Medication History"

**Filter Row (horizontal chip row):**
- All | Verified | Uncertain | Missed | Anomalies
- Date range picker icon (calendar)

**History List (grouped by date):**

Date Group Header: "Monday, 26 Aug 2026"

Each row item shows:
- Left dot indicator (green/amber/red by status)
- Time: "08:04 AM"
- Medicine name + compartment
- Status chip
- Anomaly flag icon (⚠️) if anomaly is true
- Tap row → Medication Detail/Status screen

**Empty State:**
- Text: "No medication history yet."

---

## Screen 7 — Alerts Screen

**Purpose:** View all caregiver and patient alerts.

**Header:**
- Title: "Alerts"
- "Mark All Read" text button (top right)

**Filter Tabs (horizontal):**
- All | Missed | Uncertain | Anomalies | Delayed

**Alert Cards (list):**
Each card shows:
- Left icon badge:
  - 🔴 Missed
  - 🟡 Uncertain
  - ⚠️ Anomaly
  - 🕐 Delayed
- Alert title (bold): e.g., "Missed Medication"
- Alert message: "Medicine A was scheduled for 8:00 PM. No event was detected."
- Timestamp: "Today, 8:05 PM"
- Unread indicator (bold border / blue dot)
- Tap → Alert Detail screen

---

## Screen 7a — Alert Detail Screen

**Purpose:** Full detail of a single alert.

**Header:** Back arrow + "Alert Detail"

**Alert Banner:**
- Large icon (context-based color)
- Alert type label: "Missed Medication"
- Timestamp

**Detail Section:**
- Medicine: Medicine A
- Scheduled Time: 8:00 PM
- Compartment: Box 2
- Status: Not Detected 🔴
- System message: "Medicine A was scheduled for 8:00 PM. No sufficiently verified medication event was detected."

**Action Button:**
- "View Medication History" (full-width button)

---

## Screen 8 — Reports Tab

**Purpose:** Weekly adherence statistics and trends.

**Header:**
- Title: "Weekly Report"
- Week selector: "< Aug 18 – Aug 24 >" (left/right arrow navigation)

**Adherence Score Card:**
- Large card at top
- Circular gauge or large percentage: "81% Adherent"
- Subtitle: "This Week"

**Stats Grid (2x3 grid of mini stat cards):**

| Label | Value |
|-------|-------|
| Scheduled | 21 |
| Verified ✅ | 17 |
| Uncertain ⚠️ | 2 |
| Missed ❌ | 2 |
| Delayed 🕐 | 1 |
| Anomalies 🧠 | 3 |

**Weekly Trend Chart:**
- Bar chart showing each day of the week (Mon–Sun)
- Each bar color-coded (green = verified, red = missed)
- X-axis: day labels, Y-axis: count
- Section header: "Daily Breakdown"

**Anomaly Section:**
- Header: "Unusual Events This Week"
- If none: "No anomalies detected this week. ✅"
- If present: list of anomaly cards (medicine name, scheduled vs. detected time, anomaly note)

---

## Screen 9 — Caregiver Monitoring Screen

**Purpose:** (Accessible after logging in as Caregiver role) Remote overview of a patient's activity.

**Header:**
- Title: "Monitoring: [Patient Name]"
- Switch Patient button (if multiple patients linked)

**Patient Summary Card:**
- Patient name + avatar
- Today's adherence ring (same as patient dashboard)
- Last medication event: "Verified · 08:04 AM"

**Today's Events Section:**
- Same event list as patient Dashboard, read-only

**Recent Alerts Section:**
- List of unread alerts for this patient
- Each alert: type chip + message + time

**Weekly Snapshot:**
- Mini version of weekly stats grid (adherence %, verified, missed counts)
- Link: "View Full Report →"

---

## Design Tokens & Visual Style

**Color Palette:**
- Primary Background: `#0A0F1E` (deep navy)
- Secondary Background / Cards: `#131929`
- Accent / CTA: `#4F8EF7` (bright blue)
- Verified Status: `#22C55E` (green)
- Uncertain Status: `#F59E0B` (amber)
- Not Detected Status: `#EF4444` (red)
- Text Primary: `#F1F5F9`
- Text Secondary: `#94A3B8`
- Border / Divider: `#1E293B`

**Typography:**
- Font Family: Inter (sans-serif)
- Headings: Bold, 20–28px
- Body: Regular, 14–16px
- Labels/Chips: Medium, 11–13px

**Component Patterns:**
- Cards: 16px border-radius, 1px border (#1E293B), subtle shadow
- Status chips: pill-shaped, colored background with matching text
- Bottom tab bar: dark background, active tab highlighted with accent color
- Buttons: 12px border-radius, full-width for primary actions
- Input fields: 12px border-radius, dark background, light border

---

## Summary of All Screens to Design

| # | Screen Name | Tab / Flow |
|---|-------------|------------|
| 1 | Welcome / Login | Auth flow |
| 2 | Dashboard | Home tab |
| 3 | Medications List | Medications tab |
| 4 | Add Medication | From Medications tab |
| 5 | Medication Detail / Status | From Dashboard or History |
| 6 | History | History tab |
| 7 | Alerts List | Bell icon from Home |
| 7a | Alert Detail | From Alerts list |
| 8 | Weekly Report | Reports tab |
| 9 | Caregiver Monitoring | Caregiver login flow |
