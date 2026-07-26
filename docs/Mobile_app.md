Mobile app Audio recording configuration system
# HumSync Mobile Audio Configuration & Preset Specification

## Overview
This specification defines the mobile audio capture configuration layer and preset management engine for **HumSync**. 

Because HumSync uses traditional Digital Signal Processing (DSP)â€”such as the YIN/MPM algorithms for pitch detection and PSOLA for autotuningâ€”high input signal purity is critical. This document outlines the configurable audio parameters exposed to the user, the real-time visual feedback system, and the device-aware preset architecture.

---

## 1. Configurable Audio Parameter Suite

To optimize raw audio capture for downstream C++ DSP processing, the React Native Expo mobile app provides direct control over six key parameters:

### A. Vocal Register / Frequency Boundary
Restricts the pitch detection search window ($F_0$) in C++, eliminating octave-jumping errors.
*   **Bass / Low Male:** $80\text{ Hz} - 300\text{ Hz}$
*   **Tenor / Mid (Default):** $150\text{ Hz} - 600\text{ Hz}$
*   **Soprano / High:** $300\text{ Hz} - 1200\text{ Hz}$

### B. Hardware Processing Mode
Toggles OS-level audio sub-systems depending on the acoustic environment.
*   **Enhanced Mode:** Activates `VOICE_COMMUNICATION` (Android) / `AVAudioSessionModeVoiceChat` (iOS). Applies hardware Acoustic Echo Cancellation (AEC) and Noise Suppression (NS). *Best for untreated or noisy spaces.*
*   **Raw Mode:** Bypasses OS noise gates and AGC (Automatic Gain Control). *Best for quiet rooms or external mics to prevent phase artifacts.*

### C. Low-Cut / High-Pass Filter (HPF)
Strips sub-audible handling rumble and mechanical noise.
*   **Off:** $0\text{ Hz}$ pass-through.
*   **80 Hz (Default):** Standard low-cut filter removing phone handling noise.
*   **120 Hz:** Aggressive low-cut for higher vocal registers or wind noise.

### D. Onset & MIDI Sensitivity Threshold
Adjusts the envelope detection threshold for segmenting vocal notes into discrete MIDI events.
*   **Range:** $0\%$ to $100\%$ (Default: $50\%$).
*   **High Sensitivity ($>70\%$):** Captures fast, subtle pitch transitions; higher risk of capturing breath sounds.
*   **Low Sensitivity ($<30\%$):** Requires firm, staccato vocal attacks; ignores background mouth clicks and breaths.

### E. Input Gain & Sweet-Spot Metering
Adjusts digital input attenuation to prevent clipping or under-driven signals.
*   **Target Range:** $-18\text{ dBFS}$ to $-6\text{ dBFS}$ (Green Sweet Spot).
*   **Warning Triggers:** 
    *   Below $-24\text{ dBFS}$ (Signal too weak for accurate onset detection).
    *   Above $0\text{ dBFS}$ (Clipping / waveform distortion).

### F. Audio Encoding & Quality Format
*   **Uncompressed WAV (Default):** 16-bit / 44.1 kHz PCM WAV (Zero phase loss, optimal for DSP).
*   **High-Bitrate AAC:** 256 kbps AAC (Compressed fallback for low-data mobile connections).

---

## 2. Preset System & Device Profile Engine

Producers frequently switch between input hardware (built-in mic, AirPods/Bluetooth headsets, wired USB audio interfaces). The HumSync preset system automatically maps custom capture settings to specific hardware routes.

### Preset JSON Data Schema
```json
{
  "id": "preset_ext_mic_01",
  "name": "Studio USB Mic",
  "is_default": false,
  "device_binding": {
    "device_type": "USB_AUDIO_INTERFACE",
    "hardware_name": "Focusrite Scarlett Solo"
  },
  "settings": {
    "vocal_register": "MID_TENOR",
    "hardware_mode": "RAW",
    "hpf_frequency_hz": 80,
    "midi_sensitivity": 60,
    "gain_db": 0,
    "format": "WAV_16BIT_441"
  }
}
```

### Factory Presets

| Preset Name | Recommended Hardware | Hardware Mode | HPF | Register | Target Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Phone Mic - Vocal Hum** | Built-in Mobile Mic | Enhanced | 80 Hz | Tenor / Mid | Quick vocal idea in standard room |
| **Headset - On-The-Go** | Bluetooth / AirPods | Enhanced | 120 Hz | Tenor / Mid | Noisy environments / outdoor humming |
| **Clean Studio Stem** | USB / Audio Interface | Raw | 80 Hz | User Selected | Quiet room / high-fidelity capture |
| **Rhythmic / Beatbox** | Built-in / USB Mic | Raw | Off | Low / Bass | Percussive mouth sounds & drum MIDI |

---

## 3. Automatic Device Route Detection

The mobile app implements a native audio route listener using `AVAudioSession` (iOS) and `AudioDeviceInfo` (Android) to auto-load presets:

1. **Device Connection Event:** User plugs in a USB microphone, connects AirPods, or disconnects headphones.
2. **Hardware Handshake:** App extracts `hardware_type` and `hardware_id`.
3. **Preset Match Execution:**
   * If a custom preset is bound to `hardware_id`, load it instantly.
   * If no custom binding exists, auto-select the matching **Factory Preset** based on `device_type`.
   * Display a quick toast UI notification: *"Loaded Preset: Studio USB Mic"*.

---

## 4. UI & Visual Guidance Implementation

To help users capture optimal audio without needing an audio engineering background, the recording interface includes three real-time visual helpers:

1. **Dynamic Target Level Meter:** A visual dB bar with a highlighted teal zone between $-18\text{ dB}$ and $-6\text{ dB}$.
2. **Clipping & Low-Level Visual Flags:** Instant visual ring glows around the record button (Teal = Good, Red = Clipping, Dim Orange = Too Quiet).
3. **In-App Quick Tips Overlay:**
   * *"Hum with 'Mmm' or 'Nnn' sounds for cleaner pitch tracking."*
   * *"Keep phone 6â€“8 inches away from mouth to avoid proximity bass rumble."*
   * *"Separate distinct notes cleanly for the best MIDI translation."*