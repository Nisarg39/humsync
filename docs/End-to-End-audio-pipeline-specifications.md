End-to-End workflow details
# HumSync End-to-End Audio Pipeline Specification

## Overview
This document outlines the complete technical workflow for **HumSync**, from mobile voice capture to real-time VST pitch-correction.

The architecture leverages a **Direct-to-Database** model: the mobile client acts as a zero-latency capture terminal, while the desktop VST handles heavy Digital Signal Processing (DSP) and pitch extraction.

---

## Architecture Blueprint

```
+-------------------+        Supabase API       +--------------------+
|                   |  (Audio Upload - Direct) |                    |
| React Native Expo  | -----------------------> | Storage & Database |
| (Xiaomi / Mobile) |                          |    (PostgreSQL)    |
+-------------------+                          +--------------------+
                                                         |
                                                         | Realtime Subscription /
                                                         | Direct Storage Fetch
                                                         v
                                               +--------------------+
                                               |  JUCE C++ VST3     |
                                               | (Desktop DAW Plugin|
                                               +--------------------+
                                                         |
                                     +-------------------+-------------------+
                                     |                                       |
                                     v                                       v
                           +-------------------+
                           | Autotuned Audio   |
                           | Waveform Export   |
                           +-------------------+
```

---

## 1. Mobile Capture Phase (React Native Expo)

### Goal
Capture low-noise, high-fidelity voice memos with zero processing lag on the device.

*   **Audio Source Configuration:**
    *   **Android:** Set native audio source to `VOICE_COMMUNICATION` or `VOICE_RECOGNITION` to activate OS-level Acoustic Echo Cancellation (AEC) and Noise Suppression (NS).
    *   **iOS:** Configure `AVAudioSession` mode to `AVAudioSessionModeVoiceChat`.
*   **Recording Format:** Uncompressed 16-bit / 44.1kHz WAV (or high-bitrate AAC/M4A to save storage).
*   **Sync Execution:** Immediately upon recording termination, the app pushes the `.wav` file directly to the Supabase Storage Bucket via the Supabase JS SDK over HTTPS/REST.

---

## 2. Realtime Synchronization Phase (Supabase)

### Goal
Provide instantaneous file delivery from mobile to desktop without middleware servers.

*   **Database Trigger:** When a row is inserted into the `recordings` table, Supabase RLS policies validate tenant ownership.
*   **VST Detection:** The JUCE VST maintains an active `Supabase Realtime` WebSocket connection (or lightweight polling fallback).
*   **Automatic Fetch:** Upon receiving the payload, the VST downloads the audio binary directly to a local temp buffer in the host machine's memory.

---

## 3. Desktop Processing Engine (JUCE C++)

### Goal
Execute pitch correction in real-time leveraging desktop CPU resources.

1.  **Monophonic Pitch Detection:** Analyzes incoming audio frame-by-frame using the **YIN Algorithm** or **Autocorrelation** to identify fundamental frequencies ($F_0$).
2.  **Scale Snapping:** Quantizes detected frequencies to the nearest target pitch based on the selected Key/Scale (e.g., C Minor, G Major).
3.  **Time-Domain Pitch Shifting:** Applies **PSOLA** (Pitch-Synchronous Overlap-Add) or Phase Vocoder processing to alter pitch without changing audio duration/tempo.

---

## 4. User Experience & VST Interface (DAW Workflow)

### Interface Features
1.  **Audio Preview:** Playback button inside the VST window to instantly audit the autotuned vocal snippet.
2.  **Key / Scale Selector:** Dropdown to quickly transpose or adjust the target snapping scale.
3.  **Drag-and-Drop:**
    *   **Tuned Audio Drag:** Drags the processed `.wav` stem straight into an Audio Track on the DAW arrangement grid.

---

## 5. Technology Stack Summary

*   **Mobile App:** React Native (Expo), `react-native-audio-api`
*   **Backend / Storage:** Supabase (PostgreSQL, Storage, Row Level Security)
*   **Desktop VST:** C++20, JUCE Framework, SoundTouch / Custom DSP Libraries
*   **Target DAWs:** Ableton Live, FL Studio, Logic Pro, Cubase