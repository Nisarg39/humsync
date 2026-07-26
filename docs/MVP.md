MVP Audio-to-VST
# Project Blueprint: Instant Audio-to-VST Sync Ecosystem (v3: Direct-to-Database Architecture)

## 1. Executive Summary
This project outlines a "Zero-Server" music production workflow bridging a mobile device, a desktop DAW, and an admin web layer. The core architectural philosophy of this MVP is **Direct-to-Database**. To maximize speed and minimize infrastructure overhead, the system is designed to require the absolute minimum number of API calls. The client applications (React Native Expo and JUCE VST) interact directly with the database, utilizing PostgreSQL's native features to handle security and logic, entirely bypassing traditional middle-tier server APIs.

## 2. Technical Architecture & Stack

### Frontend: Mobile Application
*   **Framework:** React Native (Expo)
*   **Purpose:** Rapid, zero-friction interface for audio capture.
*   **Data Access:** Direct interaction with Supabase Data API (PostgREST) and Storage API.

### Plugin: Desktop Environment
*   **Framework:** JUCE C++ (Native Apple Silicon ARM64)
*   **Purpose:** Operates inside the DAW as a receiver.
*   **Network Handling:** Direct WebSocket connection to Supabase Realtime and direct HTTP GET for Storage using JUCE native networking.

### Backend: The Direct Database Layer (Supabase)
*   **Platform:** Supabase (Mumbai `ap-south-1` region) behind a Cloudflare Worker proxy (to bypass ISP DNS blocks in India).
*   **Database (PostgreSQL):** Stores metadata. All CRUD operations happen directly from the client.
*   **Row Level Security (RLS):** Replaces the traditional server API security layer. Access control is enforced directly by the database engine [cite: 1.1.1, 1.1.4].
*   **Database Triggers & Functions (PL/pgSQL):** All automated backend logic (e.g., auto-cleanup, data validation) runs directly inside Postgres via triggers, eliminating the need for serverless functions or API endpoints [cite: 1.1.10].

### Web Admin & Exceptional API Layer
*   **Framework:** Next.js (App Router)
*   **Purpose:** Provides a web dashboard (using `@supabase/ssr` for secure cookie auth) and houses API Routes.
*   **Strict API Constraint:** Next.js API routes or Edge Functions are strictly reserved **only** for operations that cannot securely execute inside the database (e.g., interacting with external third-party services that require hidden secret keys) [cite: 1.1.8].

## 3. The Minimal-API Sync Workflow

1.  **Direct Auth:** Mobile and VST authenticate directly with Supabase Auth (via standard client libraries/REST) to receive a JWT [cite: 1.1.2, 1.1.8]. No custom auth server is used.
2.  **Direct Upload:** The mobile app uploads the `.wav` directly to the Supabase Storage bucket. RLS policies instantly verify the JWT signature [cite: 1.1.8].
3.  **Direct Insert:** The mobile app executes a direct `INSERT` command to the Postgres `audio_ideas` table.
4.  **Database-Level Trigger (Optional Logic):** If metadata needs formatting, a Postgres Trigger formats the data entirely within the DB engine before committing the row [cite: 1.1.10].
5.  **Direct Broadcast:** Supabase Realtime detects the commit and broadcasts the payload. Realtime RLS policies ensure the VST only receives its owner's data.
6.  **Direct Download:** The JUCE VST uses standard C++ HTTP to pull the `.wav` straight from the Storage bucket.

## 4. MVP Implementation Phases

### Phase 1: The Database as the Backend
*   Deploy Supabase (Mumbai) and the Cloudflare Proxy.
*   Configure the database schema and write strict RLS policies (e.g., `USING (user_id = auth.uid())`) [cite: 1.1.3].
*   Write PL/pgSQL database triggers for any required data manipulation, ensuring no external API logic is needed [cite: 1.1.10].

### Phase 2: Client Integration (Mobile & VST)
*   Build the React Native Expo app, utilizing the Supabase JS client to perform direct database inserts and storage uploads.
*   Build the JUCE C++ plugin, implementing standard HTTP/WebSocket requests with the Auth JWT attached in the headers to talk directly to the Supabase APIs.

### Phase 3: The Exceptional Next.js Layer
*   Initialize Next.js App Router for web administration.
*   Implement secure server-side auth using `@supabase/ssr`.
*   Only create Next.js API routes if a specific feature absolutely requires hiding a non-Supabase secret key.

## 5. Next Steps for Development
1.  **Database SQL Initialization:** Draft the precise SQL commands for table creation, RLS policies, and Postgres triggers [cite: 1.1.1].
2.  **IDE Context:** Feed this v3 specification into your AI coding assistant to ensure it understands the strict "Direct-to-Database" constraints and does not generate unnecessary API middle-layers.