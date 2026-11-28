import type { QueueTrack } from "@/stores/queue";
import { formatSampleRate, identifyAudioQuality } from "@/utils/audioCodec";

describe("audioCodec", () => {
  describe("formatSampleRate", () => {
    it("formats Hz into clean kHz strings", () => {
      expect(formatSampleRate(44100)).toBe("44.1");
      expect(formatSampleRate(48000)).toBe("48");
      expect(formatSampleRate(96000)).toBe("96");
      expect(formatSampleRate(192000)).toBe("192");
      expect(formatSampleRate(88200)).toBe("88.2");
    });

    it("handles inputs already in kHz", () => {
      expect(formatSampleRate(44.1)).toBe("44.1");
      expect(formatSampleRate(48)).toBe("48");
    });
  });

  describe("identifyAudioQuality", () => {
    it("returns null for radio and podcasts", () => {
      const radioTrack: QueueTrack = {
        id: "radio-1",
        url: "http://stream.org",
        isRadio: true,
      };
      expect(identifyAudioQuality(radioTrack)).toBeNull();

      const podcastTrack: QueueTrack = {
        id: "pod-1",
        url: "http://podcast.org",
        source: "podcast",
      };
      expect(identifyAudioQuality(podcastTrack)).toBeNull();
    });

    it("handles missing bitrate gracefully without dangling separator", () => {
      const track: QueueTrack = {
        id: "t7-nobitrate",
        url: "file:///music/nobitrate.flac",
        suffix: "flac",
        samplingRate: 96000,
        bitDepth: 24,
      };
      const info = identifyAudioQuality(track);
      expect(info?.bitRateText).toBeNull();
      expect(info?.sampleRateText).toBe("96 kHz");
      expect(info?.specs).toBe("96 kHz");
    });

    it("handles missing sample rate gracefully without dangling separator", () => {
      const track: QueueTrack = {
        id: "t8-nosamplerate",
        url: "file:///music/nosample.flac",
        suffix: "flac",
        bitRate: 900,
        bitDepth: 16,
      };
      const info = identifyAudioQuality(track);
      expect(info?.sampleRateText).toBeNull();
      expect(info?.bitRateText).toBe("900 kbps");
      expect(info?.specs).toBe("900 kbps");
    });

    it("handles tracks with invalid or zero specs cleanly", () => {
      const track: QueueTrack = {
        id: "t9-zerospecs",
        url: "file:///music/unknown",
        bitRate: 0,
        samplingRate: 0,
        bitDepth: 0,
      };
      const info = identifyAudioQuality(track);
      expect(info?.bitRateText).toBeNull();
      expect(info?.sampleRateText).toBeNull();
      expect(info?.bitDepthText).toBeNull();
      expect(info?.specs).toBeNull();
    });

    describe("Section 10 Comprehensive Test Cases (1 to 12)", () => {
      // 1. Normal FLAC
      it("1. Normal FLAC: displays FLAC + LOSSLESS + bit-depth + sample rate, no Stereo badge", () => {
        const track: QueueTrack = {
          id: "normal-flac",
          title: "Track 1",
          url: "file:///music/track1.flac",
          suffix: "flac",
          contentType: "audio/flac",
          bitDepth: 16,
          samplingRate: 44100,
          bitRate: 850,
          channelCount: 2,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("FLAC");
        expect(info?.bitDepth).toBe(16);
        expect(info?.bitDepthText).toBe("16-BIT");
        expect(info?.sampleRateText).toBe("44.1 kHz");
        expect(info?.isLossless).toBe(true);
        expect(info?.isHiRes).toBe(false);
        expect(info?.isSpatial).toBe(false);
        expect(info?.channelsText).toBeNull(); // Requirement 2: Do NOT display Stereo or Mono
        expect(info?.playbackQuality).toBe("ORIGINAL QUALITY");
      });

      // 2. Hi-Res FLAC
      it("2. Hi-Res FLAC: displays FLAC + HI-RES AUDIO + LOSSLESS", () => {
        const track: QueueTrack = {
          id: "hires-flac",
          title: "Track 2",
          url: "file:///music/track2.flac",
          suffix: "flac",
          contentType: "audio/flac",
          bitDepth: 24,
          samplingRate: 96000,
          bitRate: 2800,
          channelCount: 2,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("FLAC");
        expect(info?.bitDepth).toBe(24);
        expect(info?.bitDepthText).toBe("24-BIT");
        expect(info?.sampleRateText).toBe("96 kHz");
        expect(info?.isLossless).toBe(true);
        expect(info?.isHiRes).toBe(true);
        expect(info?.isSpatial).toBe(false);
        expect(info?.channelsText).toBeNull();
      });

      // 3. ALAC inside M4A
      it("3. ALAC inside M4A: displays M4A + LOSSLESS, never ALAC", () => {
        const track: QueueTrack = {
          id: "alac-m4a",
          title: "In the Air Tonight",
          url: "file:///music/track3.m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "alac",
          bitDepth: 16,
          samplingRate: 48000,
          bitRate: 980,
          channelCount: 2,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A"); // Requirement 2: Show only file/container format, never ALAC
        expect(info?.internalCodec).toBe("ALAC");
        expect(info?.bitDepth).toBe(16);
        expect(info?.bitDepthText).toBe("16-BIT");
        expect(info?.sampleRateText).toBe("48 kHz");
        expect(info?.isLossless).toBe(true);
        expect(info?.isHiRes).toBe(false);
        expect(info?.isSpatial).toBe(false);
        expect(info?.channelsText).toBeNull();
      });

      // 4. AAC inside M4A
      it("4. AAC inside M4A: displays M4A + sample rate, no LOSSLESS, bitDepth null", () => {
        const track: QueueTrack = {
          id: "aac-m4a",
          title: "Lossy Song",
          url: "file:///music/track4.m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "aac",
          bitRate: 256,
          samplingRate: 48000,
          channelCount: 2,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A"); // Never AAC
        expect(info?.internalCodec).toBe("AAC");
        expect(info?.bitDepth).toBeNull();
        expect(info?.bitDepthText).toBeNull();
        expect(info?.sampleRateText).toBe("48 kHz");
        expect(info?.isLossless).toBe(false);
        expect(info?.isHiRes).toBe(false);
        expect(info?.isSpatial).toBe(false);
        expect(info?.channelsText).toBeNull();
      });

      // 5. Verified Dolby Atmos
      it("5. Verified Dolby Atmos: displays DOLBY ATMOS with separate 5.1 channel badge", () => {
        const track: QueueTrack = {
          id: "verified-atmos",
          title: "Like a Virgin",
          url: "file:///music/track5.m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "eac3",
          profile: "Dolby Digital Plus + Dolby Atmos",
          channelCount: 6,
          samplingRate: 48000,
          bitRate: 768,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A"); // Never E-AC-3
        expect(info?.internalCodec).toBe("E-AC-3");
        expect(info?.isAtmos).toBe(true);
        expect(info?.isSpatial).toBe(true);
        expect(info?.channelsText).toBe("5.1");
        expect(info?.isLossless).toBe(false);
        expect(info?.bitDepth).toBeNull();
        expect(info?.playbackQuality).toBe("ORIGINAL QUALITY");
      });

      // 6. Ordinary E-AC-3 without Atmos
      it("6. Ordinary E-AC-3 without Atmos: displays 5.1 SURROUND only, NO Dolby Atmos", () => {
        const track: QueueTrack = {
          id: "ordinary-eac3",
          title: "Movie Score",
          url: "file:///music/track6.m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "eac3",
          profile: "Dolby Digital Plus",
          channelCount: 6,
          bitRate: 640,
          samplingRate: 48000,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A");
        expect(info?.isAtmos).toBe(false);
        expect(info?.isSpatial).toBe(false);
        expect(info?.isSurround).toBe(true);
        expect(info?.surroundLabel).toBe("5.1 SURROUND");
        expect(info?.channelsText).toBe("5.1");
      });

      // 7. Verified Sony 360 Reality Audio
      it("7. Verified Sony 360 Reality Audio: displays 360 REALITY AUDIO | SONY with separate channel configuration", () => {
        const track: QueueTrack = {
          id: "verified-360ra",
          title: "Symphony No. 5",
          url: "file:///music/track7.m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "mha1",
          profile: "360 Reality Audio",
          channelCount: 6,
          samplingRate: 48000,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A"); // Never MPEG-H
        expect(info?.internalCodec).toBe("MPEG-H");
        expect(info?.is360RA).toBe(true);
        expect(info?.isMpegh).toBe(false); // Subsumed under specific Sony 360RA
        expect(info?.isSpatial).toBe(true);
        expect(info?.isAtmos).toBe(false);
        expect(info?.channelsText).toBe("5.1");
      });

      // 8. MPEG-H 3D Audio without verified Sony 360 metadata
      it("8. MPEG-H 3D Audio without Sony 360 metadata: displays MPEG-H 3D AUDIO, NOT Sony 360", () => {
        const track: QueueTrack = {
          id: "generic-mpegh",
          title: "Concert Live",
          url: "file:///music/track8.m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "mha1",
          profile: "MPEG-H 3D Audio", // Generic MPEG-H, no Sony 360 metadata
          channelCount: 6,
          samplingRate: 48000,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A"); // Never MPEG-H
        expect(info?.internalCodec).toBe("MPEG-H");
        expect(info?.isMpegh).toBe(true);
        expect(info?.is360RA).toBe(false); // MUST NOT be labeled as Sony 360 Reality Audio
        expect(info?.isSpatial).toBe(true);
        expect(info?.isAtmos).toBe(false);
        expect(info?.channelsText).toBe("5.1");
      });

      // 9. DTS:X
      it("9. DTS:X: displays DTS:X only when positively verified, never for ordinary DTS", () => {
        const track: QueueTrack = {
          id: "dtsx-track",
          title: "Action Movie",
          url: "file:///music/track9.mkv",
          suffix: "mkv",
          codec: "dtsx",
          profile: "DTS:X",
          channelCount: 8,
          samplingRate: 48000,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("MKV");
        expect(info?.isDTSX).toBe(true);
        expect(info?.isSpatial).toBe(true);
        expect(info?.isAtmos).toBe(false);
        expect(info?.channelsText).toBe("7.1");

        // Ordinary DTS-HD MA must NOT receive DTS:X
        const ordinaryDts: QueueTrack = {
          id: "dtshd-track",
          title: "Audio Track",
          url: "file:///music/track9b.mkv",
          suffix: "mkv",
          codec: "dts",
          profile: "DTS-HD MA",
          channelCount: 6,
        };
        const dtshdInfo = identifyAudioQuality(ordinaryDts);
        expect(dtshdInfo?.isDTSX).toBe(false);
        expect(dtshdInfo?.isSpatial).toBe(false);
        expect(dtshdInfo?.isSurround).toBe(true);
        expect(dtshdInfo?.surroundLabel).toBe("5.1 SURROUND");
      });

      // 10. Ordinary 5.1 without spatial audio
      it("10. Ordinary 5.1 without spatial audio: displays 5.1 SURROUND, NO spatial badge", () => {
        const track: QueueTrack = {
          id: "surround-51",
          title: "Multichannel Track",
          url: "file:///music/track10.flac",
          suffix: "flac",
          contentType: "audio/flac",
          channelCount: 6,
          bitRate: 2400,
          samplingRate: 48000,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("FLAC");
        expect(info?.isSpatial).toBe(false);
        expect(info?.isAtmos).toBe(false);
        expect(info?.is360RA).toBe(false);
        expect(info?.isMpegh).toBe(false);
        expect(info?.isSurround).toBe(true);
        expect(info?.surroundLabel).toBe("5.1 SURROUND");
        expect(info?.channelsText).toBe("5.1");
      });

      // 11. Ordinary 7.1 without spatial audio
      it("11. Ordinary 7.1 without spatial audio: displays 7.1 SURROUND, NO spatial badge", () => {
        const track: QueueTrack = {
          id: "surround-71",
          title: "Studio Multichannel",
          url: "file:///music/track11.wav",
          suffix: "wav",
          contentType: "audio/wav",
          channelCount: 8,
          samplingRate: 48000,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("WAV");
        expect(info?.isSpatial).toBe(false);
        expect(info?.isAtmos).toBe(false);
        expect(info?.is360RA).toBe(false);
        expect(info?.isSurround).toBe(true);
        expect(info?.surroundLabel).toBe("7.1 SURROUND");
        expect(info?.channelsText).toBe("7.1");
      });

      // 12. Missing or incomplete metadata
      it("12. Missing or incomplete metadata: handles gracefully without guessed badges", () => {
        const track: QueueTrack = {
          id: "empty-metadata",
          url: "http://stream.example/song",
          suffix: "",
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("AUDIO");
        expect(info?.bitDepth).toBeNull();
        expect(info?.bitDepthText).toBeNull();
        expect(info?.sampleRateText).toBeNull();
        expect(info?.isLossless).toBe(false);
        expect(info?.isHiRes).toBe(false);
        expect(info?.isSpatial).toBe(false);
        expect(info?.channelsText).toBeNull();
      });
    });

    describe("Spatial Audio Metadata Isolation (Anti-False-Positive Rules)", () => {
      it("never identifies spatial audio using filename, album title, bitrate, or file extension", () => {
        // A track titled "Dolby Atmos" or in folder "360 Reality Audio" but with standard AAC/MP3 codec
        const fakeTrack: QueueTrack = {
          id: "fake-spatial",
          title: "Song (Dolby Atmos)",
          album: "Best of Sony 360 Reality Audio",
          url: "file:///music/Dolby%20Atmos/test.mp3",
          path: "/music/360 Reality Audio/Song [Atmos].m4a",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "aac",
          bitRate: 768, // High bitrate must NOT trick classifier
          channelCount: 2,
        };
        const info = identifyAudioQuality(fakeTrack);
        expect(info?.isAtmos).toBe(false);
        expect(info?.is360RA).toBe(false);
        expect(info?.isMpegh).toBe(false);
        expect(info?.isDTSX).toBe(false);
        expect(info?.isSpatial).toBe(false);
      });
    });

    describe("Section 7 Real-World Test File: Something Just Like This – The Chainsmokers & Coldplay", () => {
      it("Case A: When metadata confirms Sony 360 Reality Audio -> displays M4A + 48 kHz + [ 360 REALITY AUDIO | SONY ]", () => {
        const track: QueueTrack = {
          id: "chainsmokers-360ra",
          url: "http://server/something-just-like-this.m4a",
          title: "Something Just Like This",
          artist: "The Chainsmokers & Coldplay",
          album: "Memories...Do Not Open",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "mha1",
          profile: "360 Reality Audio",
          samplingRate: 48000,
          channelCount: 6,
        };
        const info = identifyAudioQuality(track);
        // Requirement 2 & 7: format is M4A, never MPEG-H
        expect(info?.format).toBe("M4A");
        expect(info?.internalCodec).toBe("MPEG-H");
        expect(info?.sampleRateText).toBe("48 kHz");
        expect(info?.is360RA).toBe(true);
        expect(info?.isMpegh).toBe(false);
        expect(info?.channelsText).toBe("5.1");
      });

      it("Case B: When metadata only confirms MPEG-H 3D Audio without Sony 360 metadata -> displays M4A + 48 kHz + [ MPEG-H 3D AUDIO ]", () => {
        const track: QueueTrack = {
          id: "chainsmokers-mpegh",
          url: "http://server/something-just-like-this.m4a",
          title: "Something Just Like This",
          artist: "The Chainsmokers & Coldplay",
          album: "Memories...Do Not Open",
          suffix: "m4a",
          contentType: "audio/mp4",
          codec: "mha1",
          profile: "MPEG-H 3D Audio", // Generic MPEG-H, no 360RA metadata
          samplingRate: 48000,
          channelCount: 6,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("M4A"); // Never MPEG-H
        expect(info?.internalCodec).toBe("MPEG-H");
        expect(info?.sampleRateText).toBe("48 kHz");
        expect(info?.isMpegh).toBe(true);
        expect(info?.is360RA).toBe(false); // MUST NOT be labeled as Sony 360
        expect(info?.channelsText).toBe("5.1");
      });
    });

    describe("Section 6 Transcoding & Downgrade Behavior", () => {
      it("marks spatial audio playback as DOWNGRADED when transcoded to lossy AAC", () => {
        const transcodedSpatial: QueueTrack = {
          id: "spatial-transcoded",
          url: "http://server/spatial.m4a",
          suffix: "m4a",
          codec: "mha1",
          profile: "360 Reality Audio",
          channelCount: 6,
          samplingRate: 48000,
          isTranscoded: true,
          transcodedContentType: "audio/aac",
          transcodedSuffix: "aac",
        };
        const info = identifyAudioQuality(transcodedSpatial);
        expect(info?.is360RA).toBe(true);
        expect(info?.playbackQuality).toBe("DOWNGRADED");
      });
    });

    describe("Dynamic Row 1 & Row 2 Audio Format & Quality Badges", () => {
      it("formats lossy MP3 320 kbps with bitrate in second slot and isLossy=true", () => {
        const track: QueueTrack = {
          id: "mp3-320",
          url: "http://server/mp3-320.mp3",
          suffix: "mp3",
          bitRate: 320,
          samplingRate: 44100,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("MP3");
        expect(info?.bitDepthText).toBeNull();
        expect(info?.bitRateText).toBe("320 kbps");
        expect(info?.sampleRateText).toBe("44.1 kHz");
        expect(info?.isLossless).toBe(false);
        expect(info?.isLossy).toBe(true);
        expect(info?.isHiRes).toBe(false);
        expect(info?.playbackQuality).toBe("ORIGINAL QUALITY");
      });

      it("formats lossy AAC 256 kbps with bitrate and isLossy=true", () => {
        const track: QueueTrack = {
          id: "aac-256",
          url: "http://server/aac-256.aac",
          suffix: "aac",
          bitRate: 256,
          samplingRate: 44100,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("AAC");
        expect(info?.bitRateText).toBe("256 kbps");
        expect(info?.isLossy).toBe(true);
      });

      it("formats OGG Vorbis with formatLabel and isLossy=true", () => {
        const track: QueueTrack = {
          id: "ogg-320",
          url: "http://server/ogg-320.ogg",
          format: "OGG",
          codec: "vorbis",
          bitRate: 320,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("OGG Vorbis");
        expect(info?.bitRateText).toBe("320 kbps");
        expect(info?.isLossy).toBe(true);
        expect(info?.isLossless).toBe(false);
      });

      it("formats Opus with formatLabel and isLossy=true", () => {
        const track: QueueTrack = {
          id: "opus-160",
          url: "http://server/opus-160.opus",
          suffix: "opus",
          bitRate: 160,
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("Opus");
        expect(info?.bitRateText).toBe("160 kbps");
        expect(info?.isLossy).toBe(true);
        expect(info?.isLossless).toBe(false);
      });

      it("formats Reference Track: FLAC 24-Bit / 48 kHz as HI-RES + LOSSLESS + ORIGINAL QUALITY", () => {
        const track: QueueTrack = {
          id: "one-sun-one-moon",
          title: "One Sun One Moon",
          artist: "Anirudh Ravichander, Super Subu",
          suffix: "flac",
          bitDepth: 24,
          samplingRate: 48000,
          url: "file:///music/one-sun-one-moon.flac",
        };
        const info = identifyAudioQuality(track);
        expect(info?.format).toBe("FLAC");
        expect(info?.bitDepthText).toBe("24-BIT");
        expect(info?.sampleRateText).toBe("48 kHz");
        expect(info?.isLossless).toBe(true);
        expect(info?.isLossy).toBe(false);
        expect(info?.isHiRes).toBe(true);
        expect(info?.playbackQuality).toBe("ORIGINAL QUALITY");
      });
    });
  });
});
