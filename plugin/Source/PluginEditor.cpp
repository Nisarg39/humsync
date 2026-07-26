#include "PluginProcessor.h"
#include "PluginEditor.h"

HumSyncAudioProcessorEditor::HumSyncAudioProcessorEditor(HumSyncAudioProcessor& p)
    : AudioProcessorEditor(&p), processor(p)
{
    setSize(400, 200);

    statusLabel.setJustificationType(juce::Justification::centred);
    statusLabel.setColour(juce::Label::textColourId, juce::Colours::white);
    statusLabel.setFont(juce::FontOptions(18.0f).withStyle("Bold"));
    addAndMakeVisible(statusLabel);

    startTimerHz(10); // Check status 10 times a second
}

HumSyncAudioProcessorEditor::~HumSyncAudioProcessorEditor()
{
    stopTimer();
}

void HumSyncAudioProcessorEditor::paint(juce::Graphics& g)
{
    // Minimalist Dark UI
    g.fillAll(juce::Colour(0xff121212)); 
    
    g.setColour(juce::Colours::teal);
    g.drawRect(getLocalBounds(), 2);
}

void HumSyncAudioProcessorEditor::resized()
{
    statusLabel.setBounds(getLocalBounds().reduced(20));
}

void HumSyncAudioProcessorEditor::timerCallback()
{
    juce::String currentStatus = processor.getStatusMessage();
    if (statusLabel.getText() != currentStatus)
    {
        statusLabel.setText(currentStatus, juce::dontSendNotification);
    }
}
