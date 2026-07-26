#include "PluginProcessor.h"
#include "PluginEditor.h"
#include "Config.h"
#include <juce_core/juce_core.h>
#include <juce_audio_formats/juce_audio_formats.h>

using json = nlohmann::json;

HumSyncAudioProcessor::HumSyncAudioProcessor()
    : AudioProcessor(BusesProperties()
                     .withInput("Input", juce::AudioChannelSet::stereo(), true)
                     .withOutput("Output", juce::AudioChannelSet::stereo(), true))
{
    ix::initNetSystem();
    connectToSupabase();
}

HumSyncAudioProcessor::~HumSyncAudioProcessor()
{
    webSocket.stop();
    ix::uninitNetSystem();
}

const juce::String HumSyncAudioProcessor::getName() const { return "HumSync"; }
bool HumSyncAudioProcessor::acceptsMidi() const { return false; }
bool HumSyncAudioProcessor::producesMidi() const { return true; }
bool HumSyncAudioProcessor::isMidiEffect() const { return false; }
double HumSyncAudioProcessor::getTailLengthSeconds() const { return 0.0; }
int HumSyncAudioProcessor::getNumPrograms() { return 1; }
int HumSyncAudioProcessor::getCurrentProgram() { return 0; }
void HumSyncAudioProcessor::setCurrentProgram(int index) {}
const juce::String HumSyncAudioProcessor::getProgramName(int index) { return {}; }
void HumSyncAudioProcessor::changeProgramName(int index, const juce::String& newName) {}

void HumSyncAudioProcessor::prepareToPlay(double sampleRate, int samplesPerBlock)
{
    // DSP variables initialized here if needed
    currentMidiNote = 0.0f;
    isNoteOn = false;
    envelopeFollower = 0.0f;
}

void HumSyncAudioProcessor::releaseResources() {}

void HumSyncAudioProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midiMessages)
{
    juce::ScopedNoDenormals noDenormals;
    buffer.clear();
    midiMessages.clear();

    juce::SpinLock::ScopedTryLockType lock(bufferLock);
    if (!lock.isLocked()) {
        return;
    }

    if (isAudioReady.load() && downloadedBuffer.getNumSamples() > 0)
    {
        int numSamples = buffer.getNumSamples();
        int currentIdx = playheadIndex.load();
        int available = downloadedBuffer.getNumSamples() - currentIdx;
        
        if (available > 0)
        {
            int toCopy = std::min(numSamples, available);
            
            for (int channel = 0; channel < buffer.getNumChannels(); ++channel)
            {
                int sourceChan = std::min(channel, downloadedBuffer.getNumChannels() - 1);
                buffer.copyFrom(channel, 0, downloadedBuffer, sourceChan, currentIdx, toCopy);
            }
            playheadIndex.fetch_add(toCopy);
            
            float loudnessThreshold = 0.01f;
            
            // --- Pitch Detection (For MIDI) ---
            float detectedPitch = lastValidPitch;
            int pitchIndex = currentIdx / 1024;
            if (pitchIndex >= 0 && pitchIndex < pitchProfile.size()) {
                float newPitch = pitchProfile[pitchIndex];
                if (newPitch > 50.0f && newPitch < 2000.0f) {
                    detectedPitch = newPitch;
                    lastValidPitch = newPitch;
                }
            }
            
            float shiftRatio = 1.0f;
            if (detectedPitch > 50.0f && detectedPitch < 2000.0f)
            {
                // Snap to nearest MIDI note
                float midiFloat = 69.0f + 12.0f * std::log2(detectedPitch / 440.0f);
                float snappedMidi = std::round(midiFloat); // Snap to nearest Chromatic semitone
                
                // --- Envelope Tracking & MIDI Generation ---
                float rms = buffer.getRMSLevel(0, 0, toCopy);
                envelopeFollower = 0.1f * rms + 0.9f * envelopeFollower; // 1-pole filter
                
                float threshold = juce::Decibels::decibelsToGain(-40.0f);
                
                samplesSinceLastMidiEvent += toCopy;
                
                if (samplesSinceLastMidiEvent > 2205) { // ~50ms debounce
                    if (envelopeFollower > threshold && !isNoteOn)
                    {
                        currentMidiNote = snappedMidi;
                        isNoteOn = true;
                        midiMessages.addEvent(juce::MidiMessage::noteOn(1, (int)currentMidiNote, 1.0f), 0);
                        samplesSinceLastMidiEvent = 0;
                    }
                    else if (envelopeFollower <= (threshold * 0.8f) && isNoteOn) // slight hysteresis
                    {
                        isNoteOn = false;
                        midiMessages.addEvent(juce::MidiMessage::noteOff(1, (int)currentMidiNote, 1.0f), 0);
                        samplesSinceLastMidiEvent = 0;
                    }
                    else if (isNoteOn && std::abs(snappedMidi - currentMidiNote) >= 0.5f)
                    {
                        // Pitch changed while note is held down -> re-trigger
                        midiMessages.addEvent(juce::MidiMessage::noteOff(1, (int)currentMidiNote, 1.0f), 0);
                        currentMidiNote = snappedMidi;
                        midiMessages.addEvent(juce::MidiMessage::noteOn(1, (int)currentMidiNote, 1.0f), 0);
                        samplesSinceLastMidiEvent = 0;
                    }
                }
            }
            else if (isNoteOn)
            {
                isNoteOn = false;
                midiMessages.addEvent(juce::MidiMessage::noteOff(1, (int)currentMidiNote, 1.0f), 0);
            }
        }
        else
        {
            if (isNoteOn)
            {
                isNoteOn = false;
                midiMessages.addEvent(juce::MidiMessage::noteOff(1, (int)currentMidiNote, 1.0f), 0);
            }
        }
    }
}

juce::AudioProcessorEditor* HumSyncAudioProcessor::createEditor()
{
    return new HumSyncAudioProcessorEditor(*this);
}

bool HumSyncAudioProcessor::hasEditor() const { return true; }
void HumSyncAudioProcessor::getStateInformation(juce::MemoryBlock& destData) {}
void HumSyncAudioProcessor::setStateInformation(const void* data, int sizeInBytes) {}

void HumSyncAudioProcessor::connectToSupabase()
{
    juce::String url = juce::String(ENV_SUPABASE_URL).replace("https://", "wss://") + 
                       "/realtime/v1/websocket?apikey=" + juce::String(ENV_SUPABASE_ANON_KEY) + "&vsn=1.0.0";
    
    webSocket.setUrl(url.toStdString());
    
    webSocket.setOnMessageCallback([this](const ix::WebSocketMessagePtr& msg) {
        handleWebSocketMessage(msg);
    });

    // We will let ixwebsocket handle auto-reconnects
    webSocket.start();
}

void HumSyncAudioProcessor::handleWebSocketMessage(const ix::WebSocketMessagePtr& msg)
{
    if (msg->type == ix::WebSocketMessageType::Open)
    {
        statusMessage = "Connected to Supabase. Joining channel...";
        
        json joinMsg = {
            {"topic", "realtime:public:audio_memos"},
            {"event", "phx_join"},
            {"payload", {
                {"config", {
                    {"postgres_changes", {{
                        {"event", "INSERT"},
                        {"schema", "public"},
                        {"table", "audio_memos"}
                    }}}
                }}
            }},
            {"ref", "1"}
        };
        
        webSocket.send(joinMsg.dump());
    }
    else if (msg->type == ix::WebSocketMessageType::Message)
    {
        std::cout << "WS MESSAGE: " << msg->str << std::endl;
        try {
            auto j = json::parse(msg->str);
            if (j.contains("event") && j["event"] == "postgres_changes")
            {
                if (j.contains("payload") && j["payload"].contains("data") && j["payload"]["data"].contains("record"))
                {
                    auto record = j["payload"]["data"]["record"];
                    if (record.contains("storage_path"))
                    {
                        std::string path = record["storage_path"].get<std::string>();
                        statusMessage = "Received Memo! Downloading...";
                        downloadAudioMemo(juce::String(path));
                    }
                }
            }
            else if (j.contains("event") && j["event"] == "phx_reply")
            {
                statusMessage = "Listening for Mobile Audio...";
            }
        }
        catch (const std::exception& e) {
            juce::Logger::writeToLog("JSON Parse Error: " + juce::String(e.what()));
        }
    }
}

void HumSyncAudioProcessor::downloadAudioMemo(const juce::String& storagePath)
{
    double startTime = juce::Time::getMillisecondCounterHiRes();
    
    juce::String dlUrl = juce::String(ENV_SUPABASE_URL) + "/storage/v1/object/public/" + juce::String(ENV_SUPABASE_STORAGE_BUCKET) + "/" + storagePath;
    
    juce::URL url(dlUrl);
    juce::MemoryBlock memBlock;
    
    if (url.readEntireBinaryStream(memBlock))
    {
        std::unique_ptr<juce::InputStream> stream = std::make_unique<juce::MemoryInputStream>(memBlock, false);
        
        juce::WavAudioFormat wavFormat;
        std::unique_ptr<juce::AudioFormatReader> reader(wavFormat.createReaderFor(stream.release(), true));
        
        if (reader != nullptr)
        {
            juce::AudioBuffer<float> tempBuffer((int)reader->numChannels, (int)reader->lengthInSamples);
            reader->read(&tempBuffer, 0, (int)reader->lengthInSamples, 0, true, true);
            
            // --- Offline Pitch Detection & Autotuning ---
            int totalSamples = (int)reader->lengthInSamples;
            std::vector<float> tempPitchProfile;
            
            juce::AudioBuffer<float> autotunedBuffer((int)reader->numChannels, totalSamples);
            autotunedBuffer.clear();
            
            if (totalSamples > 2048) {
                adamski::PitchYIN localPitchDetector(getSampleRate() > 0 ? getSampleRate() : 44100.0, 1024);
                signalsmith::stretch::SignalsmithStretch<float> localStretch;
                localStretch.presetDefault((int)reader->numChannels, getSampleRate() > 0 ? getSampleRate() : 44100.0);
                
                const float* readPtr = tempBuffer.getReadPointer(0);
                float lastValidOfflinePitch = 0.0f;
                
                int chunkSize = 1024;
                for (int i = 0; i < totalSamples; i += chunkSize) {
                    int toCopy = std::min(chunkSize, totalSamples - i);
                    
                    // Pitch Detection
                    float detectedPitch = lastValidOfflinePitch;
                    if (i <= totalSamples - 2048) {
                        float pitch = localPitchDetector.getPitchInHz(readPtr + i);
                        tempPitchProfile.push_back(pitch);
                        if (pitch > 50.0f && pitch < 2000.0f) {
                            detectedPitch = pitch;
                            lastValidOfflinePitch = pitch;
                        }
                    } else if (!tempPitchProfile.empty()) {
                        detectedPitch = lastValidOfflinePitch;
                    }
                    
                    // Pitch Correction Ratio
                    float shiftRatio = 1.0f;
                    if (detectedPitch > 50.0f && detectedPitch < 2000.0f) {
                        float midiFloat = 69.0f + 12.0f * std::log2(detectedPitch / 440.0f);
                        float snappedMidi = std::round(midiFloat);
                        float targetFreq = 440.0f * std::pow(2.0f, (snappedMidi - 69.0f) / 12.0f);
                        shiftRatio = targetFreq / detectedPitch;
                    }
                    
                    // Process Autotune Chunk
                    localStretch.setTransposeFactor(shiftRatio);
                    
                    std::vector<const float*> readPointers;
                    std::vector<float*> writePointers;
                    for (int ch = 0; ch < tempBuffer.getNumChannels(); ++ch) {
                        readPointers.push_back(tempBuffer.getReadPointer(ch, i));
                        writePointers.push_back(autotunedBuffer.getWritePointer(ch, i));
                    }
                    
                    localStretch.process(readPointers.data(), toCopy, writePointers.data(), toCopy);
                }
            } else {
                for (int ch = 0; ch < tempBuffer.getNumChannels(); ++ch) {
                    autotunedBuffer.copyFrom(ch, 0, tempBuffer, ch, 0, totalSamples);
                }
            }
            
            float rms = autotunedBuffer.getRMSLevel(0, 0, autotunedBuffer.getNumSamples());
            
            {
                juce::SpinLock::ScopedLockType lock(bufferLock);
                downloadedBuffer = std::move(autotunedBuffer);
                pitchProfile = std::move(tempPitchProfile);
                playheadIndex.store(0);
                isAudioReady.store(true);
            }
            
            double elapsedMs = juce::Time::getMillisecondCounterHiRes() - startTime;
            statusMessage = "Audio Downloaded in " + juce::String(elapsedMs, 1) + " ms\n" +
                            "Samples: " + juce::String(reader->lengthInSamples) + " | RMS: " + juce::String(rms, 3);
        }
        else
        {
            statusMessage = "Failed to parse WAV file. Size: " + juce::String(memBlock.getSize());
        }
    }
    else
    {
        statusMessage = "Failed to download from Supabase.";
    }
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new HumSyncAudioProcessor();
}
