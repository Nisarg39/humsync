Things left to plan
# HumSync - Remaining Technical & Operational Roadmap

This document outlines the remaining architectural, technical, and operational topics required to complete the pre-development planning phase for **HumSync**. 

---

## 1. Database Schema & Row Level Security (RLS)
*   **Table Structures:** Define the primary PostgreSQL tables (`users`, `devices`, `recordings`, `tags`) with explicit data types, foreign key constraints, and default values.
*   **Row Level Security (RLS) Policies:** Write granular SQL policies ensuring absolute multi-tenant data isolation so User A's VST cannot query or download User B's audio stems.
*   **Automated Storage Maintenance:** Draft PostgreSQL functions/triggers or cron jobs to enforce Supabase free tier constraints (e.g., auto-deleting or archiving raw audio files older than 30 days or purging exceeding egress allocations).

---

## 2. JUCE C++ VST Architecture
*   **Build System Configuration:** Set up the `CMakeLists.txt` / JUCE Projucer template for cross-platform compilation (VST3 and AU formats for macOS/Windows).
*   **C++ Networking Layer:** Design the native HTTP/WebSocket client using JUCE's `URL` / `WebInputStream` or `libcurl` to maintain an active Supabase Realtime subscription.
*   **DAW Drag-and-Drop Operations:** Implement JUCE's `performExternalDragDropOfFiles` API to enable seamless dragging of generated `.wav` stems and `.mid` clips directly onto Ableton Live, FL Studio, Logic Pro, and Cubase arrangement grids.

---

## 3. Authentication & Device Pairing Flow
*   **Desktop-Mobile Pairing:** Architect a frictionless pairing mechanism (e.g., 6-digit short-lived OTP or QR code scan via Next.js/Mobile) to authorize the desktop VST without requiring password entry inside a DAW.
*   **Secure Token Storage:** Plan cross-platform persistence for Supabase JWTs:
    *   *Mobile:* React Native Keychain / EncryptedSharedPreferences.
    *   *Desktop:* OS Native Credential Store (macOS Keychain / Windows Credential Manager).

---

## 4. Offline Storage & Edge Case Handling
*   **Mobile Queueing System:** Implement an offline recording queue in SQLite / AsyncStorage so producers can capture voice memos off-grid, with automatic background sync workers triggering upon network reconnection.
*   **VST Local Cache Management:** Define local temp directory cleanup logic inside the C++ plugin to prevent disk bloat from downloaded stems while avoiding broken DAW project references.

---

## 5. Deployment, Licensing & Distribution
*   **JUCE Framework Licensing:** Determine open-source (AGPLv3) vs. commercial JUCE license requirements.
*   **Steinberg VST3 Agreement:** Outline steps for registering under the Steinberg VST3 Developer Agreement.
*   **Code Signing & Notarization:** Configure Apple Developer certificates and macOS notarization toolchains (`gon` / `codesign`) to bypass gatekeeper warnings when users load the plugin into their DAW on Apple Silicon/Intel hardware.