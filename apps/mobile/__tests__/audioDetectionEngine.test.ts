import {
  AudioCodecDetector,
  AudioFormatDetector,
  AudioMetadataService,
  PlaybackQualityAnalyzer,
  SpatialAudioDetector,
  STRICT_HIRES_POLICY,
} from "@/services/audioDetection";
import type { AudioTrackMetadataInput } from "@/services/audioDetection/types";

describe("TnK Music — Audio Detection Engine", () => {
  describe("Section 11: Validation Against Real Test Tracks (from Screenshot)", () => {
    // 1. KALYANI (Remix)
    it("Track 1: KALYANI (Remix) -> FLAC | 24-BIT | 96 kHz | HI-RES AUDIO | LOSSLESS", () => {
      const track: AudioTrackMetadataInput = {
        id: "track-kalyani",
        title: "KALYANI (Remix)",
        artist: "ARJN, KDS, FIFTY4, Shreya Ghoshal",
        url: "file:///music/Kalyani_Remix.flac",
        suffix: "flac",
        contentType: "audio/flac",
        bitDepth: 24,
        samplingRate: 96000,
        bitRate: 2822,
        channels: 2,
        duration: 177,
      };

      const result = AudioMetadataService.classifyTrack(track);
      expect(result).not.toBeNull();
      expect(result?.formatLabel).toBe("FLAC");
      expect(result?.codec).toBe("FLAC");
      expect(result?.bitDepthText).toBe("24-BIT");
      expect(result?.sampleRateText).toBe("96 kHz");
      expect(result?.isLossless).toBe(true);
      expect(result?.isHiRes).toBe(true);
      expect(result?.isCdQuality).toBe(false);
      expect(result?.qualityClass).toBe("HI_RES_AUDIO");
      expect(result?.spatialFormat).toBe("NONE");
    });

    // 2. Rathinamo (Female Version)
    it("Track 2: Rathinamo (Female Version) -> FLAC | 24-BIT | 96 kHz | HI-RES AUDIO | LOSSLESS", () => {
      const track: AudioTrackMetadataInput = {
        id: "track-rathinamo",
        title: "Rathinamo (Female Version)",
        artist: "Saurav Srisan, Tanisha Gnanavel",
        url: "file:///music/Rathinamo.flac",
        suffix: "flac",
        contentType: "audio/flac",
        bitDepth: 24,
        samplingRate: 96000,
        bitRate: 2822,
        channels: 2,
        duration: 177,
      };

      const result = AudioMetadataService.classifyTrack(track);
      expect(result).not.toBeNull();
      expect(result?.formatLabel).toBe("FLAC");
      expect(result?.codec).toBe("FLAC");
      expect(result?.bitDepthText).toBe("24-BIT");
      expect(result?.sampleRateText).toBe("96 kHz");
      expect(result?.isLossless).toBe(true);
      expect(result?.isHiRes).toBe(true);
      expect(result?.qualityClass).toBe("HI_RES_AUDIO");
    });

    // 3. Something Just Like This — M4A MPEG-H 3D Audio
    it("Track 3: Something Just Like This -> M4A | 48 kHz | MPEG-H 3D AUDIO", () => {
      const track: AudioTrackMetadataInput = {
        id: "track-something",
        title: "Something Just Like This",
        artist: "The Chainsmokers, Coldplay",
        url: "file:///music/Something_Just_Like_This.m4a",
        suffix: "m4a",
        contentType: "audio/mp4",
        codec: "mha1",
        samplingRate: 48000,
        channels: 6,
        isMpegh: true,
      };

      const result = AudioMetadataService.classifyTrack(track);
      expect(result).not.toBeNull();
      // MUST show M4A container format, NEVER codec name like ALAC or MPEG-H
      expect(result?.formatLabel).toBe("M4A");
      expect(result?.codec).toBe("MPEG-H");
      expect(result?.sampleRateText).toBe("48 kHz");
      expect(result?.spatialFormat).toBe("MPEGH_3D_AUDIO");
      expect(result?.spatialBadgeLabel).toBe("MPEG-H 3D AUDIO");
      // Must NOT be labeled Sony 360 Reality Audio without 360RA confirmation
      expect(result?.spatialFormat).not.toBe("SONY_360_REALITY_AUDIO");
      // Lossy codec: no bit depth badge
      expect(result?.bitDepthText).toBeNull();
      expect(result?.isLossless).toBe(false);
    });

    // 4. Un Mela Aasadhaan — FLAC 16-bit / 44.1 kHz CD Quality
    it("Track 4: Un Mela Aasadhaan -> FLAC | 16-BIT | 44.1 kHz | LOSSLESS | CD QUALITY", () => {
      const track: AudioTrackMetadataInput = {
        id: "track-unmela",
        title: "Un Mela Aasadhaan",
        artist: "Dhanush",
        url: "file:///music/Un_Mela_Aasadhaan.flac",
        suffix: "flac",
        contentType: "audio/flac",
        bitDepth: 16,
        samplingRate: 44100,
        channels: 2,
      };

      const result = AudioMetadataService.classifyTrack(track);
      expect(result).not.toBeNull();
      expect(result?.formatLabel).toBe("FLAC");
      expect(result?.bitDepthText).toBe("16-BIT");
      expect(result?.sampleRateText).toBe("44.1 kHz");
      expect(result?.isLossless).toBe(true);
      expect(result?.isCdQuality).toBe(true);
      expect(result?.isHiRes).toBe(false);
      expect(result?.qualityClass).toBe("CD_QUALITY");
    });

    // 5. Putaapu Gang — FLAC 24-bit / 48 kHz
    it("Track 5: Putaapu Gang -> FLAC | 24-BIT | 48 kHz | HI-RES AUDIO + LOSSLESS under selected policy", () => {
      const track: AudioTrackMetadataInput = {
        id: "track-putaapu",
        title: "Putaapu Gang",
        artist: "Anirudh Ravichander, Thamizh Aadhavan",
        url: "file:///music/Putaapu_Gang.flac",
        suffix: "flac",
        contentType: "audio/flac",
        bitDepth: 24,
        samplingRate: 48000,
        channels: 2,
      };

      // Under standard policy (24-bit / 48 kHz is classified as Hi-Res)
      const defaultResult = AudioMetadataService.classifyTrack(track);
      expect(defaultResult).not.toBeNull();
      expect(defaultResult?.formatLabel).toBe("FLAC");
      expect(defaultResult?.bitDepthText).toBe("24-BIT");
      expect(defaultResult?.sampleRateText).toBe("48 kHz");
      expect(defaultResult?.isLossless).toBe(true);
      expect(defaultResult?.isHiRes).toBe(true);
      expect(defaultResult?.qualityClass).toBe("HI_RES_AUDIO");

      // Under strict profile threshold (requires >= 88.2 kHz)
      const strictResult = AudioMetadataService.classifyTrack(track, {
        policy: STRICT_HIRES_POLICY,
      });
      expect(strictResult?.isHiRes).toBe(false);
      expect(strictResult?.qualityClass).toBe("LOSSLESS");
    });

    // 6. Like a Virgin — M4A 16-bit / 48 kHz 5.1
    it("Track 6: Like a Virgin -> M4A 16-bit / 48 kHz: LOSSLESS if ALAC, 5.1 Surround, NOT Dolby Atmos", () => {
      // Case A: Lossless ALAC in M4A container with 5.1 surround
      const losslessVirgin: AudioTrackMetadataInput = {
        id: "track-virgin-alac",
        title: "Like a Virgin",
        artist: "Madonna",
        url: "file:///music/Like_A_Virgin.m4a",
        suffix: "m4a",
        contentType: "audio/mp4",
        codec: "alac",
        bitDepth: 16,
        samplingRate: 48000,
        channels: 6,
      };

      const alacResult = AudioMetadataService.classifyTrack(losslessVirgin);
      expect(alacResult?.formatLabel).toBe("M4A"); // Never ALAC as container
      expect(alacResult?.codec).toBe("ALAC");
      expect(alacResult?.isLossless).toBe(true);
      expect(alacResult?.isHiRes).toBe(false); // 16-bit is NEVER Hi-Res
      expect(alacResult?.isCdQuality).toBe(false); // 48 kHz is not CD quality (44.1 kHz)
      expect(alacResult?.qualityClass).toBe("LOSSLESS");
      expect(alacResult?.surroundBadgeText).toBe("5.1");
      expect(alacResult?.spatialFormat).toBe("NONE"); // NEVER infer Dolby Atmos from 5.1

      // Case B: Lossy AAC in M4A container with 5.1 surround
      const lossyVirgin: AudioTrackMetadataInput = {
        id: "track-virgin-aac",
        title: "Like a Virgin",
        artist: "Madonna",
        url: "file:///music/Like_A_Virgin_AAC.m4a",
        suffix: "m4a",
        contentType: "audio/mp4",
        codec: "mp4a.40.2",
        bitDepth: 16, // Lossy files should ignore claimed bit depth
        samplingRate: 48000,
        channels: 6,
      };

      const aacResult = AudioMetadataService.classifyTrack(lossyVirgin);
      expect(aacResult?.formatLabel).toBe("M4A");
      expect(aacResult?.codec).toBe("AAC");
      expect(aacResult?.isLossless).toBe(false); // AAC is NEVER lossless
      expect(aacResult?.isHiRes).toBe(false);
      expect(aacResult?.bitDepthText).toBeNull(); // Lossy files have NO bit depth badge
      expect(aacResult?.surroundBadgeText).toBe("5.1");
      expect(aacResult?.spatialFormat).toBe("NONE"); // NEVER infer Dolby Atmos from 5.1
    });

    // 7. 16-bit / 48 kHz FLAC: LOSSLESS (never Hi-Res, never CD Quality)
    it("16-bit / 48 kHz FLAC -> LOSSLESS, NOT Hi-Res, NOT CD Quality", () => {
      const track: AudioTrackMetadataInput = {
        id: "flac-16-48",
        url: "file:///music/16_48.flac",
        suffix: "flac",
        contentType: "audio/flac",
        bitDepth: 16,
        samplingRate: 48000,
      };
      const result = AudioMetadataService.classifyTrack(track);
      expect(result?.isLossless).toBe(true);
      expect(result?.isHiRes).toBe(false);
      expect(result?.isCdQuality).toBe(false);
      expect(result?.qualityClass).toBe("LOSSLESS");
    });

    // 8. 24-bit / 192 kHz FLAC: HI-RES AUDIO + LOSSLESS
    it("24-bit / 192 kHz FLAC -> HI-RES AUDIO + LOSSLESS", () => {
      const track: AudioTrackMetadataInput = {
        id: "flac-24-192",
        url: "file:///music/24_192.flac",
        suffix: "flac",
        contentType: "audio/flac",
        bitDepth: 24,
        samplingRate: 192000,
      };
      const result = AudioMetadataService.classifyTrack(track);
      expect(result?.isLossless).toBe(true);
      expect(result?.isHiRes).toBe(true);
      expect(result?.qualityClass).toBe("HI_RES_AUDIO");
      expect(result?.sampleRateText).toBe("192 kHz");
    });
  });

  describe("Section 1 & 2: Binary Magic Sniffing & Stream Parsing", () => {
    it("sniffs FLAC magic 'fLaC' and parses STREAMINFO header", () => {
      // Create minimal FLAC header: 'fLaC' + METADATA_BLOCK_HEADER (type 0 = STREAMINFO, length 34)
      const buffer = new Uint8Array(42);
      // 'fLaC'
      buffer[0] = 0x66;
      buffer[1] = 0x4c;
      buffer[2] = 0x61;
      buffer[3] = 0x43;
      // Block header: last block (0x80) + type 0
      buffer[4] = 0x80;
      buffer[5] = 0x00;
      buffer[6] = 0x00;
      buffer[7] = 0x22; // 34 bytes

      // STREAMINFO block:
      // Sample rate = 96000 (0x17700 in 20 bits: 0001 0111 0111 0000 0000)
      // Channels = 2 (channels - 1 = 1 in 3 bits: 001)
      // Bits per sample = 24 (bps - 1 = 23 in 5 bits: 10111)
      buffer[18] = 0x17;
      buffer[19] = 0x70;
      buffer[20] = 0x03;
      buffer[21] = 0x70;

      const format = AudioFormatDetector.detectFromBytes(buffer);
      expect(format).toBe("FLAC");

      const streamInfo = AudioCodecDetector.inspectFromBytes(buffer);
      expect(streamInfo).not.toBeNull();
      expect(streamInfo?.sampleRate).toBe(96000);
      expect(streamInfo?.channelCount).toBe(2);
      expect(streamInfo?.bitDepth).toBe(24);
      expect(streamInfo?.codec).toBe("FLAC");
    });

    it("sniffs WAV RIFF/WAVE and parses PCM fmt chunk", () => {
      const buffer = new Uint8Array(44);
      // 'RIFF'
      buffer[0] = 0x52;
      buffer[1] = 0x49;
      buffer[2] = 0x46;
      buffer[3] = 0x46;
      // File size
      buffer[4] = 36;
      buffer[5] = 0;
      buffer[6] = 0;
      buffer[7] = 0;
      // 'WAVE'
      buffer[8] = 0x57;
      buffer[9] = 0x41;
      buffer[10] = 0x56;
      buffer[11] = 0x45;
      // 'fmt '
      buffer[12] = 0x66;
      buffer[13] = 0x6d;
      buffer[14] = 0x74;
      buffer[15] = 0x20;
      // Subchunk1Size = 16
      buffer[16] = 16;
      buffer[17] = 0;
      buffer[18] = 0;
      buffer[19] = 0;
      // AudioFormat = 1 (PCM)
      buffer[20] = 1;
      buffer[21] = 0;
      // NumChannels = 2
      buffer[22] = 2;
      buffer[23] = 0;
      // SampleRate = 44100 (0xAC44)
      buffer[24] = 0x44;
      buffer[25] = 0xac;
      buffer[26] = 0x00;
      buffer[27] = 0x00;
      // ByteRate (44100 * 2 * 2) = 176400
      buffer[28] = 0x10;
      buffer[29] = 0xb1;
      buffer[30] = 0x02;
      buffer[31] = 0x00;
      // BlockAlign = 4
      buffer[32] = 4;
      buffer[33] = 0;
      // BitsPerSample = 16
      buffer[34] = 16;
      buffer[35] = 0;

      const format = AudioFormatDetector.detectFromBytes(buffer);
      expect(format).toBe("WAV");

      const streamInfo = AudioCodecDetector.inspectFromBytes(buffer);
      expect(streamInfo).not.toBeNull();
      expect(streamInfo?.sampleRate).toBe(44100);
      expect(streamInfo?.channelCount).toBe(2);
      expect(streamInfo?.bitDepth).toBe(16);
      expect(streamInfo?.codec).toBe("PCM");
    });

    it("sniffs DSD/DSF header correctly", () => {
      const buffer = new Uint8Array(64);
      // 'DSD '
      buffer[0] = 0x44;
      buffer[1] = 0x53;
      buffer[2] = 0x44;
      buffer[3] = 0x20;

      const format = AudioFormatDetector.detectFromBytes(buffer);
      expect(format).toBe("DSD");

      const streamInfo = AudioCodecDetector.inspectFromBytes(buffer);
      expect(streamInfo).not.toBeNull();
      expect(streamInfo?.codec).toBe("DSD");
    });

    it("does not trust fake file extensions alone when binary bytes are supplied", () => {
      // A file named 'song.mp3' containing a FLAC header
      const buffer = new Uint8Array(16);
      buffer[0] = 0x66;
      buffer[1] = 0x4c;
      buffer[2] = 0x61;
      buffer[3] = 0x43; // fLaC

      const format = AudioFormatDetector.detectFromBytes(buffer);
      expect(format).toBe("FLAC");
    });
  });

  describe("Section 5: Strict Spatial Audio Isolation", () => {
    it("confirms Dolby Atmos ONLY with positive JOC or Atmos metadata", () => {
      // Case 1: Verified Atmos
      const res1 = SpatialAudioDetector.detect({
        codec: "E-AC-3",
        codecProfile: "Dolby Atmos",
        channelCount: 6,
        rawTags: { isAtmos: true },
      });
      expect(res1.format).toBe("DOLBY_ATMOS");
      expect(res1.badgeLabel).toBe("DOLBY ATMOS");

      // Case 2: Ordinary E-AC-3 5.1 without Atmos metadata -> NOT Atmos
      const ordinaryEAC3 = SpatialAudioDetector.detect({
        codec: "E-AC-3",
        codecProfile: "Dolby Digital Plus",
        channelCount: 6,
      });
      expect(ordinaryEAC3.format).toBe("NONE");
      expect(ordinaryEAC3.badgeLabel).toBeNull();
      expect(ordinaryEAC3.surroundBadgeText).toBe("5.1");

      // Case 3: Ordinary AAC file claiming Atmos in comment only -> NEVER Atmos
      const fakeAtmos = SpatialAudioDetector.detect({
        codec: "AAC",
        channelCount: 2,
        comment: "Dolby Atmos remix", // Ignored without codec/tag confirmation
      });
      expect(fakeAtmos.format).toBe("NONE");
      expect(fakeAtmos.badgeLabel).toBeNull();
    });

    it("distinguishes Sony 360 Reality Audio from generic MPEG-H 3D Audio", () => {
      // Case 1: Confirmed Sony 360RA
      const sonyResult = SpatialAudioDetector.detect({
        codec: "MPEG-H",
        tagProfile: "360 Reality Audio",
        channelCount: 13,
        rawTags: { is360RA: true },
      });
      expect(sonyResult.format).toBe("SONY_360_REALITY_AUDIO");
      expect(sonyResult.badgeLabel).toBe("SONY 360 REALITY AUDIO");

      // Case 2: Generic MPEG-H 3D Audio
      const mpeghResult = SpatialAudioDetector.detect({
        codec: "MPEG-H",
        codecProfile: "MPEG-H 3D Audio Profile",
        channelCount: 6,
        rawTags: { isMpegh: true },
      });
      expect(mpeghResult.format).toBe("MPEGH_3D_AUDIO");
      expect(mpeghResult.badgeLabel).toBe("MPEG-H 3D AUDIO");
    });

    it("isolates 5.1 and 7.1 surround sound from spatial audio", () => {
      const surround51 = SpatialAudioDetector.detect({
        codec: "FLAC",
        channelCount: 6,
      });
      expect(surround51.format).toBe("NONE");
      expect(surround51.badgeLabel).toBeNull();
      expect(surround51.surroundBadgeText).toBe("5.1");
      expect(surround51.isSurroundOnly).toBe(true);

      const surround71 = SpatialAudioDetector.detect({
        codec: "PCM",
        channelCount: 8,
      });
      expect(surround71.format).toBe("NONE");
      expect(surround71.badgeLabel).toBeNull();
      expect(surround71.surroundBadgeText).toBe("7.1");
      expect(surround71.isSurroundOnly).toBe(true);
    });
  });

  describe("Section 6: Playback Quality Analyzer", () => {
    it("reports ORIGINAL_QUALITY when playing offline/local directly", () => {
      const status = PlaybackQualityAnalyzer.analyze({
        sourceCodec: "FLAC",
        sourceBitDepth: 24,
        sourceSampleRate: 96000,
        sourceIsLossless: true,
        isOfflineLocal: true,
      });
      expect(status.status).toBe("ORIGINAL_QUALITY");
      expect(status.statusLabel).toBe("Original Quality");
      expect(status.isDirectPlay).toBe(true);
    });

    it("reports DOWNGRADED when lossless source is transcoded to lossy MP3", () => {
      const status = PlaybackQualityAnalyzer.analyze({
        sourceCodec: "FLAC",
        sourceBitDepth: 24,
        sourceSampleRate: 96000,
        sourceIsLossless: true,
        deliveredCodec: "mp3",
        isTranscoded: true,
      });
      expect(status.status).toBe("DOWNGRADED");
      expect(status.statusLabel).toBe("Downgraded");
    });

    it("reports DOWNGRADED when spatial audio is transcoded to stereo AAC", () => {
      const status = PlaybackQualityAnalyzer.analyze({
        sourceCodec: "E-AC-3",
        sourceBitDepth: null,
        sourceSampleRate: 48000,
        sourceIsLossless: false,
        sourceIsSpatial: true,
        deliveredCodec: "aac",
        isTranscoded: true,
      });
      expect(status.status).toBe("DOWNGRADED");
      expect(status.statusLabel).toBe("Downgraded");
    });
  });

  describe("Container vs Codec Isolation (Never display ALAC as container)", () => {
    it("displays M4A for ALAC inside M4A container", () => {
      const track: AudioTrackMetadataInput = {
        id: "alac-track",
        url: "file:///music/song.m4a",
        suffix: "m4a",
        contentType: "audio/mp4",
        codec: "alac",
        bitDepth: 24,
        samplingRate: 44100,
      };

      const result = AudioMetadataService.classifyTrack(track);
      expect(result?.formatLabel).toBe("M4A");
      expect(result?.codec).toBe("ALAC");
      expect(result?.isLossless).toBe(true);
    });

    it("displays M4A for AAC inside M4A container", () => {
      const track: AudioTrackMetadataInput = {
        id: "aac-track",
        url: "file:///music/song.m4a",
        suffix: "m4a",
        contentType: "audio/mp4",
        codec: "mp4a.40.2",
        samplingRate: 44100,
      };

      const result = AudioMetadataService.classifyTrack(track);
      expect(result?.formatLabel).toBe("M4A");
      expect(result?.codec).toBe("AAC");
      expect(result?.isLossless).toBe(false);
      expect(result?.bitDepthText).toBeNull();
    });
  });

  describe("Section 9: Mandatory Quality Classification Test Matrix", () => {
    // 1. FLAC 16-bit / 44.1 kHz -> LOSSLESS; no HI-RES
    it("1. FLAC 16-bit / 44.1 kHz -> LOSSLESS; no HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-flac-16-44",
        format: "FLAC",
        bitDepth: 16,
        sampleRate: 44100,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(false);
      expect(res?.formatLabel).toBe("FLAC");
      expect(res?.bitDepthText).toBe("16-BIT");
      expect(res?.sampleRateText).toBe("44.1 kHz");
    });

    // 2. FLAC 24-bit / 48 kHz -> LOSSLESS + HI-RES
    it("2. FLAC 24-bit / 48 kHz -> LOSSLESS + HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-flac-24-48",
        format: "FLAC",
        bitDepth: 24,
        sampleRate: 48000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(true);
      expect(res?.formatLabel).toBe("FLAC");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("48 kHz");
    });

    // 3. FLAC 24-bit / 96 kHz -> LOSSLESS + HI-RES
    it("3. FLAC 24-bit / 96 kHz -> LOSSLESS + HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-flac-24-96",
        format: "FLAC",
        bitDepth: 24,
        sampleRate: 96000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(true);
      expect(res?.formatLabel).toBe("FLAC");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("96 kHz");
    });

    // 4. FLAC 24-bit / 192 kHz -> LOSSLESS + HI-RES
    it("4. FLAC 24-bit / 192 kHz -> LOSSLESS + HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-flac-24-192",
        format: "FLAC",
        bitDepth: 24,
        sampleRate: 192000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(true);
      expect(res?.formatLabel).toBe("FLAC");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("192 kHz");
    });

    // 5. FLAC 16-bit / 96 kHz -> LOSSLESS; no HI-RES
    it("5. FLAC 16-bit / 96 kHz -> LOSSLESS; no HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-flac-16-96",
        format: "FLAC",
        bitDepth: 16,
        sampleRate: 96000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(false);
      expect(res?.formatLabel).toBe("FLAC");
      expect(res?.bitDepthText).toBe("16-BIT");
      expect(res?.sampleRateText).toBe("96 kHz");
    });

    // 6. FLAC 24-bit / 44.1 kHz -> LOSSLESS; no HI-RES
    it("6. FLAC 24-bit / 44.1 kHz -> LOSSLESS; no HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-flac-24-44",
        format: "FLAC",
        bitDepth: 24,
        sampleRate: 44100,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(false);
      expect(res?.formatLabel).toBe("FLAC");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("44.1 kHz");
    });

    // 7. WAV PCM 24-bit / 96 kHz -> LOSSLESS + HI-RES
    it("7. WAV PCM 24-bit / 96 kHz -> LOSSLESS + HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-wav-24-96",
        format: "WAV",
        codec: "pcm",
        bitDepth: 24,
        sampleRate: 96000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(true);
      expect(res?.formatLabel).toBe("WAV");
      expect(res?.codec).toBe("PCM");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("96 kHz");
    });

    // 8. AIFF 24-bit / 96 kHz -> LOSSLESS + HI-RES
    it("8. AIFF 24-bit / 96 kHz -> LOSSLESS + HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-aiff-24-96",
        format: "AIFF",
        codec: "pcm",
        bitDepth: 24,
        sampleRate: 96000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(true);
      expect(res?.formatLabel).toBe("AIFF");
      expect(res?.codec).toBe("PCM");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("96 kHz");
    });

    // 9. ALAC 24-bit / 48 kHz -> LOSSLESS + HI-RES
    it("9. ALAC 24-bit / 48 kHz -> LOSSLESS + HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-alac-24-48",
        suffix: "alac",
        codec: "alac",
        bitDepth: 24,
        sampleRate: 48000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isHiRes).toBe(true);
      expect(res?.codec).toBe("ALAC");
      expect(res?.bitDepthText).toBe("24-BIT");
      expect(res?.sampleRateText).toBe("48 kHz");
    });

    // 10. MP3 320 kbps -> LOSSY; no HI-RES
    it("10. MP3 320 kbps -> LOSSY; no HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-mp3-320",
        format: "MP3",
        codec: "mp3",
        bitrate: 320,
        sampleRate: 44100,
      });
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(true);
      expect(res?.isHiRes).toBe(false);
      expect(res?.formatLabel).toBe("MP3");
      expect(res?.bitDepthText).toBeNull();
      expect(res?.bitrateText).toBe("320 kbps");
      expect(res?.sampleRateText).toBe("44.1 kHz");
    });

    // 11. AAC 256 kbps -> LOSSY; no HI-RES
    it("11. AAC 256 kbps -> LOSSY; no HI-RES", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-aac-256",
        format: "AAC",
        codec: "aac",
        bitrate: 256,
        sampleRate: 44100,
      });
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(true);
      expect(res?.isHiRes).toBe(false);
      expect(res?.formatLabel).toBe("AAC");
      expect(res?.bitDepthText).toBeNull();
      expect(res?.bitrateText).toBe("256 kbps");
    });

    // 12. OGG Vorbis -> LOSSY
    it("12. OGG Vorbis -> LOSSY", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-ogg-vorbis",
        format: "OGG",
        codec: "vorbis",
        bitrate: 320,
      });
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(true);
      expect(res?.formatLabel).toBe("OGG Vorbis");
      expect(res?.codec).toBe("VORBIS");
    });

    // 13. Opus -> LOSSY
    it("13. Opus -> LOSSY", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-opus-160",
        format: "OPUS",
        codec: "opus",
        bitrate: 160,
      });
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(true);
      expect(res?.formatLabel).toBe("Opus");
      expect(res?.codec).toBe("OPUS");
    });

    // 14. M4A AAC -> LOSSY
    it("14. M4A AAC -> LOSSY", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-m4a-aac",
        suffix: "m4a",
        codec: "aac",
        sampleRate: 44100,
      });
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(true);
      expect(res?.formatLabel).toBe("M4A");
      expect(res?.codec).toBe("AAC");
      expect(res?.bitDepthText).toBeNull();
    });

    // 15. M4A ALAC -> LOSSLESS, classify from actual metadata
    it("15. M4A ALAC -> LOSSLESS, classify from actual metadata", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-m4a-alac",
        suffix: "m4a",
        codec: "alac",
        bitDepth: 24,
        sampleRate: 48000,
      });
      expect(res?.isLossless).toBe(true);
      expect(res?.isLossy).toBe(false);
      expect(res?.isHiRes).toBe(true);
      expect(res?.formatLabel).toBe("M4A");
      expect(res?.codec).toBe("ALAC");
      expect(res?.bitDepthText).toBe("24-BIT");
    });

    // 16. M4A E-AC-3 -> Identify actual codec; no automatic Atmos
    it("16. M4A E-AC-3 -> Identify actual codec; no automatic Atmos", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-m4a-eac3",
        suffix: "m4a",
        codec: "eac3",
        sampleRate: 48000,
        channelCount: 6,
      });
      expect(res?.formatLabel).toBe("M4A");
      expect(res?.codec).toBe("E-AC-3");
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(true);
      expect(res?.spatialFormat).toBe("NONE");
      expect(res?.spatialBadgeLabel).toBeNull();
      expect(res?.surroundBadgeText).toBe("5.1");
    });

    // 17. Unknown codec -> UNKNOWN
    it("17. Unknown codec -> UNKNOWN", () => {
      const res = AudioMetadataService.classifyTrack({
        id: "m-unknown",
        suffix: "xyz",
        codec: "xyz_unknown",
      });
      expect(res?.isLossless).toBe(false);
      expect(res?.isLossy).toBe(false);
      expect(res?.isHiRes).toBe(false);
      expect(res?.qualityClass).toBe("UNKNOWN");
    });

    // Edge Cases
    describe("Edge Cases", () => {
      it("omits bit depth when missing on lossless track and never classifies as Hi-Res", () => {
        const res = AudioMetadataService.classifyTrack({
          id: "m-flac-no-bitdepth",
          format: "FLAC",
          sampleRate: 48000,
        });
        expect(res?.isLossless).toBe(true);
        expect(res?.bitDepthText).toBeNull();
        expect(res?.isHiRes).toBe(false);
      });

      it("omits sample rate when missing on lossless track and never classifies as Hi-Res", () => {
        const res = AudioMetadataService.classifyTrack({
          id: "m-flac-no-samplerate",
          format: "FLAC",
          bitDepth: 24,
        });
        expect(res?.isLossless).toBe(true);
        expect(res?.sampleRateText).toBeNull();
        expect(res?.isHiRes).toBe(false);
      });

      it("resolves codec from container when codec field is missing", () => {
        const res = AudioMetadataService.classifyTrack({
          id: "m-flac-no-codec",
          format: "FLAC",
        });
        expect(res?.codec).toBe("FLAC");
        expect(res?.isLossless).toBe(true);
      });

      it("identifies server transcode as DOWNGRADED when delivered as lossy MP3", () => {
        const res = AudioMetadataService.classifyTrack({
          id: "m-transcoded-mp3",
          format: "FLAC",
          bitDepth: 24,
          sampleRate: 96000,
          isTranscoded: true,
          transcodedSuffix: "mp3",
        });
        expect(res?.isHiRes).toBe(false); // Never Hi-Res when transcoded
        expect(res?.playbackQuality).toBe("DOWNGRADED");
      });

      it("identifies direct playback as ORIGINAL_QUALITY", () => {
        const res = AudioMetadataService.classifyTrack({
          id: "m-direct-play",
          format: "FLAC",
          bitDepth: 24,
          sampleRate: 96000,
          isTranscoded: false,
        });
        expect(res?.playbackQuality).toBe("ORIGINAL_QUALITY");
      });

      it("identifies local downloaded file as ORIGINAL_QUALITY", () => {
        const res = AudioMetadataService.classifyTrack({
          id: "m-local-file",
          format: "FLAC",
          bitDepth: 24,
          sampleRate: 96000,
          url: "file:///music/song.flac",
        });
        expect(res?.playbackQuality).toBe("ORIGINAL_QUALITY");
      });
    });
  });

  describe("Edge cases & robustness", () => {
    it("handles empty buffers and corrupt headers gracefully", () => {
      const empty = new Uint8Array(0);
      expect(AudioFormatDetector.detectFromBytes(empty)).toBe("UNKNOWN");
      expect(AudioCodecDetector.inspectFromBytes(empty)).toBeNull();

      const junk = new Uint8Array([0x00, 0x11, 0x22, 0x33, 0x44, 0x55]);
      expect(AudioFormatDetector.detectFromBytes(junk)).toBe("UNKNOWN");
      expect(AudioCodecDetector.inspectFromBytes(junk)).toBeNull();
    });

    it("handles null / radio / podcast tracks cleanly by returning null", () => {
      expect(AudioMetadataService.classifyTrack(null)).toBeNull();
      expect(AudioMetadataService.classifyTrack(undefined)).toBeNull();
      expect(
        AudioMetadataService.classifyTrack({ id: "radio-1", isRadio: true }),
      ).toBeNull();
      expect(
        AudioMetadataService.classifyTrack({
          id: "podcast-1",
          source: "podcast",
        }),
      ).toBeNull();
    });
  });
});
