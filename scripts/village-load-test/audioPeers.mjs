/** Install with page.evaluate(installAudioPeers, audioPlan(team)), after loading the LivekitClient UMD.
 * Grants and real identities stay inside the page; no microphone or system audio is used.
 */
export function installAudioPeers({ peers, fftSamples, frequenciesHz }) {
  const TEST_SIGNAL_GAIN = 0.1;
  const sdk = window.LivekitClient;
  if (!sdk?.Room || !sdk?.RoomEvent) throw new Error("Audio SDK is unavailable.");
  if (window.trialAudio) throw new Error("Audio peers are already installed.");
  sdk.setLogLevel?.(sdk.LogLevel?.silent ?? "silent");

  const rooms = [];
  const identities = new Map();
  const observed = new Set();
  const tracks = new Map();
  const sources = [];
  const sinks = new Map();
  let context;
  let closing = false;
  let closePromise;
  let connecting;
  let connectionTasks = [];
  let publicationTasks = [];
  let publishing;
  let started = false;
  let disconnects = 0;
  let reconnects = 0;

  const observe = (participant) => {
    if (participant?.identity) observed.add(participant.identity);
  };
  const observePublication = (_publication, participant) => observe(participant);
  const rememberTrack = (to, track, publication, participant) => {
    observe(participant);
    if (track.kind !== "audio") return;
    const key = `${to}:${publication.trackSid}`;
    // A resubscription replaces the receiver, retaining counters seen before it.
    const previous = tracks.get(key);
    tracks.set(key, {
      identity: participant.identity,
      to,
      track,
      packets: previous?.packets ?? 0,
      samples: previous?.samples ?? 0,
    });
    releaseSink(sinks.get(key));
    const stream = new MediaStream([track.mediaStreamTrack]);
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = fftSamples;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);
    analyser.connect(silentSink);
    // Chromium's receiver must actually play/decode, while remaining inaudible.
    const element = document.createElement("audio");
    element.muted = true;
    element.defaultMuted = true;
    element.volume = 0;
    element.srcObject = stream;
    element.muted = true;
    element.volume = 0;
    void element.play().catch(() => {});
    sinks.set(key, {
      source,
      analyser,
      element,
      wave: new Float32Array(analyser.fftSize),
      spectrum: new Float32Array(analyser.frequencyBinCount),
    });
  };
  let silentSink;
  function releaseSink(sink) {
    if (!sink) return;
    sink.source.disconnect();
    sink.analyser.disconnect();
    sink.element.pause();
    sink.element.srcObject = null;
    sink.element.remove();
  }

  const close = () => {
    if (closePromise) return closePromise;
    closing = true;
    closePromise = (async () => {
      // Stop pending connection/publish calls before releasing their resources.
      await Promise.allSettled(rooms.map((room) => room.disconnect()));
      await Promise.allSettled([...connectionTasks, ...publicationTasks]);
      // A connect that completed during disconnect must also be closed.
      await Promise.allSettled(rooms.map((room) => room.disconnect()));
      for (const { oscillator, destination, gain } of sources) {
        try {
          oscillator.stop();
        } catch {
          /* Already stopped. */
        }
        oscillator.disconnect();
        gain.disconnect();
        for (const track of destination.stream.getTracks()) track.stop();
      }
      for (const sink of sinks.values()) releaseSink(sink);
      sinks.clear();
      silentSink?.disconnect();
      if (context && context.state !== "closed") await context.close();
    })();
    return closePromise;
  };

  const connect = async (grants) => {
    if (started || closing) throw new Error("Audio peers cannot be started again.");
    if (
      !Array.isArray(grants) ||
      grants.length !== peers ||
      grants.some((grant) => typeof grant?.url !== "string" || typeof grant?.token !== "string")
    ) {
      throw new Error("Audio peers need fourteen grants.");
    }
    started = true;
    context = new AudioContext({ sinkId: { type: "none" } });
    silentSink = context.createGain();
    silentSink.gain.value = 0;
    silentSink.connect(context.destination);
    // The browser launcher must allow autoplay; never request physical input.
    await context.resume();
    if (context.state !== "running" || closing) {
      await close();
      throw new Error("Audio playback could not start.");
    }
    const events = sdk.RoomEvent;
    for (let to = 0; to < peers; to++) {
      const room = new sdk.Room({ adaptiveStream: false, dynacast: false });
      room.on(events.ParticipantConnected, observe);
      room.on(events.ParticipantDisconnected, (participant) => {
        observe(participant);
        if (!closing) disconnects++;
      });
      room.on(events.TrackPublished, observePublication);
      room.on(events.TrackSubscribed, (track, publication, participant) =>
        rememberTrack(to, track, publication, participant),
      );
      room.on(events.ActiveSpeakersChanged, (participants) => participants.forEach(observe));
      room.on(events.LocalTrackSubscribed, observePublication);
      room.on(events.Reconnecting, () => {
        if (!closing) reconnects++;
      });
      room.on(events.SignalReconnecting, () => {
        if (!closing) reconnects++;
      });
      room.on(events.Disconnected, () => {
        if (!closing) disconnects++;
      });
      rooms.push(room);
    }
    connectionTasks = rooms.map(async (room, index) => {
      const { url, token } = grants[index];
      await room.connect(url, token, { autoSubscribe: true });
      if (closing) return;
      identities.set(room.localParticipant.identity, index);
      observe(room.localParticipant);
      for (const participant of room.remoteParticipants.values()) {
        observe(participant);
        for (const publication of participant.trackPublications.values()) {
          if (publication.track) rememberTrack(index, publication.track, publication, participant);
        }
      }
    });
    connecting = Promise.all(connectionTasks);
    try {
      await connecting;
      if (closing || identities.size !== peers) throw new Error();
    } catch {
      await close();
      throw new Error("Audio peers could not connect.");
    }
  };

  const publish = async () => {
    if (!started || closing || identities.size !== peers) {
      throw new Error("Audio peers are not connected.");
    }
    if (!publishing) {
      publicationTasks = frequenciesHz.map(async (frequency, from) => {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        const gain = context.createGain();
        gain.gain.value = TEST_SIGNAL_GAIN;
        const destination = context.createMediaStreamDestination();
        oscillator.connect(gain);
        gain.connect(destination);
        sources.push({ oscillator, gain, destination });
        oscillator.start();
        await rooms[from].localParticipant.publishTrack(destination.stream.getAudioTracks()[0], {
          name: `trial-signal-${from}`,
          source: sdk.Track.Source.Microphone,
          dtx: false,
          red: false,
        });
      });
      publishing = Promise.all(publicationTasks);
    }
    try {
      await publishing;
    } catch {
      await close();
      throw new Error("Audio test signals could not be published.");
    }
    if (closing) throw new Error("Audio peers are closed.");
  };

  const sample = async () => {
    const results = await Promise.all(
      [...tracks.entries()].map(async ([key, entry]) => {
        // Public RemoteTrack receiver API; no engine internals or estimated media delivery.
        try {
          const report = await entry.track.receiver?.getStats();
          let packets = 0;
          let samples = 0;
          report?.forEach((stat) => {
            if (stat.type === "inbound-rtp" && (stat.kind === "audio" || stat.mediaType === "audio")) {
              if (Number.isFinite(stat.packetsReceived)) packets += stat.packetsReceived;
              if (Number.isFinite(stat.totalSamplesReceived)) samples += stat.totalSamplesReceived;
            }
          });
          entry.packets = Math.max(entry.packets, packets);
          entry.samples = Math.max(entry.samples, samples);
        } catch {
          /* Retain real last-observed counters after a receiver is removed. */
        }
        let rms = 0;
        let peakHz = 0;
        const sink = sinks.get(key);
        if (sink && context.state === "running") {
          sink.analyser.getFloatTimeDomainData(sink.wave);
          sink.analyser.getFloatFrequencyData(sink.spectrum);
          let squares = 0;
          for (const value of sink.wave) squares += value * value;
          rms = Math.sqrt(squares / sink.wave.length);
          let strongestDb = -Infinity;
          for (let bin = 1; bin < sink.spectrum.length; bin++) {
            if (Number.isFinite(sink.spectrum[bin]) && sink.spectrum[bin] > strongestDb) {
              strongestDb = sink.spectrum[bin];
              peakHz = (bin * context.sampleRate) / sink.analyser.fftSize;
            }
          }
        }
        return {
          from: identities.get(entry.identity) ?? -1,
          to: entry.to,
          packets: entry.packets,
          samples: entry.samples,
          rms,
          peakHz,
        };
      }),
    );
    const connected = rooms.filter((room) => room.state === "connected");
    return {
      members: connected.length
        ? Math.min(
            ...connected.map(
              (room) =>
                1 +
                [...room.remoteParticipants.values()].filter((participant) => identities.has(participant.identity)).length,
            ),
          )
        : 0,
      connections: connected.length,
      outsiders: [...observed].filter((identity) => !identities.has(identity)).length,
      disconnects,
      reconnects,
      tracks: results.sort((a, b) => a.from - b.from || a.to - b.to),
    };
  };

  window.trialAudio = { connect, publish, sample, close };
  // Browser shutdown cannot await promises; stop sources synchronously as well.
  window.addEventListener(
    "pagehide",
    () => {
      for (const { oscillator, destination } of sources) {
        try {
          oscillator.stop();
        } catch {
          /* Already stopped. */
        }
        for (const track of destination.stream.getTracks()) track.stop();
      }
      void close().catch(() => {});
    },
    { once: true },
  );
}
