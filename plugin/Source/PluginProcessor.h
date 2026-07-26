#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include <ixwebsocket/IXWebSocket.h>
#include <nlohmann/json.hpp>
#include <pitch_detector.h>
#include <signalsmith-stretch.h>

class HumSyncAudioProcessor : public juce::AudioProcessor
{
public:
    HumSyncAudioProcessor();
    ~HumSyncAudioProcessor() override;

    void prepareToPlay(double sampleRate, int samplesPerBlock) override;
    void releaseResources() override;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override;

    const juce::String getName() const override;
    bool acceptsMidi() const override;
    bool producesMidi() const override;
    bool isMidiEffect() const override;
    double getTailLengthSeconds() const override;
    int getNumPrograms() override;
    int getCurrentProgram() override;
    void setCurrentProgram(int index) override;
    const juce::String getProgramName(int index) override;
    void changeProgramName(int index, const juce::String& newName) override;
    void getStateInformation(juce::MemoryBlock& destData) override;
    void setStateInformation(const void* data, int sizeInBytes) override;

    // Supabase Methods
    void connectToSupabase();
    juce::String getStatusMessage() const { return statusMessage; }

private:
    void handleWebSocketMessage(const ix::WebSocketMessagePtr& msg);
    void downloadAudioMemo(const juce::String& storagePath);

    ix::WebSocket webSocket;
    juce::String statusMessage { "Disconnected" };
    
    // Simple lock-free audio buffer reading
    juce::AudioBuffer<float> downloadedBuffer;
    
    juce::SpinLock bufferLock;
    
    std::atomic<bool> isAudioReady { false };
    std::atomic<int> playheadIndex { 0 };
    
    // --- Autotune variables ---
    float lastValidPitch = 0.0f;
    int pitchSamplesElapsed = 1024;
    std::vector<float> pitchProfile;

    // Pitch to MIDI state
    float currentMidiNote { 0.0f };
    bool isNoteOn { false };
    float envelopeFollower { 0.0f };
    int samplesSinceLastMidiEvent = 0;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(HumSyncAudioProcessor)
};
