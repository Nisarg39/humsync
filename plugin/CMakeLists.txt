cmake_minimum_required(VERSION 3.20)
project(HumSync VERSION 1.0.0)

# 1. Parse .env file securely
file(STRINGS ".env" ENV_STRINGS)
foreach(ENV_VAR ${ENV_STRINGS})
    if(ENV_VAR MATCHES "^([^#][^=]+)=(.*)$")
        string(STRIP "${CMAKE_MATCH_1}" ENV_KEY)
        string(STRIP "${CMAKE_MATCH_2}" ENV_VAL)
        set(${ENV_KEY} "${ENV_VAL}")
    endif()
endforeach()

# 2. Inject environment variables into a generated C++ header
configure_file(Source/Config.h.in ${CMAKE_CURRENT_BINARY_DIR}/Config.h @ONLY)

# 3. Fetch dependencies (JUCE, JSON, ixwebsocket)
include(FetchContent)

# Fetch JUCE
FetchContent_Declare(
    juce
    URL https://github.com/juce-framework/JUCE/archive/refs/tags/8.0.9.zip
)
FetchContent_MakeAvailable(juce)

# Fetch nlohmann/json
FetchContent_Declare(
    json
    URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.tar.xz
)
FetchContent_MakeAvailable(json)

# Fetch ixwebsocket for Realtime connection
set(USE_TLS ON CACHE BOOL "" FORCE)
set(USE_APPLE_SSL ON CACHE BOOL "" FORCE)
FetchContent_Declare(
    ixwebsocket
    GIT_REPOSITORY https://github.com/machinezone/IXWebSocket.git
    GIT_TAG        master
)
FetchContent_MakeAvailable(ixwebsocket)

# Fetch signalsmith-stretch (Header only)
FetchContent_Declare(
    signalsmith_stretch
    GIT_REPOSITORY https://github.com/Signalsmith-Audio/signalsmith-stretch.git
    GIT_TAG        main
)
FetchContent_MakeAvailable(signalsmith_stretch)


# Fetch adamski audio_fft
FetchContent_Declare(
    audio_fft
    GIT_REPOSITORY https://github.com/adamski/audio_fft.git
    GIT_TAG        master
    SOURCE_DIR     ${CMAKE_CURRENT_BINARY_DIR}/_deps/audio_fft
)
FetchContent_MakeAvailable(audio_fft)

# Fetch adamski pitch_detector
FetchContent_Declare(
    pitch_detector
    GIT_REPOSITORY https://github.com/adamski/pitch_detector.git
    GIT_TAG        master
    SOURCE_DIR     ${CMAKE_CURRENT_BINARY_DIR}/_deps/pitch_detector
)
FetchContent_MakeAvailable(pitch_detector)

juce_add_module(${audio_fft_SOURCE_DIR})
juce_add_module(${pitch_detector_SOURCE_DIR})

# 4. Define JUCE Plugin
juce_add_plugin(HumSync
    IS_SYNTH FALSE
    NEEDS_MIDI_INPUT FALSE
    NEEDS_MIDI_OUTPUT TRUE
    IS_MIDI_EFFECT FALSE
    FORMATS VST3 AU Standalone
    PRODUCT_NAME "HumSync"
)

# 5. Add Source files
target_sources(HumSync
    PRIVATE
        Source/PluginProcessor.cpp
        Source/PluginEditor.cpp
)

# 6. Include directories and link libraries
target_include_directories(HumSync PRIVATE 
    ${CMAKE_CURRENT_BINARY_DIR}
    ${signalsmith_stretch_SOURCE_DIR}
    ${CMAKE_CURRENT_BINARY_DIR}/_deps/signalsmith-linear-src
    ${pitch_detector_SOURCE_DIR}
    ${audio_fft_SOURCE_DIR}
)

target_compile_definitions(HumSync
    PUBLIC
        JUCE_VST3_CAN_REPLACE_VST2=0
)

target_link_libraries(HumSync
    PRIVATE
        juce::juce_audio_utils
        juce::juce_audio_formats
        nlohmann_json::nlohmann_json
        ixwebsocket
        audio_fft
        pitch_detector
        signalsmith-stretch
)
