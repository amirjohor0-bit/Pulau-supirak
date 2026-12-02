import * as THREE from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MindARThree } from "mindar";
import { scenes } from "./scenes.js";
import { ciptaAwanFikiran } from "./kenangan.js";
import { ciptaSfx } from "./sfx.js";

const sfx = ciptaSfx();

const TARGETS = "./assets/targets/targets.mind";
const FOLDER_NARASI = { bm: "bm", en: "bi", tambonuo: null };
const ARAHAN = "Letakkan buku rata dan halakan kamera pada seluruh halaman A5.";
// Kesemua 13 ilustrasi dalam targets.mind berukuran 4960 × 7016 piksel.
const NISBAH_SASARAN_A5 = 7016 / 4960;
const ZUM_MIN = 0.50;
const ZUM_MAX = 2.50;
const LANGKAH_ZUM = 0.15;
const PUTAR_PER_PIKSEL = 0.008;
const CONDONG_MAKS = Math.PI / 3;

const persediaan = document.getElementById("persediaan");
const paparan = document.getElementById("paparan-kamera");
const ruangKamera = document.getElementById("camera");
const panduan = document.getElementById("panduan-imbas");
const mula = document.getElementById("mula");
const tutup = document.getElementById("tutup");
const dengar = document.getElementById("dengar");
const status = document.getElementById("status");
const statusImbas = document.getElementById("status-imbas");
const statusBunyi = document.getElementById("status-bunyi");
const pilihanPersediaan = document.getElementById("bahasa-persediaan");
const pilihanKamera = document.getElementById("bahasa-kamera");
const panelZum = document.getElementById("zum-ar");
const zumKurang = document.getElementById("zum-kurang");
const zumTambah = document.getElementById("zum-tambah");

const draco = new DRACOLoader().setDecoderPath(
  "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/"
);
const pemuatModel = new GLTFLoader().setDRACOLoader(draco);
const jam = new THREE.Clock(false);

let enjin;
let sedangMembuka = false;
let mahuImbas = false;
let imbasan;
let modelTerakhir;
let konteksAudio;
let narasi;
let bahasa = "bm";

const penuding = new Map();

const sinar = new THREE.Raycaster();
const kedudukanSkrin = new THREE.Vector2();
const satahBuku = new THREE.Plane();
const normalBuku = new THREE.Vector3();
const pusatBuku = new THREE.Vector3();
const titikLama = new THREE.Vector3();
const titikBaharu = new THREE.Vector3();

function kemasKiniZum() {
  if (!panelZum) return;
  panelZum.hidden = !imbasan?.model;
  if (!imbasan?.model) return;

  const nilai = imbasan.zum;
  zumKurang.disabled = nilai <= ZUM_MIN + 0.001;
  zumTambah.disabled = nilai >= ZUM_MAX - 0.001;
}

function setZum(nilai) {
  if (!imbasan?.model || !Number.isFinite(nilai)) return;

  imbasan.zum = THREE.MathUtils.clamp(nilai, ZUM_MIN, ZUM_MAX);
  const { diorama, skalaAsas } = imbasan.model;
  diorama.scale.copy(skalaAsas).multiplyScalar(imbasan.zum);
  kemasKiniZum();
}

function ukuranDuaJari() {
  const [pertama, kedua] = penuding.values();
  return {
    x: (pertama.x + kedua.x) / 2,
    y: (pertama.y + kedua.y) / 2,
    jarak: Math.hypot(pertama.x - kedua.x, pertama.y - kedua.y)
  };
}

function putarModel(dari, ke) {
  const putaran = imbasan.model.diorama.rotation;
  putaran.y += (ke.x - dari.x) * PUTAR_PER_PIKSEL;
  putaran.x = THREE.MathUtils.clamp(
    putaran.x + (ke.y - dari.y) * PUTAR_PER_PIKSEL,
    Math.PI / 2 - CONDONG_MAKS,
    Math.PI / 2 + CONDONG_MAKS
  );
}

function sentuhSatahBuku(skrin, bingkai, kamera, titik) {
  kedudukanSkrin.set(
    2 * (skrin.x - bingkai.left) / bingkai.width - 1,
    1 - 2 * (skrin.y - bingkai.top) / bingkai.height
  );
  sinar.setFromCamera(kedudukanSkrin, kamera);

  // Elakkan lompatan jika kamera hampir selari dengan halaman.
  if (Math.abs(sinar.ray.direction.dot(satahBuku.normal)) < 0.10) return false;
  return sinar.ray.intersectPlane(satahBuku, titik) !== null;
}

function alihModel(dari, ke) {
  const diorama = imbasan?.model?.diorama;
  const anchorBuku = diorama?.parent;
  if (!anchorBuku || !enjin) return;

  const bingkai = ruangKamera.getBoundingClientRect();
  if (!bingkai.width || !bingkai.height) return;

  const kamera = enjin.camera;
  kamera.updateWorldMatrix(true, false);
  anchorBuku.updateWorldMatrix(true, false);
  normalBuku.set(0, 0, 1).transformDirection(anchorBuku.matrixWorld);
  pusatBuku.setFromMatrixPosition(anchorBuku.matrixWorld);
  satahBuku.setFromNormalAndCoplanarPoint(normalBuku, pusatBuku);

  if (!sentuhSatahBuku(dari, bingkai, kamera, titikLama) ||
      !sentuhSatahBuku(ke, bingkai, kamera, titikBaharu)) return;

  anchorBuku.worldToLocal(titikLama);
  anchorBuku.worldToLocal(titikBaharu);

  const delta = titikBaharu.sub(titikLama);
  const kedudukan = diorama.position;
  kedudukan.x = THREE.MathUtils.clamp(kedudukan.x + delta.x, -0.45, 0.45);
  kedudukan.y = THREE.MathUtils.clamp(kedudukan.y + delta.y, -0.60, 0.60);
}

ruangKamera.addEventListener("pointerdown", (acara) => {
  if (acara.button !== 0 || !imbasan?.model || penuding.size >= 2) return;
  if (penuding.size && (acara.pointerType !== "touch" ||
      [...penuding.values()].some((titik) => titik.jenis !== "touch"))) return;

  penuding.set(acara.pointerId, {
    x: acara.clientX, y: acara.clientY, jenis: acara.pointerType
  });
  ruangKamera.setPointerCapture(acara.pointerId);
});

ruangKamera.addEventListener("pointermove", (acara) => {
  const dari = penuding.get(acara.pointerId);
  if (!dari || !imbasan?.model) return;

  const duaJari = penuding.size === 2;
  const sebelum = duaJari ? ukuranDuaJari() : null;
  const ke = { x: acara.clientX, y: acara.clientY, jenis: dari.jenis };
  penuding.set(acara.pointerId, ke);

  if (duaJari) {
    const selepas = ukuranDuaJari();
    if (sebelum.jarak >= 8 && selepas.jarak >= 8) {
      setZum(imbasan.zum * selepas.jarak / sebelum.jarak);
    }
    alihModel(sebelum, selepas);
  } else if (dari.jenis !== "touch" && acara.shiftKey) {
    alihModel(dari, ke);
  } else {
    putarModel(dari, ke);
  }
});

for (const acara of ["pointerup", "pointercancel", "lostpointercapture"]) {
  ruangKamera.addEventListener(acara, (input) => penuding.delete(input.pointerId));
}

ruangKamera.addEventListener("wheel", (acara) => {
  if (!imbasan?.model) return;
  acara.preventDefault();

  const unit = acara.deltaMode === 1 ? 16 : acara.deltaMode === 2 ? ruangKamera.clientHeight : 1;
  const anjakan = THREE.MathUtils.clamp(acara.deltaY * unit, -150, 150);
  setZum(imbasan.zum * Math.exp(-anjakan * 0.0018));
}, { passive: false });

zumKurang?.addEventListener("click", () => setZum((imbasan?.zum ?? 1) - LANGKAH_ZUM));
zumTambah?.addEventListener("click", () => setZum((imbasan?.zum ?? 1) + LANGKAH_ZUM));

function kemasKiniBunyi() {
  sfx.tetapkanNarasi(Boolean(narasi));
  dengar.textContent = narasi ? "Henti" : "Dengar";
  dengar.setAttribute("aria-pressed", String(Boolean(narasi)));
  dengar.disabled = !imbasan?.model || !FOLDER_NARASI[bahasa];
  statusBunyi.textContent = imbasan?.model && !FOLDER_NARASI[bahasa]
    ? "Rakaman Tambonuo dalam persediaan."
    : "";
}

function aktifkanAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      konteksAudio ??= new Audio();
      void sfx.aktifkan(konteksAudio);
    }
  } catch (ralat) {
    console.warn("Audio tidak dapat diaktifkan.", ralat);
  }
}

function hentiNarasi() {
  const lama = narasi;
  narasi = undefined;
  if (lama) {
    lama.permintaan.abort();
    if (lama.sumber) {
      lama.sumber.onended = null;
      lama.sumber.stop();
      lama.sumber.disconnect();
    }
  }
  kemasKiniBunyi();
}

async function mainNarasi() {
  const folder = FOLDER_NARASI[bahasa];
  if (!mahuImbas || !imbasan?.model || !folder || narasi) return;
  if (!konteksAudio) {
    statusBunyi.textContent = "Audio tidak tersedia pada pelayar ini.";
    return;
  }

  const namaFail = `PAGE ${imbasan.babak.halaman}.mp3`;
  const laluan = `./assets/audio/narasi/${folder}/${encodeURIComponent(namaFail)}`;
  const cubaan = { permintaan: new AbortController() };
  narasi = cubaan;
  kemasKiniBunyi();

  try {
    const respons = await fetch(laluan, { signal: cubaan.permintaan.signal });
    if (!respons.ok) throw new Error(`HTTP ${respons.status} — ${laluan}`);
    const rakaman = await konteksAudio.decodeAudioData(await respons.arrayBuffer());
    if (narasi !== cubaan) return;
    if (konteksAudio.state !== "running") {
      hentiNarasi();
      statusBunyi.textContent = "Tekan Dengar untuk mengaktifkan audio.";
      return;
    }

    const sumber = konteksAudio.createBufferSource();
    sumber.buffer = rakaman;
    sumber.connect(konteksAudio.destination);
    sumber.onended = () => {
      sumber.disconnect();
      if (narasi === cubaan) {
        narasi = undefined;
        kemasKiniBunyi();
      }
    };
    sumber.start();
    cubaan.sumber = sumber;
  } catch (ralat) {
    if (narasi !== cubaan) return;
    hentiNarasi();
    statusBunyi.textContent = `Audio gagal dimuatkan. Semak ${folder}/${namaFail}.`;
    console.error(ralat);
  }
}

function pilihBahasa(nilai) {
  if (!Object.hasOwn(FOLDER_NARASI, nilai)) return;
  bahasa = nilai;
  pilihanPersediaan.value = nilai;
  pilihanKamera.value = nilai;
  try {
    localStorage.setItem("bahasa-narasi", nilai);
  } catch {
    // Pilihan masih digunakan pada sesi ini.
  }
  hentiNarasi();
  if (imbasan?.model) {
    aktifkanAudio();
    void mainNarasi();
  }
}

function buangModel({ diorama, mixer, objek }) {
  mixer.stopAllAction();
  mixer.uncacheRoot(objek);
  const aset = new Set();
  const imej = new Set();
  diorama.traverse((nod) => {
    if (nod.geometry) aset.add(nod.geometry);
    if (nod.skeleton) aset.add(nod.skeleton);
    if (!nod.material) return;
    for (const bahan of [nod.material].flat()) {
      aset.add(bahan);
      for (const nilai of Object.values(bahan)) {
        if (!nilai?.isTexture) continue;
        aset.add(nilai);
        if (nilai.image) imej.add(nilai.image);
      }
    }
  });
  for (const item of aset) item.dispose();
  for (const item of imej) item.close?.();
}

function muatModel(babak) {
  if (modelTerakhir?.babak === babak) return modelTerakhir.janji;
  if (modelTerakhir) void modelTerakhir.janji.then(buangModel, () => {});

  const rekod = { babak };
  modelTerakhir = rekod;
  rekod.janji = pemuatModel.loadAsync(babak.model).then((gltf) => {
    const objek = gltf.scene;
    const mixer = new THREE.AnimationMixer(objek);
    for (const klip of gltf.animations) {
      mixer.clipAction(klip).setLoop(THREE.LoopRepeat, Infinity).play();
    }

    mixer.setTime(0);
    objek.updateMatrixWorld(true);

    // GLTFLoader menormalkan nama Mesh_0.001 kepada Mesh_0001.
    const namaTapak = babak.halaman >= 5 && babak.halaman <= 10 ? "Mesh_0001" : "Mesh_0";
    const meshTapak = objek.getObjectByName(namaTapak);
    // Ukur tapak tanah dan laut supaya awan, kapal dan watak tidak mengecilkannya.
    const kotak = new THREE.Box3().setFromObject(meshTapak ?? objek, true);
    if (kotak.isEmpty()) throw new Error("Model GLB tiada objek untuk dipaparkan.");

    const tengah = kotak.getCenter(new THREE.Vector3());
    const saiz = kotak.getSize(new THREE.Vector3());
    const tapak = new THREE.Group();
    tapak.position.set(-tengah.x, -kotak.min.y, -tengah.z);
    tapak.add(objek);

    const diorama = new THREE.Group();
    // MindAR menggunakan lebar ilustrasi sebagai satu unit pada anchor.
    // Padankan lebar X dan panjang Z dengan tepi ilustrasi masing-masing.
    const skalaLebar = 1 / Math.max(saiz.x, 0.001);
    const skalaPanjang = NISBAH_SASARAN_A5 / Math.max(saiz.z, 0.001);
    const skalaTinggi = Math.min(skalaLebar, skalaPanjang);
    const skalaAsas = new THREE.Vector3(skalaLebar, skalaTinggi, skalaPanjang);
    diorama.scale.copy(skalaAsas);
    diorama.add(tapak);

    const awanFikiran = ciptaAwanFikiran(
      babak.halaman, gltf, diorama, Math.max(saiz.x, saiz.z, 0.001), mixer
    );

    return { diorama, mixer, objek, awanFikiran, skalaAsas };
  }).catch((ralat) => {
    if (modelTerakhir === rekod) modelTerakhir = undefined;
    throw ralat;
  });
  return rekod.janji;
}

function kosongkanImbasan() {
  sfx.pilihHalaman(null);
  imbasan?.model?.diorama.removeFromParent();
  imbasan = undefined;
  for (const id of penuding.keys()) {
    if (ruangKamera.hasPointerCapture(id)) ruangKamera.releasePointerCapture(id);
  }
  penuding.clear();
  kemasKiniZum();
  hentiNarasi();
  panduan.hidden = false;
  statusImbas.textContent = ARAHAN;
}

async function jumpaIlustrasi(babak, anchor) {
  if (!mahuImbas) return;
  kosongkanImbasan();
  const pilihan = { babak, zum: 1 };
  imbasan = pilihan;
  panduan.hidden = true;
  statusImbas.textContent = `Memuatkan model Halaman ${babak.halaman}…`;

  try {
    const model = await muatModel(babak);
    if (imbasan !== pilihan) return;
    model.diorama.position.set(0, 0, 0);
    model.diorama.rotation.set(Math.PI / 2, 0, 0);
    anchor.group.add(model.diorama);
    model.mixer.setTime(0);
    pilihan.model = model;
    setZum(1);
    statusImbas.textContent = `Halaman ${babak.halaman} · ${babak.tajukBM}`;
    kemasKiniBunyi();
    void mainNarasi();
    sfx.pilihHalaman(babak.halaman);
  } catch (ralat) {
    if (imbasan !== pilihan) return;
    statusImbas.textContent = `Model gagal dimuatkan. Semak ${babak.model} dan imbas semula.`;
    console.error(ralat);
  }
}

function sediakanEnjin() {
  enjin = new MindARThree({
    container: ruangKamera,
    imageTargetSrc: TARGETS,
    maxTrack: 1,
    filterMinCF: 0.001,
    filterBeta: 0.01,
    missTolerance: 7,
    uiLoading: "no",
    uiScanning: "no",
    uiError: "no"
  });
  enjin.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  enjin.renderer.outputColorSpace = THREE.SRGBColorSpace;

  const langit = new THREE.HemisphereLight(0xffffff, 0x8a9c82, 2.05);
  const utama = new THREE.DirectionalLight(0xffedd1, 2.12);
  utama.position.set(2.5, 4, 3.5);
  enjin.scene.add(langit, utama);

  for (const babak of scenes) {
    const anchor = enjin.addAnchor(babak.targetIndex);
    anchor.onTargetFound = () => jumpaIlustrasi(babak, anchor);
    anchor.onTargetLost = () => {
      if (imbasan?.babak === babak) kosongkanImbasan();
    };
  }
}

function kembaliKePersediaan() {
  mahuImbas = false;
  kosongkanImbasan();
  persediaan.hidden = false;

  if (sedangMembuka) {
    paparan.classList.add("sesi-disembunyikan");
    status.textContent = "Menutup kamera…";
    return;
  }

  if (enjin) {
    enjin.renderer.setAnimationLoop(null);
    if (enjin.controller && enjin.video?.srcObject) {
      enjin.stop();
      enjin.controller.dispose();
    } else {
      enjin.video?.srcObject?.getTracks().forEach((track) => track.stop());
      enjin.video?.remove();
    }
    enjin.video = null;
    enjin.controller = null;
    for (const anchor of enjin.anchors) {
      anchor.visible = false;
      anchor.group.visible = false;
    }
  }

  paparan.hidden = true;
  paparan.classList.remove("sesi-disembunyikan");
  mula.disabled = false;
  mula.focus();
}

mula.addEventListener("click", async () => {
  if (sedangMembuka || mahuImbas) return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    status.textContent = "Guna Live Server pada komputer ini atau pautan HTTPS pada telefon.";
    return;
  }

  // Aktifkan audio ketika pengguna menekan butang.
  aktifkanAudio();
  mahuImbas = sedangMembuka = true;
  mula.disabled = true;
  status.textContent = "";
  persediaan.hidden = true;
  paparan.hidden = false;
  panduan.hidden = false;
  statusImbas.textContent = "Membuka kamera…";
  tutup.focus();

  let mesejRalat = "";
  try {
    const fail = await fetch(TARGETS, { method: "HEAD" });
    if (!mahuImbas) return;
    if (!fail.ok || fail.headers.get("Content-Type")?.includes("text/html")) {
      mesejRalat = "Semak fail assets/targets/targets.mind.";
      return;
    }

    if (!enjin) sediakanEnjin();
    await enjin.start();
    if (!mahuImbas) return;
    if (!imbasan) statusImbas.textContent = ARAHAN;

    jam.start();
    enjin.renderer.setAnimationLoop(() => {
      const delta = Math.min(jam.getDelta(), 0.075);
      const model = imbasan?.model;
      if (model) {
        model.mixer.update(delta);
        model.awanFikiran?.();
      }
      enjin.renderer.render(enjin.scene, enjin.camera);
    });
  } catch (ralat) {
    if (mahuImbas) {
      mesejRalat = "Kamera gagal dibuka. Benarkan akses kamera dan cuba lagi.";
      console.error(ralat);
    }
  } finally {
    sedangMembuka = false;
    if (!mahuImbas || mesejRalat) {
      kembaliKePersediaan();
      status.textContent = mesejRalat;
    }
  }
});

tutup.addEventListener("click", kembaliKePersediaan);
dengar.addEventListener("click", () => {
  if (narasi) {
    hentiNarasi();
  } else {
    aktifkanAudio();
    void mainNarasi();
  }
});

for (const pilihan of [pilihanPersediaan, pilihanKamera]) {
  pilihan.addEventListener("change", () => pilihBahasa(pilihan.value));
}

window.addEventListener("pagehide", kembaliKePersediaan);

let pilihanSimpan;
try {
  pilihanSimpan = localStorage.getItem("bahasa-narasi");
} catch {
  // Guna Bahasa Melayu jika simpanan pelayar tidak tersedia.
}
pilihBahasa(Object.hasOwn(FOLDER_NARASI, pilihanSimpan) ? pilihanSimpan : "bm");
pilihanPersediaan.disabled = false;
mula.disabled = false;
status.textContent = "";