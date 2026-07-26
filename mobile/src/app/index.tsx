import { View, Text, Pressable, Alert, StyleSheet, Platform, PermissionsAndroid } from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { AudioRecorder, FileFormat, FileDirectory, BitDepth } from 'react-native-audio-api';
import { supabase } from '../utils/supabase';

export default function Index() {
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [duration, setDuration] = useState(0);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    recorderRef.current = new AudioRecorder();
    recorderRef.current.enableFileOutput({
      format: FileFormat.Wav,
      directory: FileDirectory.Cache,
      fileNamePrefix: 'humsync_memo',
      channelCount: 1,
      preset: {
        sampleRate: 44100,
        bitDepth: BitDepth.Bit16,
        bitRate: 705600,
        iosQuality: 4,
        flacCompressionLevel: 0
      }
    });

    return () => {
      if (recorderRef.current?.isRecording()) {
        recorderRef.current.stop();
      }
    };
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'HumSync needs access to your microphone to record audio.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true; // iOS handles automatically via Info.plist config
  };

  const handlePressIn = async () => {
    if (!recorderRef.current) return;
    try {
      const hasPermission = await requestPermissions();
      if (!hasPermission) {
        Alert.alert('Permission Denied', 'Microphone permission is required.');
        return;
      }

      const result = await recorderRef.current.start();
      if (result.status === 'error') {
        Alert.alert('Recording failed to start', result.message);
        return;
      }
      
      setIsRecording(true);
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } catch (e: any) {
      Alert.alert('Recording failed', e.message);
    }
  };

  const handlePressOut = async () => {
    if (!recorderRef.current || !isRecording) return;
    try {
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      
      const result = await recorderRef.current.stop();
      if (result.status === 'success' && result.paths.length > 0) {
        uploadToSupabase(result.paths[0], result.duration);
      } else {
        throw new Error(result.status === 'error' ? result.message : 'No file generated');
      }
    } catch (e: any) {
      Alert.alert('Failed to stop recording', e.message);
    }
  };

  const uploadToSupabase = async (filePath: string, recordedDuration: number) => {
    setIsUploading(true);
    try {
      const fileUri = filePath.startsWith('file://') ? filePath : `file://${filePath}`;
      const fileName = `memo_${Date.now()}.wav`;
      
      const formData = new FormData();
      formData.append('file', {
        uri: fileUri,
        type: 'audio/wav',
        name: fileName,
      } as any);
      
      const { data, error } = await supabase.storage
        .from('memos')
        .upload(fileName, formData);
        
      if (error) throw error;
      
      const { error: dbError } = await supabase
        .from('audio_memos')
        .insert({
          storage_path: data.path,
          duration: recordedDuration
        });
        
      if (dbError) throw dbError;

      Alert.alert('Success', 'Memo uploaded successfully!');
    } catch (e: any) {
      Alert.alert('Upload Failed', e.message);
    } finally {
      setIsUploading(false);
      setDuration(0);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `00:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <View className="flex-1 items-center justify-center bg-[#121212]">
      <View className="p-8 bg-[#1E1E24] rounded-2xl items-center border border-zinc-800 w-[90%] max-w-sm shadow-[0_10px_15px_rgba(0,0,0,0.5)]">
        <Text className="text-zinc-200 text-2xl font-bold mb-2">HumSync</Text>
        <Text className="text-zinc-400 text-center mb-8">
          {isUploading ? 'Uploading to Supabase...' : 'Press and hold the button below to start capturing audio.'}
        </Text>

        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={isUploading}
          className={`w-32 h-32 rounded-full items-center justify-center active:scale-95 transition-transform ${
            isRecording 
              ? 'bg-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)]' 
              : 'bg-teal-500 shadow-[0_0_20px_rgba(20,184,166,0.5)]'
          } ${isUploading ? 'opacity-50' : 'opacity-100'}`}
        >
          <Text className="text-[#121212] font-bold text-lg">
            {isRecording ? 'Recording...' : (isUploading ? 'Wait...' : 'Hold to Record')}
          </Text>
        </Pressable>
        
        <Text className="text-zinc-500 mt-8 text-sm font-mono">
          {formatTime(duration)}
        </Text>
      </View>
    </View>
  );
}
