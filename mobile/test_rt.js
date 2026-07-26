const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const env = fs.readFileSync('../.env', 'utf8').split('\n').reduce((acc, line) => {
  const [key, ...val] = line.split('=');
  if (key && val.length) acc[key.trim()] = val.join('=').trim().replace(/['"]/g, '');
  return acc;
}, {});

const supabaseUrl = env.SUPABASE_URL;
const supabaseKey = env.SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

console.log("Listening for inserts on audio_memos...");
supabase
  .channel('test-channel')
  .on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'audio_memos' },
    (payload) => {
      console.log('RECEIVED INSERT!', payload);
      process.exit(0);
    }
  )
  .subscribe((status) => {
    console.log("Subscription status:", status);
    if (status === 'SUBSCRIBED') {
      setTimeout(async () => {
         console.log("Inserting dummy row...");
         const { error } = await supabase.from('audio_memos').insert({
             storage_path: 'test_realtime.wav',
             duration: 1.5,
             status: 'uploaded'
         });
         if (error) console.error("Insert Error:", error);
      }, 2000);
    }
  });
