Best libraries to be installed for every platform
# HumSync Tech Stack & Library Specification

This document details the recommended, production-tested tech stack and libraries across all three platforms of the **HumSync** ecosystem: the **Mobile Capture Terminal**, the **Next.js Web & Admin Dashboard**, and the **JUCE C++ Desktop VST Plugin**.

---

## 1. Mobile App (React Native Expo - iOS & Android)

The mobile app acts as a high-fidelity "dumb terminal." It requires fast PCM audio capture, real-time decibel metering, OS route switching, and resilient offline queueing.

### Core Architecture
*   **Framework:** React Native (Expo — managed workflow with prebuild for native modules)
*   **Language:** TypeScript
*   **State Management:** `zustand` (lightweight global state for active preset & recording status)
*   **Data Fetching:** `@tanstack/react-query` (handles cache invalidation and cloud syncing)

### Audio & Hardware APIs
*   **Low-Level Audio Capture:** `react-native-audio-api` (by Software Mansion)
    *   *Why:* Delivers low-level native audio buffers, floating-point PCM sample streaming, and direct uncompressed 16-bit / 44.1 kHz WAV file output on both iOS and Android.
*   **Real-Time Level Metering & Waveforms:** `@simform_solutions/react-native-audio-waveform` or `react-native-sound-level`
    *   *Why:* Exposes real-time RMS/decibel callbacks to drive the green sweet-spot meter ($-18\text{ dB}$ to $-6\text{ dB}$) at 60 FPS without UI jank.
*   **Device Route Listener (AirPods / USB Interfaces):** `react-native-audio-device-info` / `react-native-incall-manager`
    *   *Why:* Listens for native route changes (`AVAudioSession.routeChangeNotification` on iOS / `AudioDeviceCallback` on Android) to trigger automatic hardware preset switching.

### Database, Offline Queue & UI
*   **Cloud & Storage SDK:** `@supabase/supabase-js` (Auth, PostgreSQL DB, and Storage bucket uploads)
*   **Offline Storage Queue:** `op-sqlite` (High-performance C++ JSI SQLite wrapper)
    *   *Why:* Instantly queues audio memos and metadata locally when offline, auto-flushing to Supabase when connection restores.
*   **Styling & Animations:** `nativewind` (Tailwind CSS v4 for RN) + `react-native-reanimated` (for butter-smooth visualizers).

---

## 2. Web & Admin Dashboard (Next.js)

The web dashboard allows users to review hummed audio stems, edit pitch presets, inspect generated MIDI files, and manage connected VST devices.

### Core Architecture
*   **Framework:** Next.js 15+ (App Router)
*   **Language:** TypeScript
*   **Auth & Backend Integration:** `@supabase/ssr` & `@supabase/supabase-js`

### UI & Audio Visualization
*   **UI Components:** `shadcn/ui` + `Tailwind CSS` + `lucide-react`
    *   *Why:* Standard dark-themed studio design tokens out of the box with full accessibility.
*   **Audio Waveform Rendering:** `wavesurfer.js`
    *   *Why:* Industry-standard web canvas player for zooming, inspecting frequency peaks, and previewing original vs. autotuned audio stems.
*   **MIDI Inspection & Preview:** `@tonejs/midi` + `tone.js`
    *   *Why:* Parses MIDI binary data directly in the browser, rendering interactive note tracks and playing synthetic playback without needing a DAW open.
*   **Forms & Validation:** `react-hook-form` + `zod`

---

## 3. Desktop VST Plugin (JUCE C++)

The C++ VST plugin performs all heavy DSP processing (pitch tracking, scale snapping, autotuning, and MIDI note generation) directly inside the DAW.

### Core Architecture & Build
*   **Plugin Framework:** `JUCE` (JUCE 8 / CMake build system)
*   **Target Standards:** VST3, AU (Audio Unit), and Standalone
*   **Language:** C++20

### Audio Processing & DSP Libraries
*   **Pitch Detection Engine ($F_0$ Tracking):** `pitch_detector` (Adamski's C++ YIN wrapper) or `aubio` (C/C++ Audio Analysis Library)
    *   *Why:* High-precision time-domain YIN and MPM algorithms for extracting vocal fundamentals down to sub-cent accuracy within restricted register windows ($80\text{ Hz} - 1200\text{ Hz}$).
*   **Pitch Shifting & Time-Stretching (Autotune Engine):** `Signalsmith Stretch`
    *   *Why:* Modern, header-only C++11 pitch-shifting library designed specifically for real-time audio plugins with zero phase distortion and minimal CPU overhead.
*   **Core DSP Utilities:** `juce_dsp` module
    *   *Why:* Built directly into JUCE; provides IIR/FIR low-cut high-pass filters (HPF), fast Fourier transforms (FFT), limiter, and envelope followers.

### Networking & Serialization
*   **JSON Parsing:** `nlohmann/json`
    *   *Why:* Modern, intuitive C++ JSON parser for reading preset rules and memo metadata sent from Supabase.
*   **Cloud & Network Client:** `juce::URL` / `juce::WebInputStream` + `WebSocket++` (or `juce_simpleweb`)
    *   *Why:* Handles async HTTP GET requests to fetch WAV files from Supabase Storage and listens to WebSockets for real-time sync signals when a new hum is captured on mobile.

---

## Summary Matrix

| Domain | Mobile App (React Native Expo) | Web Admin (Next.js) | VST3 / AU Plugin (JUCE C++) |
| :--- | :--- | :--- | :--- |
| **Language** | TypeScript | TypeScript | C++20 |
| **Audio Core** | `react-native-audio-api` | `wavesurfer.js` | `JUCE DSP` + `pitch_detector` |
| **Pitch Shifter** | N/A (Capture only) | `tone.js` (Preview) | `Signalsmith Stretch` |
| **Data Sync** | `@supabase/supabase-js` | `@supabase/ssr` | `juce::URL` + `nlohmann/json` |
| **Local Cache** | `op-sqlite` | React Query Cache | Native Disk Cache |
| **Styling / UI** | `nativewind` + `reanimated` | `shadcn/ui` + `Tailwind` | `juce::LookAndFeel` |