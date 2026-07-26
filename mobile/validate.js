const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://lrieeubzbyvyawxgjkzb.supabase.co';
// Need the actual service key from .env to bypass RLS if it's not public
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_ohlG7klrw7fHXNtc_IEFxw_Wxol7qF5';

const supabase = createClient(supabaseUrl, supabaseKey);

async function downloadLatest() {
  const { data: files, error } = await supabase
    .storage
    .from('memos')
    .list('', {
      limit: 1,
      sortBy: { column: 'created_at', order: 'desc' }
    });

  if (error || !files || files.length === 0) {
    console.error('Error listing files or no files found:', error);
    return;
  }

  const latestFile = files[0].name;
  console.log(`Found latest file: ${latestFile}`);

  const { data: fileData, error: dlError } = await supabase
    .storage
    .from('memos')
    .download(latestFile);

  if (dlError) {
    console.error('Error downloading:', dlError);
    return;
  }

  const arrayBuffer = await fileData.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  
  const dest = '/tmp/latest_memo.wav';
  fs.writeFileSync(dest, buffer);
  console.log(`Downloaded successfully to ${dest}`);
}

downloadLatest();
