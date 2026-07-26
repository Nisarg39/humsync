/**
 * HumSync Phase 1.1 — Supabase Verification Script
 * =================================================
 * Validates that the database table and storage bucket are correctly
 * configured by running the acceptance criteria from the execution roadmap:
 *
 *   1. INSERT + SELECT on `audio_memos` table via PostgREST
 *   2. Upload a dummy .wav file to the `memos` storage bucket
 *   3. Download the uploaded file to verify round-trip integrity
 *   4. Clean up all test data
 *
 * Usage:
 *   npm run verify              # run all tests
 *   npm run verify:db           # database tests only
 *   npm run verify:storage      # storage tests only
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { Buffer } from 'node:buffer';

// ─── Config ──────────────────────────────────────────────────────────────────

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'memos';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// Use the service role key for POC verification (bypasses RLS)
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const args = process.argv.slice(2);
const dbOnly = args.includes('--db-only');
const storageOnly = args.includes('--storage-only');
const runAll = !dbOnly && !storageOnly;

let passed = 0;
let failed = 0;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function pass(label) {
  passed++;
  console.log(`  ✅ ${label}`);
}

function fail(label, detail) {
  failed++;
  console.error(`  ❌ ${label}`);
  if (detail) console.error(`     → ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
}

/**
 * Generate a minimal valid WAV file header + silence data.
 * 16-bit / 44100 Hz / Mono / 1 second of silence.
 */
function generateTestWav(durationSeconds = 1) {
  const sampleRate = 44100;
  const bitsPerSample = 16;
  const channels = 1;
  const bytesPerSample = bitsPerSample / 8;
  const numSamples = sampleRate * durationSeconds * channels;
  const dataSize = numSamples * bytesPerSample;
  const headerSize = 44;

  const buffer = Buffer.alloc(headerSize + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);           // chunk size
  buffer.writeUInt16LE(1, 20);            // PCM format
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * channels * bytesPerSample, 28); // byte rate
  buffer.writeUInt16LE(channels * bytesPerSample, 32);              // block align
  buffer.writeUInt16LE(bitsPerSample, 34);

  // data chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  // Audio data is all zeros (silence) — already zeroed by Buffer.alloc

  return buffer;
}

// ─── Test: Database INSERT + SELECT ──────────────────────────────────────────

async function testDatabase() {
  console.log('\n🗄️  Database Tests (audio_memos table)');
  console.log('  ─────────────────────────────────────');

  const testRow = {
    storage_path: 'test/verify_hum_test.wav',
    filename: 'verify_hum_test.wav',
    duration: 3.5,
    sample_rate: 44100,
    channels: 1,
    bit_depth: 16,
    scale: 'C_MAJOR',
    status: 'uploaded',
  };

  // Test 1: INSERT
  const { data: insertData, error: insertError } = await supabase
    .from('audio_memos')
    .insert(testRow)
    .select()
    .single();

  if (insertError) {
    fail('INSERT into audio_memos', insertError.message);
    return;
  }
  pass('INSERT into audio_memos');

  const insertedId = insertData.id;

  // Test 2: Verify returned data matches
  const checks = [
    ['id is UUID', /^[0-9a-f]{8}-/.test(insertedId)],
    ['storage_path matches', insertData.storage_path === testRow.storage_path],
    ['duration matches', insertData.duration === testRow.duration],
    ['sample_rate = 44100', insertData.sample_rate === 44100],
    ['channels = 1 (mono)', insertData.channels === 1],
    ['bit_depth = 16', insertData.bit_depth === 16],
    ['scale matches', insertData.scale === testRow.scale],
    ['status = uploaded', insertData.status === 'uploaded'],
    ['created_at is set', !!insertData.created_at],
    ['updated_at is set', !!insertData.updated_at],
  ];

  for (const [label, ok] of checks) {
    ok ? pass(label) : fail(label);
  }

  // Test 3: SELECT by ID
  const { data: selectData, error: selectError } = await supabase
    .from('audio_memos')
    .select('*')
    .eq('id', insertedId)
    .single();

  if (selectError) {
    fail('SELECT by ID', selectError.message);
  } else if (selectData.id === insertedId) {
    pass('SELECT by ID');
  } else {
    fail('SELECT by ID', 'returned ID does not match');
  }

  // Test 4: UPDATE (verify updated_at trigger)
  // Small delay to ensure timestamp differs
  await new Promise((r) => setTimeout(r, 1100));
  const { data: updateData, error: updateError } = await supabase
    .from('audio_memos')
    .update({ status: 'processing' })
    .eq('id', insertedId)
    .select()
    .single();

  if (updateError) {
    fail('UPDATE status + updated_at trigger', updateError.message);
  } else if (
    updateData.status === 'processing' &&
    new Date(updateData.updated_at) > new Date(updateData.created_at)
  ) {
    pass('UPDATE status + updated_at trigger fires');
  } else {
    fail('UPDATE status + updated_at trigger', 'updated_at did not change');
  }

  // Cleanup
  const { error: deleteError } = await supabase
    .from('audio_memos')
    .delete()
    .eq('id', insertedId);

  if (deleteError) {
    fail('DELETE cleanup', deleteError.message);
  } else {
    pass('DELETE cleanup (test data removed)');
  }
}

// ─── Test: Storage Bucket Upload + Download ──────────────────────────────────

async function testStorage() {
  console.log('\n📦 Storage Tests (memos bucket)');
  console.log('  ─────────────────────────────');

  const testPath = 'test/verify_test_hum.wav';
  const wavBuffer = generateTestWav(1); // 1 second of silence

  // Test 1: Upload .wav file
  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(testPath, wavBuffer, {
      contentType: 'audio/wav',
      upsert: true,
    });

  if (uploadError) {
    fail('Upload .wav to memos bucket', uploadError.message);
    return;
  }
  pass(`Upload .wav to memos bucket (${wavBuffer.length} bytes)`);

  // Test 2: Download and verify round-trip
  const { data: downloadData, error: downloadError } = await supabase.storage
    .from(BUCKET)
    .download(testPath);

  if (downloadError) {
    fail('Download .wav from memos bucket', downloadError.message);
  } else {
    const downloadBuffer = Buffer.from(await downloadData.arrayBuffer());

    // Verify WAV header
    const riffHeader = downloadBuffer.toString('ascii', 0, 4);
    const waveMarker = downloadBuffer.toString('ascii', 8, 12);
    const sampleRate = downloadBuffer.readUInt32LE(24);
    const bitsPerSample = downloadBuffer.readUInt16LE(34);
    const numChannels = downloadBuffer.readUInt16LE(22);

    const wavChecks = [
      ['Download successful', true],
      ['File size matches upload', downloadBuffer.length === wavBuffer.length],
      ['RIFF header valid', riffHeader === 'RIFF'],
      ['WAVE marker valid', waveMarker === 'WAVE'],
      ['Sample rate = 44100 Hz', sampleRate === 44100],
      ['Bit depth = 16-bit', bitsPerSample === 16],
      ['Channels = 1 (Mono)', numChannels === 1],
    ];

    for (const [label, ok] of wavChecks) {
      ok ? pass(label) : fail(label);
    }
  }

  // Test 3: List files in bucket
  const { data: listData, error: listError } = await supabase.storage
    .from(BUCKET)
    .list('test');

  if (listError) {
    fail('List files in bucket', listError.message);
  } else {
    const found = listData.some((f) => f.name === 'verify_test_hum.wav');
    found ? pass('List files — test file found') : fail('List files — test file not found');
  }

  // Cleanup
  const { error: removeError } = await supabase.storage
    .from(BUCKET)
    .remove([testPath]);

  if (removeError) {
    fail('Delete test file cleanup', removeError.message);
  } else {
    pass('Delete test file cleanup (test data removed)');
  }
}

// ─── Test: Realtime channel availability ─────────────────────────────────────

async function testRealtime() {
  console.log('\n⚡ Realtime Tests (WebSocket subscription)');
  console.log('  ──────────────────────────────────────────');

  return new Promise((resolve) => {
    let subscriptionWorked = false;

    const channel = supabase
      .channel('verify-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'audio_memos' },
        (payload) => {
          subscriptionWorked = true;
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          pass('Realtime channel subscription active (audio_memos INSERT listener)');
          channel.unsubscribe();
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          fail('Realtime channel subscription', status);
          resolve();
        }
      });

    // Timeout after 8 seconds
    setTimeout(() => {
      if (!subscriptionWorked) {
        channel.unsubscribe();
        fail('Realtime channel subscription', 'Timed out after 8s');
        resolve();
      }
    }, 8000);
  });
}

// ─── Run ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║  HumSync Phase 1.1 — Supabase Verification      ║');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log(`  Supabase URL: ${SUPABASE_URL}`);
  console.log(`  Bucket: ${BUCKET}`);

  if (runAll || dbOnly) await testDatabase();
  if (runAll || storageOnly) await testStorage();
  if (runAll) await testRealtime();

  console.log('\n══════════════════════════════════════════════════');
  console.log(`  Results: ${passed} passed, ${failed} failed`);
  console.log('══════════════════════════════════════════════════\n');

  // Exit with error code if any tests failed
  if (failed > 0) process.exit(1);

  // Cleanly exit (closes WebSocket connections)
  process.exit(0);
}

main().catch((err) => {
  console.error('💥 Unexpected error:', err);
  process.exit(1);
});
