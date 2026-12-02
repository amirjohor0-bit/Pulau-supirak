const senaraiBabak = [
  ["scene-1.glb", "Impian Ragam", "Ragam’s Dream", "kampung"],
  ["scene-2.glb", "Kebimbangan Supirak", "Supirak’s Worries", "kampung"],
  ["scene-3.glb", "Kapal Tiba", "The Ship Arrives", "kampung"],
  ["scene-4.glb", "Janji Ragam", "Ragam’s Promise", "kampung"],
  ["scene-5.glb", "Ucapan Selamat Tinggal", "Saying Goodbye", "kampung"],
  ["scene-6.glb", "Nakhoda Ragam", "Captain Ragam", "pelayaran"],
  ["scene-7.glb", "Perkahwinan di Pulau Intan", "The Wedding on Pulau Intan", "pelayaran"],
  ["scene-8.glb", "Kenangan Kampung Halaman", "Memories of Home", "pelayaran"],
  ["scene-9.glb", "Pertemuan Semula", "The Reunion", "kampung"],
  ["scene-10.glb", "Janji yang Dilupakan", "A Forgotten Promise", "kampung"],
  ["scene-11.glb", "Laut Mula Bergelora", "The Sea Grows Rough", "ribut"],
  ["scene-12.glb", "Kapal Menjadi Batu", "The Ship Turns to Stone", "ribut"],
  ["scene-13.glb", "Pulau Supirak", "Pulau Supirak", "tenang"]
];

export const scenes = senaraiBabak.map(
  ([namaFail, tajukBM, tajukEN, suasana], index) => ({
    halaman: index + 1,
    targetIndex: index,
    model: `./assets/models/${namaFail}`,
    tajukBM,
    tajukEN,
    suasana
  })
);