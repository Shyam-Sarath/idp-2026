---
name: MediTrack
colors:
  surface: '#051424'
  surface-dim: '#051424'
  surface-bright: '#2c3a4c'
  surface-container-lowest: '#010f1f'
  surface-container-low: '#0d1c2d'
  surface-container: '#122131'
  surface-container-high: '#1c2b3c'
  surface-container-highest: '#273647'
  on-surface: '#d4e4fa'
  on-surface-variant: '#c2c6d5'
  inverse-surface: '#d4e4fa'
  inverse-on-surface: '#233143'
  outline: '#8c909e'
  outline-variant: '#424753'
  surface-tint: '#acc7ff'
  primary: '#acc7ff'
  on-primary: '#002f68'
  primary-container: '#508ff8'
  on-primary-container: '#00285b'
  inverse-primary: '#005bbf'
  secondary: '#c0c6dc'
  on-secondary: '#2a3041'
  secondary-container: '#404658'
  on-secondary-container: '#afb4ca'
  tertiary: '#c2c6db'
  on-tertiary: '#2b3040'
  tertiary-container: '#8c90a4'
  on-tertiary-container: '#242939'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d7e2ff'
  primary-fixed-dim: '#acc7ff'
  on-primary-fixed: '#001a40'
  on-primary-fixed-variant: '#004492'
  secondary-fixed: '#dde2f8'
  secondary-fixed-dim: '#c0c6dc'
  on-secondary-fixed: '#151b2b'
  on-secondary-fixed-variant: '#404658'
  tertiary-fixed: '#dee1f7'
  tertiary-fixed-dim: '#c2c6db'
  on-tertiary-fixed: '#161b2b'
  on-tertiary-fixed-variant: '#414658'
  background: '#051424'
  on-background: '#d4e4fa'
  surface-variant: '#273647'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-margin: 20px
  stack-gap: 16px
  inline-gap: 12px
  card-padding: 16px
  section-padding: 24px
---

## Brand & Style
The design system is a precision-focused, modern interface tailored for healthcare management. It prioritizes clarity and calm through a dark-mode-first aesthetic, utilizing high-contrast accents to guide user attention toward critical health data. 

The style leans into **Minimalism** with subtle **Glassmorphic** influences. It avoids visual clutter, favoring spaciousness and structured information density to ensure both patients and caregivers feel a sense of control and reliability. The emotional response is one of clinical authority balanced by technological sophistication.

## Colors
This design system utilizes a deep-space palette to reduce eye strain during frequent health monitoring. The primary background is a rich navy, while cards and surface elements use a slightly lighter navy to create a perceived elevation.

- **Primary Accent**: Used for primary actions, active states, and progress indicators.
- **Surface**: Reserved for cards, modals, and container backgrounds.
- **Semantic Palette**: Success (Verified), Warning (Uncertain), and Error (Missed) are used strictly for status-related information to maintain their psychological weight.
- **Neutral/Text**: High-contrast white for primary readability and muted slate for metadata and secondary labels.

## Typography
The system uses a single, highly legible typeface across all levels to maintain a systematic, utilitarian feel. 

- **Headlines**: Use bold weights with tight letter-spacing to create a strong visual anchor for page titles and summary sections.
- **Body Text**: Optimized for readability with a generous line height (1.5x) to ensure medical instructions and data are easily digestible.
- **Labels & Chips**: Use medium weights and slightly increased letter-spacing for all-caps or small-scale metadata to ensure legibility on dark backgrounds.

## Layout & Spacing
The design system follows a fluid-width mobile-first model. Layouts are constructed using a dynamic stack pattern where vertical rhythm is maintained through 8px increments.

- **Margins**: A standard 20px safe area is maintained on the left and right of all mobile screens.
- **Cards**: All data containers utilize 16px internal padding.
- **Grids**: For dashboard views, use a 2-column grid for metrics and a 1-column stack for timeline events or medication lists.
- **Adaptation**: On larger screens (tablets), the layout should shift to a multi-column dashboard with a fixed sidebar for navigation.

## Elevation & Depth
Depth is communicated through **Tonal Layers** rather than heavy shadows.

- **Level 0 (Background)**: #0A0F1E.
- **Level 1 (Card/Surface)**: #131929 with a 1px solid border (#1E293B). This creates a crisp, architectural feel.
- **Level 2 (Overlays/Modals)**: Use the surface color with a subtle ambient shadow (Blur: 20px, Opacity: 40%, Color: Black) and a backdrop blur of 12px for modal backgrounds.
- **Active States**: Elements being pressed or interacted with should utilize a subtle inner glow using the primary accent color at 10% opacity.

## Shapes
The shape language combines approachable softness with professional precision. 

- **Containers & Cards**: Use a 16px radius to create a friendly, modern container for sensitive medical data.
- **Action Elements**: Buttons use a slightly sharper 12px radius to differentiate them from static cards and signify interactability.
- **Status Indicators**: Chips and badges are strictly pill-shaped to stand out against the more geometric card structures.

## Components
- **Buttons**: Primary buttons are solid #4F8EF7 with white text. Secondary buttons are outlined using #1E293B with #F1F5F9 text. 
- **Status Chips**: Pill-shaped with a background opacity of 15% of the status color and a solid 1px border of the same color. Text inside matches the status color for maximum clarity.
- **Input Fields**: 12px rounded corners, #131929 background, and #1E293B border. On focus, the border transitions to #4F8EF7.
- **Cards**: Feature a 1px border (#1E293B) and 16px corner radius. Headlines within cards should be `headline-md`.
- **List Items**: Divided by 1px horizontal lines (#1E293B). Use `label-sm` for timestamps or metadata located on the right side of the list item.
- **Progress Bars**: Track color is #1E293B, indicator color is #4F8EF7. Use for adherence tracking or health goal completion.
- **Iconography**: Linear, 24px grid, 2px stroke weight. Icons should be paired with `label-md` text for navigation items.