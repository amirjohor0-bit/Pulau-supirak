// Pemetaan bunyi berdasarkan bahagian Smart SFX dalam storyboard.
const FAIL = {
  pantai: { nama: ["ombak-pantai.mp3"], silang: 0.7 },
  angin: { nama: ["angin-pesisir.mp3"] },
  burung: { nama: ["burung-laut-jauh.mp3", "burung-laut-jauh.wav"] },
  gema: { nama: ["guruh-teredam.mp3"], pudar: 0.3 },
  riak: {
    nama: ["riak-pelabuhan.mp3"],
    silang: 0.65,
    redamPuncak: true
  },
  kapal: { nama: ["derit-kapal.mp3"], silang: 0.15 },
  sayu: { nama: ["dentingan-sayu.mp3"] },
  laut: { nama: ["ombak-laut.mp3"] },
  kahwin: { nama: ["dentingan-kahwin.mp3"], pudar: 0.3 },
  ribut: { nama: ["hujan-guruh.mp3"] }
};

const SFX_HALAMAN = {
  1: [["pantai", 0.65], ["angin", 0.50], ["burung", 0.50]],
  2: [["pantai", 0.42], ["angin", 0.40], ["gema", 0.15]],
  3: [["riak", 0.85], ["kapal", 1.00], ["angin", 0.45]],
  4: [["pantai", 0.55], ["angin", 0.45], ["sayu", 0.20]],
  6: [["laut", 0.25], ["angin", 0.45], ["kapal", 1.00]],
  7: [["pantai", 0.65], ["angin", 0.45], ["kahwin", 0.08]],
  8: [["laut", 0.25], ["angin", 0.45], ["kapal", 1.00]],
  9: [["pantai", 0.42], ["angin", 0.35], ["kapal", 0.55]],
  11: [["ribut", 0.25]],
  12: [["ribut", 0.35]]
};

// 25% daripada volume latar biasa, kira-kira 12 dB lebih perlahan.
const VOLUME_SEMASA_NARASI = 0.25;

function sediakanGelung(konteks, asal, tetapan) {
  if (!tetapan.silang && !tetapan.pudar && !tetapan.redamPuncak) {
    return asal;
  }

  const maksimum = Math.floor(asal.length / 3);
  const silang = Math.min(
    maksimum,
    Math.round((tetapan.silang ?? 0) * asal.sampleRate)
  );
  const pudar = Math.min(
    maksimum,
    Math.round((tetapan.pudar ?? 0) * asal.sampleRate)
  );

  const gelung = konteks.createBuffer(
    asal.numberOfChannels,
    asal.length - silang,
    asal.sampleRate
  );

  for (let saluran = 0; saluran < asal.numberOfChannels; saluran += 1) {
    const input = asal.getChannelData(saluran);
    const output = gelung.getChannelData(saluran);
    output.set(input.subarray(silang));

    // Campurkan penghujung dengan permulaan untuk melembutkan sambungan.
    for (let i = 0; i < silang; i += 1) {
      const berat = (i + 1) / (silang + 1);
      const hujung = output.length - silang + i;
      output[hujung] = output[hujung] * (1 - berat) + input[i] * berat;
    }

    for (let i = 0; i < pudar; i += 1) {
      const berat = i / pudar;
      output[i] *= berat;
      output[output.length - 1 - i] *= berat;
    }

    if (tetapan.redamPuncak) {
      for (let i = 0; i < output.length; i += 1) {
        const besar = Math.abs(output[i]);

        if (besar > 0.14) {
          const lebihan = besar - 0.14;
          output[i] = Math.sign(output[i]) *
            (0.14 + 0.055 * (1 - Math.exp(-lebihan / 0.055)));
        }
      }
    }
  }

  return gelung;
}

export function ciptaSfx() {
  let konteks;
  let saluranSfx;
  let sasaranGain;
  let halaman;
  let lapisan = [];
  let narasiAktif = false;
  let bisu = false;

  function larasCampuran() {
    if (!saluranSfx) return;

    let sasaran = narasiAktif ? VOLUME_SEMASA_NARASI : 1;
    if (bisu) sasaran = 0;
    if (sasaranGain === sasaran) return;

    const gain = saluranSfx.gain;
    const sekarang = konteks.currentTime;
    const tempoh = sasaran < sasaranGain ? 0.06 : 0.55;
    const semasa = gain.value;

    if (typeof gain.cancelAndHoldAtTime === "function") {
      gain.cancelAndHoldAtTime(sekarang);
    } else {
      gain.cancelScheduledValues(sekarang);
      gain.setValueAtTime(semasa, sekarang);
    }

    gain.linearRampToValueAtTime(sasaran, sekarang + tempoh);
    sasaranGain = sasaran;
  }

  function jeda(klip) {
    if (!klip.sumber) return;

    const tempoh = Math.max(0, konteks.currentTime - klip.mula);
    klip.ofset = (klip.ofset + tempoh) % klip.buffer.duration;
    klip.sumber.stop();
    klip.sumber.disconnect();
    klip.gain.disconnect();
    klip.sumber = null;
    klip.gain = null;
  }

  function kemasKini() {
    if (!konteks) return;

    const bolehMain = konteks.state === "running";

    for (const klip of lapisan) {
      if (!bolehMain) {
        jeda(klip);
        continue;
      }

      if (!klip.buffer || klip.sumber) continue;

      const sumber = konteks.createBufferSource();
      const gain = konteks.createGain();
      const mula = konteks.currentTime + 0.04;

      sumber.buffer = klip.buffer;
      sumber.loop = true;
      sumber.connect(gain);
      gain.connect(saluranSfx);

      gain.gain.setValueAtTime(0, mula);
      gain.gain.linearRampToValueAtTime(klip.volume, mula + 0.16);
      sumber.start(mula, klip.ofset);

      Object.assign(klip, { sumber, gain, mula });
    }
  }

  async function muatKlip(klip) {
    if (klip.buffer || klip.permintaan) return;

    const permintaan = new AbortController();
    klip.permintaan = permintaan;
    const tetapan = FAIL[klip.kunci];

    for (const nama of tetapan.nama) {
      try {
        const alamat = new URL(`./assets/audio/sfx/${nama}`, import.meta.url);
        const respons = await fetch(alamat, { signal: permintaan.signal });

        if (!respons.ok) continue;

        const asal = await konteks.decodeAudioData(await respons.arrayBuffer());
        if (permintaan.signal.aborted) return;

        klip.buffer = sediakanGelung(konteks, asal, tetapan);
        kemasKini();
        return;
      } catch {
        if (permintaan.signal.aborted) return;
      }
    }

    console.warn(`Fail bunyi tidak dapat dimainkan: ${tetapan.nama.join(" / ")}`);
  }

  function pilihHalaman(halamanBaharu) {
    if (halamanBaharu === halaman) return;

    const sediaAda = new Map(
      lapisan.map(({ kunci, buffer }) => [kunci, buffer])
    );

    for (const klip of lapisan) {
      jeda(klip);
      klip.permintaan?.abort();
    }

    halaman = halamanBaharu;
    lapisan = (SFX_HALAMAN[halaman] ?? []).map(([kunci, volume]) => ({
      kunci,
      volume,
      buffer: sediaAda.get(kunci),
      ofset: 0
    }));

    if (konteks) {
      for (const klip of lapisan) void muatKlip(klip);
    }

    kemasKini();
  }

  async function aktifkan(konteksSediaAda) {
    try {
      if (!konteks) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        konteks = konteksSediaAda ?? (Audio ? new Audio() : undefined);
        if (!konteks) return;

        saluranSfx = konteks.createGain();
        sasaranGain = bisu ? 0 : narasiAktif ? VOLUME_SEMASA_NARASI : 1;
        saluranSfx.gain.value = sasaranGain;
        saluranSfx.connect(konteks.destination);

        konteks.addEventListener("statechange", kemasKini);

        for (const klip of lapisan) void muatKlip(klip);
      }

      if (konteks.state !== "running") await konteks.resume();
      kemasKini();
    } catch (ralat) {
      console.warn("Bunyi latar belum boleh diaktifkan.", ralat);
    }
  }

  function tetapkanNarasi(aktif) {
    narasiAktif = aktif;
    larasCampuran();
  }

  function tetapkanBisu(aktif) {
    bisu = aktif;
    larasCampuran();
  }

  return { aktifkan, pilihHalaman, tetapkanNarasi, tetapkanBisu };
}