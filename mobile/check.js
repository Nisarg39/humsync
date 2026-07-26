const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');
const env = fs.readFileSync('../.env', 'utf8').split('\n').reduce((acc, line) => {
  const [key, ...val] = line.split('=');
  if (key && val.length) acc[key.trim()] = val.join('=').trim().replace(/['"]/g, '');
  return acc;
}, {});

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

async function checkLatest() {
  const { data, error } = await supabase.from('audio_memos').select('*').order('created_at', { ascending: false }).limit(1);
  if (error || !data || data.length === 0) {
    console.log("Error or no data:", error);
    return;
  }
  
  const record = data[0];
  console.log("Latest record:", record);
  
  const fileUrl = `${env.SUPABASE_URL}/storage/v1/object/public/${env.SUPABASE_STORAGE_BUCKET}/${record.storage_path}`;
  console.log("Fetching URL:", fileUrl);
  
  const res = await fetch(fileUrl);
  console.log("Response Status:", res.status, res.statusText);
  console.log("Content-Type:", res.headers.get('content-type'));
  
  const buffer = await res.arrayBuffer();
  console.log("Byte length:", buffer.byteLength);
  
  if (buffer.byteLength > 0) {
    fs.writeFileSync('downloaded_test.wav', Buffer.from(buffer));
    console.log("Saved to downloaded_test.wav");
  }
}

checkLatest();
