End-to-End Validation & Verification Specification
# HumSync End-to-End Validation & Verification Specification

This specification provides a systematic checklist, testing procedure, and acceptance criteria suite for verifying every layer of the **HumSync** stack. Follow these test suites sequentially to ensure that your mobile capture terminal, Supabase backend, JUCE C++ VST plugin, and Next.js web dashboard perform reliably under production conditions.

---

## 1. Mobile Audio Capture & Hardware Presets (React Native Expo)

### Test 1.1: Audio Binary & Signal Purity Verification
*   **Objective:** Confirm that recorded audio is uncompressed, correctly formatted, and free of sample rate conversion artifacts.
*   **Procedure:**
    1. Record a 10-second reference tone (e.g., $440\text{ Hz}$ sine wave played from studio monitors) inside the app.
    2. Export the generated `.wav` file from local storage to a desktop machine.
    3. Open the file in an audio editor (Audacity / iZotope RX / DAW) or inspect via `ffprobe`.
*   **Acceptance Criteria:**
    *   **Codec:** `pcm_s16le` (16-bit Signed Integer PCM).
    *   **Sample Rate:** $44,100\text{ Hz}$ (Zero downsampling to $16\text{ kHz}$ or $22.05\text{ kHz}$).
    *   **Channels:** $1$ (Mono).
    *   **Bitrate:** $705.6\text{ kbps}$ constant bitrate.

### Test 1.2: Real-Time Metering & Sweet-Spot Calibration
*   **Objective:** Validate that the decibel meter accurately reflects input gain and triggers clipping/low-level warnings.
*   **Procedure:**
    1. Hum softly (low gain) $\rightarrow$ check if meter reads below $-24\text{ dBFS}$ (Orange / Dim status).
    2. Hum at normal studio volume $\rightarrow$ check if meter falls squarely inside the green sweet spot ($-18\text{ dBFS}$ to $-6\text{ dBFS}$).
    3. Shout or place phone directly in front of a loud speaker $\rightarrow$ check if meter hits $0\text{ dBFS}$ and triggers the red clipping warning.
*   **Acceptance Criteria:** Meter UI updates smoothly at $\ge 30\text{ FPS}$ with sub-50ms visual response latency.

### Test 1.3: OS Hardware DSP Mode Isolation
*   **Objective:** Verify that **Raw Mode** bypasses OS noise gates while **Enhanced Mode** engages hardware suppression.
*   **Procedure:**
    1. Turn on a room fan or background pink noise.
    2. **Run Enhanced Mode Test:** Record a 5-second vocal hum using `VOICE_COMMUNICATION` (Android) / `AVAudioSessionModeVoiceChat` (iOS).
    3. **Run Raw Mode Test:** Record the same hum using `UNPROCESSED` (Android) / `AVAudioSessionModeMeasurement` (iOS).
    4. Inspect spectral noise floors in DAW.
*   **Acceptance Criteria:**
    *   Enhanced Mode shows visible attenuation of steady background noise in the $0\text{ Hz} - 500\text{ Hz}$ spectrum.
    *   Raw Mode preserves $100\%$ of natural acoustic room harmonics and phase alignment.

### Test 1.4: Hardware Route Detection & Auto-Preset Loading
*   **Objective:** Ensure connecting external hardware auto-loads the correct audio preset.
*   **Procedure:**
    1. Launch the app with built-in phone mic active $\rightarrow$ confirm "Phone Mic - Vocal Hum" preset is active.
    2. Plug in a USB Audio Interface or pair AirPods $\rightarrow$ observe state change.
*   **Acceptance Criteria:**
    *   App catches route change event within $500\text{ ms}$.
    *   UI displays toast notification (e.g., *"Loaded Preset: Studio USB Mic"*).
    *   Active preset JSON automatically updates gain and mode flags.

### Test 1.5: Offline Queueing & Reconnection Sync
*   **Objective:** Guarantee zero audio memo loss during offline recording.
*   **Procedure:**
    1. Turn on Airplane Mode on the mobile device.
    2. Record 3 vocal hum memos.
    3. Verify memos are cached in local `op-sqlite` DB and local disk storage.
    4. Turn off Airplane Mode.
*   **Acceptance Criteria:**
    *   App auto-detects network restoration.
    *   Memos upload sequentially to Supabase Storage with metadata intact without dropping data.

---

## 2. Supabase Cloud Pipeline & Realtime Sync

### Test 2.1: Row-Level Security (RLS) & Multi-Tenant Isolation
*   **Objective:** Verify that users can only read and write their own audio memos and devices.
*   **Procedure:**
    1. Authenticate User A and User B.
    2. User A uploads audio memo `memo_A.wav`.
    3. Attempt to fetch `memo_A.wav` using User B's auth token.
*   **Acceptance Criteria:** Supabase returns HTTP `403 Forbidden` / $0$ rows returned.

### Test 2.2: Realtime Sync Latency Benchmark
*   **Objective:** Test the speed from mobile upload completion to VST notification.
*   **Procedure:**
    1. Connect JUCE VST plugin to Supabase Realtime channel (`device_pairing_id`).
    2. Trigger mobile upload completion.
    3. Measure timestamp delta between mobile `upload_complete` event and VST WebSocket payload arrival.
*   **Acceptance Criteria:** Total notification latency is $< 250\text{ ms}$ over standard 4G/5G/Wi-Fi connection.

---

## 3. Desktop VST DSP Engine (JUCE C++)

### Test 3.1: Fundamental Frequency ($F_0$) Pitch Detection Calibration
*   **Objective:** Test YIN/MPM algorithm precision against known pure reference frequencies.
*   **Procedure:**
    1. Pass pure test WAV files through the DSP engine:
       *   $110.00\text{ Hz}$ (A2)
       *   $220.00\text{ Hz}$ (A3)
       *   $440.00\text{ Hz}$ (A4)
       *   $880.00\text{ Hz}$ (A5)
*   **Acceptance Criteria:**
    *   Detected $F_0$ error is within $\pm 1.5\text{ cents}$ ($<0.1\text{ Hz}$ variance at $440\text{ Hz}$).
    *   Applying Vocal Register bounding ($150\text{ Hz} - 600\text{ Hz}$) successfully ignores a $50\text{ Hz}$ hum or $2000\text{ Hz}$ overtone spike.

### Test 3.2: Pitch-to-MIDI Note Segmentation & Onsets
*   **Objective:** Verify accurate conversion of vocal hums into clean MIDI `NoteOn` / `NoteOff` events.
*   **Procedure:**
    1. Feed a 3-note staccato vocal hum (e.g., C3 $\rightarrow$ E3 $\rightarrow$ G3) into the VST engine.
    2. Export generated MIDI file into DAW track.
*   **Acceptance Criteria:**
    *   Exactly 3 distinct MIDI notes are generated.
    *   No spurious 16th-note "glitch" notes between transitions.
    *   Note start timing ($T_{\text{start}}$) aligns within $\pm 15\text{ ms}$ of audio envelope attack.

### Test 3.3: Autotune Phase Integrity & Formant Check
*   **Objective:** Ensure *Signalsmith Stretch* pitch shifting introduces zero phase tearing or metallic ringing.
*   **Procedure:**
    1. Record a vocal hum off-pitch by $+40\text{ cents}$.
    2. Pass through VST autotune module with snap scale set to $100\%$ chromatic.
    3. Perform null-test / spectral analysis against original vocal.
*   **Acceptance Criteria:**
    *   Output audio pitch is centered exactly at $0.00\text{ cents}$ offset from target scale note.
    *   Formant structure remains stable without "chipmunk" or "robot" artifacts on shifts up to $\pm 300\text{ cents}$.

---

## 4. Next.js Web Admin & Audio Visualizer

### Test 4.1: Waveform & Pitch Overlay Accuracy
*   **Objective:** Verify `wavesurfer.js` canvas correctly renders peak audio data and pitch overlays.
*   **Procedure:**
    1. Load recorded `.wav` file in Next.js dashboard.
    2. Check waveform zoom, playhead tracking, and pitch curve alignment.
*   **Acceptance Criteria:** Audio playhead moves in perfect lockstep with Web Audio API playback without visual stutters ($60\text{ FPS}$).

### Test 4.2: In-Browser MIDI Auditioning
*   **Objective:** Test `@tonejs/midi` parsing and browser playback.
*   **Procedure:**
    1. Click "Audition MIDI" on any processed audio memo card.
*   **Acceptance Criteria:** `Tone.js` synth triggers correct pitch and duration matching the visual pitch graph.

---

## 5. End-to-End System Integration Matrix

| Step | Component | Action | Verification Standard |
| :--- | :--- | :--- | :--- |
| **1** | Mobile App | Record 5s vocal hum in "Tenor / Raw" preset | Valid 16-bit 44.1kHz WAV saved locally |
| **2** | Mobile App | Network sync trigger | Supabase Storage receives `.wav` file |
| **3** | Supabase | Postgres trigger / WebSocket | VST plugin receives JSON payload within 200ms |
| **4** | Desktop VST | Background WAV fetch | Local VST cache directory stores `.wav` |
| **5** | Desktop VST | YIN $F_0$ + Signalsmith Stretch | Pitch-corrected audio stem playable on DAW track |
| **6** | Desktop VST | Note segmentation | Valid `.mid` file inserted directly to DAW MIDI track |
| **7** | Next.js Web | Inspect memo on dashboard | Waveform & MIDI track preview render cleanly |