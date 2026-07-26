Design system
# HumSync Design System (v1.0)

## 1. Core Aesthetic: "Studio Dark Mode"
The HumSync UI is designed to feel like a premium piece of studio hardware. It minimizes eye strain in low-light DAW environments by relying on deep, layered grays rather than pure black, utilizing a vibrant "Electric Teal" accent to guide user action.

## 2. Color Palette (Hex & Tailwind Tokens)

### Backgrounds & Surfaces
*   **App Background (Deep Charcoal):** `#121212`
    *   *Tailwind:* `bg-[#121212]` (Custom) or `bg-zinc-950`
    *   *Usage:* Base background for the mobile app, web dashboard, and VST window.
*   **Surface / Component Background:** `#1E1E24`
    *   *Tailwind:* `bg-[#1E1E24]` (Custom) or `bg-zinc-900`
    *   *Usage:* Elevated elements like cards, VST center panels, and input fields.
*   **Borders & Dividers:** `#27272A`
    *   *Tailwind:* `border-zinc-800`
    *   *Usage:* Subtle separation between UI components and list items.

### Brand & Accents
*   **Primary Accent (Electric Teal):** `#14B8A6`
    *   *Tailwind:* `text-teal-500` / `bg-teal-500`
    *   *Usage:* The main Record button, active waveforms, "Synced" status icons, and primary call-to-action buttons.
*   **Waveform Glow (Box Shadow):** `rgba(20, 184, 166, 0.5)`
    *   *Usage:* Applied as a drop shadow to the Electric Teal waveform bars to create a neon glowing effect against the dark background.

### Typography Colors
*   **Primary Text (Off-White):** `#E4E4E7`
    *   *Tailwind:* `text-zinc-200`
    *   *Usage:* Standard UI text, headers, and file names. (Avoid pure `#FFFFFF` to reduce eye fatigue).
*   **Secondary Text (Muted):** `#A1A1AA`
    *   *Tailwind:* `text-zinc-400` or `text-zinc-500`
    *   *Usage:* File sizes, timestamps, "Listening..." status, and subheadings.

## 3. Typography

*   **Primary Font (UI & Headers):** `Inter` (Sans-serif)
    *   *Weights:* Regular (400) for standard text, Bold (700) for headers and branding.
*   **Secondary Font (Technical Data):** `JetBrains Mono` (Monospace)
    *   *Weights:* Light (300) or Regular (400).
    *   *Usage:* Exclusively for the recording timer (`00:00:00`), file sizes (`2.4 MB`), and specific technical metadata.

## 4. UI Elements & Geometry

*   **Border Radius:** 
    *   *Buttons/Small Elements:* `8px` (`rounded-lg`)
    *   *Containers/Cards:* `12px` to `16px` (`rounded-xl` or `rounded-2xl`)
    *   *Mobile App Outer Frame:* `40px` (`rounded-[40px]`)
*   **Interactive States:**
    *   *Hover/Press:* Background elements shift to `#27272A` (`bg-zinc-800`).
    *   *Record Button:* Implements a slight scale transformation (`scale-105`) on press/hover.

## 5. Cross-Platform Implementation Guide

### Next.js (Tailwind Configuration)
Add these colors directly to your `tailwind.config.js` to ensure your admin dashboard matches the exact hex codes used in the mockup:
```javascript
module.exports = {
  theme: {
    extend: {
      colors: {
        'studio-bg': '#121212',
        'studio-surface': '#1E1E24',
        'electric-teal': '#14B8A6',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    }
  }
}
```

### React Native (StyleSheet Setup)
Create a global `theme.js` to standardize your React Native styles:
```javascript
export const theme = {
  colors: {
    background: '#121212',
    surface: '#1E1E24',
    accent: '#14B8A6',
    textPrimary: '#E4E4E7',
    textSecondary: '#A1A1AA',
    border: '#27272A',
  },
  spacing: {
    padding: 16,
    borderRadius: 12,
  }
};
```

### JUCE C++ (LookAndFeel Customization)
Override the JUCE LookAndFeel class to match the studio dark mode:
```cpp
getLookAndFeel().setColour (juce::ResizableWindow::backgroundColourId, juce::Colour::fromString ("#FF121212"));
getLookAndFeel().setColour (juce::TextButton::buttonColourId, juce::Colour::fromString ("#FF1E1E24"));
getLookAndFeel().setColour (juce::Slider::thumbColourId, juce::Colour::fromString ("#FF14B8A6")); // Electric Teal
```