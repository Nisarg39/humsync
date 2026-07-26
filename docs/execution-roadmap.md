# HumSync Master Implementation Roadmap & AI Execution Plan

> **Note for AI Assistant / Developer:** This document is the primary master execution plan for building **HumSync**. Follow these phases sequentially. Do not move to peripheral features (e.g., UI polish, admin web pages, authentication pairing, device presets) until **Phase 1 (The Vertical Slice / Proof of Concept)** is completely built and validated.

---

## Executive Context & Index of Reference Files

This execution plan synthesizes all architectural and technical specifications established for HumSync:
1. `MVP.md` - Direct-to-Database architecture, Supabase (Mumbai ap-south-1) + Cloudflare Worker proxy, Next.js admin, React Native (Expo), JUCE C++ VST3/AU.
2. `End-to-End.md` - Workflow from mobile WAV capture -> Supabase DB/Storage -> Realtime WebSocket trigger -> JUCE VST -> YIN pitch detection, Signalsmith Stretch autotune, envelope pitch-to-MIDI -> DAW Drag-and-Drop.
3. `Mobile_app.md` - Audio configuration suite (Vocal Register bounds, Enhanced vs. Raw mode, HPF 80/120 Hz, Onset Sensitivity, Gain metering, Device Presets).
4. `Best_libraries.md` - Recommended libraries (`react-native-audio-api`, `op-sqlite`, `pitch_detector`, `Signalsmith Stretch`, `wavesurfer.js`, `@tonejs/midi`).
5. `End-to-End-Verification-Validation.md` - Systematic test suites (Audio purity, Latency benchmarks, $F_0$ pitch accuracy, Phase integrity, RLS isolation).
6. `Things_left_for_discussion.md` - Database SQL schema, CMake builds, pairing mechanics, offline queueing, code signing/licensing.
7. `Design_system.md` - Design system for the project.
8. `Multi_agent.md` - Multi-agent system directive for the project.
9. `End-to-End-audio-pipeline-specifications.md` - End-to-end audio pipeline specifications for the project.

---

## Implementation Strategy: "Vertical Slice First"

To validate early whether the core idea works without wasting time on secondary infrastructure, the implementation is structured into **5 Sequential Phases**:

```
+-----------------------------------------------------------------------------------+
| PHASE 1: Vertical Slice / Core Proof-of-Concept (POC)                             |
| (Mobile WAV Capture -> Direct DB Upload -> VST Fetch -> Autotune & MIDI -> DAW)  |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼ (PASS POC Gate)
+-----------------------------------------------------------------------------------+
| PHASE 2: Mobile Audio Configuration & Preset Engine                               |
| (Enhanced/Raw Modes, Register Bounding, HPF, Level Metering, Offline Queueing)    |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
+-----------------------------------------------------------------------------------+
| PHASE 3: JUCE C++ VST Engine Polish & DAW Drag-and-Drop                           |
| (Studio Dark Mode UI, Dual Export Zones, Scale Selector, Local Cache Cleanup)     |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
+-----------------------------------------------------------------------------------+
| PHASE 4: Authentication, Device Pairing & Security Isolation                      |
| (Postgres RLS Policies, 6-digit OTP / QR Code Pairing, Keychain Token Storage)   |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
+-----------------------------------------------------------------------------------+
| PHASE 5: Web Admin Dashboard & Production Distribution                            |
| (Next.js Dashboard, Auto-Cleanup Triggers, macOS Code Signing, VST3 Licensing)    |
+-----------------------------------------------------------------------------------+
```

---

## Phase 1: Core Proof-of-Concept (The Vertical Slice)
> **Goal:** Validate core technical feasibility within 1–2 weeks. Prove that raw hummed audio recorded on mobile reaches the DAW, gets pitch-corrected, and extracts clean MIDI with sub-250ms latency.

### Step 1.1: Database & Storage Infrastructure (Supabase) ✅ [COMPLETED]
* **Tasks:**
  1. Provision Supabase project in `ap-south-1` (Mumbai).
  2. Deploy a lightweight Cloudflare Worker reverse proxy to bypass Indian ISP DNS blocks (`*.supabase.co`).
  3. Create `audio_memos` table (`id`, `user_id`, `storage_path`, `duration`, `scale`, `created_at`).
  4. Create a private storage bucket named `memos`.
* **Verification / Test Criteria:**
  * Execute test SQL `INSERT` and `SELECT` via PostgREST through the Cloudflare Worker proxy.
  * Upload a dummy `.wav` file to Supabase Storage via cURL / SDK.

### Step 1.2: Barebones Mobile Capture Terminal (React Native Expo) ✅ [COMPLETED]
* **Tasks:**
  1. Initialize React Native Expo project and install audio capture libraries.
  2. Build a minimal single-screen UI with a single "Hold to Record" button.
  3. Configure capture to uncompressed 16-bit / 44.1 kHz PCM WAV (`pcm_s16le`).
  4. Implement direct post-recording upload to Supabase Storage bucket using `@supabase/supabase-js`.
* **Verification / Test Criteria (Validation Test 1.1):**
  * Export the generated `.wav` file and inspect via `ffprobe` / Audacity.
  * **Acceptance Criteria:** Codec = `pcm_s16le`, Sample Rate = `44100 Hz`, Channels = `1` (Mono), Bitrate = `705.6 kbps`.

### Step 1.3: Barebones JUCE VST Receiver & Realtime Handshake ✅ [COMPLETED]
* **Tasks:**
  1. Set up a minimal JUCE 8 project targeting VST3 and AU formats via `CMake`.
  2. Integrate `juce::URL` / `WebInputStream` or a lightweight C++ WebSocket client (`ixwebsocket` / `WebSocket++`).
  3. Connect the plugin to the Supabase Realtime channel listening for `INSERT` events on `audio_memos`.
  4. Upon receiving a payload, fire a background HTTP GET to download the `.wav` file directly into local memory / temp buffer.
* **Verification / Test Criteria (Validation Test 2.2):**
  * Measure total latency from hitting "Stop" on mobile to the WAV file loading into the VST memory buffer.
  * **Acceptance Criteria:** Total notification + download time is `< 2000 ms`.

### Step 1.4: Core C++ DSP Core (Pitch Detection, Autotune, Pitch-to-MIDI) ✅ [COMPLETED]
* **Tasks:**
  1. Integrate `pitch_detector` (Adamski's YIN wrapper) or `aubio` into the JUCE project.
  2. Integrate `Signalsmith Stretch` (header-only C++ pitch shifter) for scale snapping (PSOLA/Phase Vocoder).
  3. Implement monophonic pitch detection and snap detected fundamentals ($F_0$) to the nearest scale semitone.
  4. Implement basic amplitude envelope tracking to convert pitch contours into standard MIDI `NoteOn` / `NoteOff` events.
* **Verification / Test Criteria (Validation Tests 3.1, 3.2, 3.3):**
  * **Pitch Detection Calibration:** Pass reference test WAV files (A2 = 110Hz, A3 = 220Hz, A4 = 440Hz). $F_0$ error must be within $\pm 1.5	ext{ cents}$.
  * **Autotune Phase Test:** Verify pitch-corrected vocal output has zero phase tearing or metallic ringing.
  * **MIDI Onset Test:** Feed a 3-note staccato hum (C3 -> E3 -> G3). Verify exactly 3 MIDI notes are generated with start timing within $\pm 15	ext{ ms}$ of attack.

---

### 🛑 POC MILESTONE GATE: EVALUATION DECISION POINT
* **Question:** Does the raw hum sound clean, snap accurately to scale, and convert to clean MIDI inside the DAW without noticeable latency or phase corruption?
* **Action:**
  * **If YES:** Proceed to Phase 2 (Building the full production feature set).
  * **If NO:** Tune the YIN/Signalsmith C++ parameters or adjust capture settings before touching any UI/admin code.

---

## Phase 2: Mobile Audio Configuration & Preset Suite

### Step 2.1: Advanced OS Audio Controls
* **Tasks:**
  1. Implement **Enhanced Mode** vs. **Raw Mode** native toggles:
     * *iOS:* Set `AVAudioSessionModeVoiceChat` (Enhanced) vs. `AVAudioSessionModeMeasurement` (Raw).
     * *Android:* Set `AudioSource.VOICE_COMMUNICATION` (Enhanced) vs. `AudioSource.UNPROCESSED` (Raw).
  2. Implement **Vocal Register Bounding** metadata flags: Bass ($80-300	ext{ Hz}$), Tenor ($150-600	ext{ Hz}$), Soprano ($300-1200	ext{ Hz}$).
  3. Implement **Low-Cut High-Pass Filter (HPF)** at $80	ext{ Hz}$ / $120	ext{ Hz}$.
  4. Implement **Onset & MIDI Sensitivity Threshold** slider ($0-100\%$).
* **Verification / Test Criteria (Validation Test 1.3):**
  * Spectral analysis in DAW showing background noise attenuation in Enhanced Mode and $100\%$ phase preservation in Raw Mode.

### Step 2.2: Real-Time Level Metering & Visual Guidance
* **Tasks:**
  1. Wire decibel callbacks from `react-native-audio-api` / `react-native-sound-level` to a 60 FPS visual meter.
  2. Implement target "Sweet Spot" highlights ($-18	ext{ dBFS}$ to $-6	ext{ dBFS}$).
  3. Add clipping alerts ($>0	ext{ dBFS}$) and low-level warnings ($<-24	ext{ dBFS}$).
* **Verification / Test Criteria (Validation Test 1.2):**
  * Meter updates smoothly at $\ge 30	ext{ FPS}$ with sub-50ms visual response latency.

### Step 2.3: Device Route Listener & Preset Engine
* **Tasks:**
  1. Add native listeners for audio route changes (`AVAudioSession.routeChangeNotification` on iOS / `AudioDeviceCallback` on Android).
  2. Build JSON preset store auto-loading Factory Presets (*Phone Mic - Vocal Hum*, *Headset - On-The-Go*, *Clean Studio Stem*, *Rhythmic / Beatbox*).
* **Verification / Test Criteria (Validation Test 1.4):**
  * Plugging in a USB interface or connecting AirPods triggers an auto-preset switch within $500	ext{ ms}$.

### Step 2.4: Offline Storage Queueing (`op-sqlite`)
* **Tasks:**
  1. Integrate `op-sqlite` for local JSI SQLite storage.
  2. Queue voice memos locally when offline; implement background worker to auto-flush queue when network restores.
* **Verification / Test Criteria (Validation Test 1.5):**
  * Enable Airplane Mode -> Record 3 memos -> Disable Airplane Mode -> Confirm all 3 upload sequentially without data loss.

---

## Phase 3: JUCE C++ VST Polish & DAW Drag-and-Drop

### Step 3.1: Studio Dark Mode UI Implementation
* **Tasks:**
  1. Override JUCE `LookAndFeel` class with exact Studio Dark Mode hex tokens:
     * App Background: `#121212`
     * Surface/Cards: `#1E1E24`
     * Primary Accent: `#14B8A6` (Electric Teal)
     * Text: `#E4E4E7`
  2. Render active horizontal audio waveform with glowing teal gradient.

### Step 3.2: Dual Export Drag-and-Drop Engine
* **Tasks:**
  1. Implement JUCE's `performExternalDragDropOfFiles` API.
  2. Create Zone 1 (Audio Waveform): Drags tuned `.wav` stem directly onto DAW audio track.
  3. Create Zone 2 (MIDI Icon): Drags extracted `.mid` clip directly onto DAW synth track.
* **Verification / Test Criteria:**
  * Test dragging into Ableton Live, FL Studio, Logic Pro, and REAPER. Verify both audio and MIDI clips place accurately on arrangement grids.

### Step 3.3: VST Local File Cache Cleanup
* **Tasks:**
  1. Write C++ temp directory cleanup manager to auto-purge downloaded `.wav` files older than 7 days, avoiding disk bloat while preserving active DAW project references.

---

## Phase 4: Authentication, Pairing & Multi-Tenant Security

### Step 4.1: PostgreSQL Row-Level Security (RLS)
* **Tasks:**
  1. Write explicit RLS policies for `audio_memos` and `memos` storage bucket:
     ```sql
     CREATE POLICY "Users can only access their own audio ideas"
     ON public.audio_memos
     FOR ALL USING (auth.uid() = user_id);
     ```
  2. Write private Realtime WebSocket authorization rules on `realtime.messages`.
* **Verification / Test Criteria (Validation Test 2.1):**
  * Authenticate User A and User B. Attempt to fetch User A's memo using User B's JWT. Must return HTTP `403 Forbidden` / 0 rows.

### Step 4.2: Mobile-to-Desktop Pairing Flow
* **Tasks:**
  1. Implement 6-digit OTP or QR code pairing flow.
  2. Store Supabase Session JWTs securely:
     * *Mobile:* React Native Keychain / EncryptedSharedPreferences.
     * *Desktop:* OS Native Credential Store (macOS Keychain / Windows Credential Manager).

---

## Phase 5: Next.js Admin Panel & Production Distribution

### Step 5.1: Next.js Web Admin Dashboard
* **Tasks:**
  1. Set up Next.js 15+ App Router with `@supabase/ssr`.
  2. Build admin dashboard displaying user memos, audio waveform inspection via `wavesurfer.js`, and browser MIDI auditioning via `@tonejs/midi` + `tone.js`.
* **Verification / Test Criteria (Validation Tests 4.1, 4.2):**
  * Waveform playback runs at 60 FPS in sync with Web Audio API. Tone.js synth accurately auditions extracted MIDI notes.

### Step 5.2: Automated Storage Maintenance
* **Tasks:**
  1. Create Postgres PL/pgSQL triggers and CRON jobs to automatically purge raw `.wav` storage files older than 30 days to keep within Supabase free tier limits (1 GB Storage / 5 GB Egress).

### Step 5.3: Cross-Platform Build & Distribution Setup
* **Tasks:**
  1. Configure `CMakeLists.txt` for dual macOS (Universal ARM64/Intel) and Windows (MSVC) compilation.
  2. Setup macOS Apple Developer code signing and notarization toolchain (`gon` / `codesign`).
  3. Register under Steinberg VST3 Developer Agreement.

---

## Master Checklist for AI Assistant

Use this checklist to track development progress:

- [ ] **Phase 1: Vertical Slice / POC**
  - [x] 1.1 Supabase DB + Storage (Cloudflare Proxy deferred — not needed currently)
  - [ ] 1.2 Minimal React Native (Expo) WAV Capture App
  - [ ] 1.3 Barebones JUCE VST Receiver & WebSocket Sync
  - [ ] 1.4 Core C++ DSP (YIN Pitch Detection + Signalsmith Autotune + MIDI)
  - [ ] **POC Milestone Gate Validation**
- [ ] **Phase 2: Mobile Audio Suite**
  - [ ] 2.1 OS Audio Controls (Enhanced/Raw, HPF, Register Bounding)
  - [ ] 2.2 Real-time Level Meter UI (-18 to -6 dBFS)
  - [ ] 2.3 Device Route Listener & Auto-Presets
  - [ ] 2.4 Offline Queueing in `op-sqlite`
- [ ] **Phase 3: JUCE VST Polish**
  - [ ] 3.1 Studio Dark Mode GUI (`#121212`, `#1E1E24`, `#14B8A6`)
  - [ ] 3.2 Dual Drag-and-Drop Export (Audio Stem + MIDI Clip)
  - [ ] 3.3 Local Temp Directory Cleanup Engine
- [ ] **Phase 4: Security & Pairing**
  - [ ] 4.1 Postgres RLS Policies & Realtime Security
  - [ ] 4.2 OTP / QR Device Pairing & Token Keychain Storage
- [ ] **Phase 5: Web Admin & Distribution**
  - [ ] 5.1 Next.js Web Dashboard (`wavesurfer.js`, `tone.js`)
  - [ ] 5.2 Automated Postgres Cleanup Triggers
  - [ ] 5.3 CMake Build, macOS Notarization & VST3 Distribution
