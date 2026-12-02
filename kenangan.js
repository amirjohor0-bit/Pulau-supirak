import * as THREE from "three";

function cariKepala(objek, namaTitik, namaRig) {
  let titikKepala = objek.getObjectByName(namaTitik);
  const rig = objek.getObjectByName(namaRig) ??
    objek.getObjectByName(namaRig.replace(".", ""));

  rig?.traverse((nod) => {
    if (!titikKepala && /^head_end(?:_\d+)?$/i.test(nod.name)) {
      titikKepala = nod;
    }
  });

  return titikKepala;
}

function ciptaSpriteAwan(diorama, kanvas) {
  const tekstur = new THREE.CanvasTexture(kanvas);
  tekstur.colorSpace = THREE.SRGBColorSpace;

  const bahan = new THREE.SpriteMaterial({
    map: tekstur,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });

  const awan = new THREE.Sprite(bahan);
  awan.visible = false;
  awan.renderOrder = 20;
  diorama.add(awan);
  return awan;
}

export function ciptaKenanganRagam(objek, diorama, lebar, mixer, aksiRagam) {
  const titikKepala = cariKepala(objek, "KenanganRagam", "Armature.006");
  if (!titikKepala) {
    console.warn("Halaman 8: titik kepala Ragam tidak ditemui.");
    return;
  }

  const kanvas = document.createElement("canvas");
  kanvas.width = 512;
  kanvas.height = 352;
  const lukis = kanvas.getContext("2d");
  if (!lukis) return;

  const awan = ciptaSpriteAwan(diorama, kanvas);
  const { material: bahan } = awan;
  awan.center.set(179 / 512, 22 / 352);
  awan.scale.set(lebar * 0.47, lebar * 0.47 * 352 / 512, 1);

  let gambarSedia = false;
  const gambar = new Image();

  gambar.onload = () => {
    lukis.beginPath();
    lukis.moveTo(95, 281);
    lukis.bezierCurveTo(12, 281, 13, 169, 54, 150);
    lukis.bezierCurveTo(26, 86, 101, 35, 148, 65);
    lukis.bezierCurveTo(163, 5, 265, 0, 299, 49);
    lukis.bezierCurveTo(370, 11, 439, 59, 440, 110);
    lukis.bezierCurveTo(508, 122, 510, 230, 455, 252);
    lukis.bezierCurveTo(444, 278, 419, 283, 388, 281);
    lukis.closePath();

    lukis.save();
    lukis.clip();
    lukis.fillStyle = "#fff4d8";
    lukis.fillRect(0, 0, 512, 352);

    const lebarAsal = gambar.naturalWidth;
    const tinggiAsal = gambar.naturalHeight;

    lukis.drawImage(
      gambar,
      lebarAsal * 0.21, tinggiAsal * 0.2,
      lebarAsal * 0.56, tinggiAsal * 0.58,
      24, 20, 464, 264
    );

    lukis.restore();

    lukis.lineWidth = 8;
    lukis.strokeStyle = "#fff1ce";
    lukis.stroke();

    for (const [x, y, jejari] of [[198, 304, 12], [179, 330, 7]]) {
      lukis.beginPath();
      lukis.arc(x, y, jejari, 0, Math.PI * 2);
      lukis.fillStyle = "#fff1ce";
      lukis.fill();
    }

    bahan.map.needsUpdate = true;
    gambarSedia = true;
  };

  gambar.onerror = () => console.warn("Semak fail assets/image/1.JPG untuk awan kenangan.");
  gambar.src = "./assets/image/1.JPG";

  const kedudukan = new THREE.Vector3();
  const tempoh = aksiRagam?.getClip().duration || 4;

  return function kemasKiniKenangan() {
    const saat = aksiRagam?.time ?? mixer.time % tempoh;
    const mula = tempoh * 0.39;
    const tamat = tempoh * 0.95;
    const pudar = THREE.MathUtils.clamp(
      Math.min((saat - mula) / 0.25, (tamat - saat) / 0.30),
      0,
      1
    );

    awan.visible = gambarSedia && pudar > 0;
    if (!awan.visible) return;

    titikKepala.getWorldPosition(kedudukan);
    diorama.worldToLocal(kedudukan);
    kedudukan.y += lebar * 0.04;
    awan.position.copy(kedudukan);
    bahan.opacity = pudar;
  };
}

function lukisAwanRibut(lukis, gambar) {
  // Garis awan pada ilustrasi storyboard Halaman 2 bersaiz 1920 × 1080.
  const bentuk = new Path2D();
  bentuk.moveTo(1228, 239);
  bentuk.bezierCurveTo(1192, 193, 1220, 149, 1277, 132);
  bentuk.bezierCurveTo(1293, 75, 1348, 53, 1390, 87);
  bentuk.bezierCurveTo(1423, 44, 1486, 40, 1527, 85);
  bentuk.bezierCurveTo(1561, 64, 1606, 77, 1618, 134);
  bentuk.bezierCurveTo(1681, 138, 1714, 195, 1681, 253);
  bentuk.bezierCurveTo(1710, 313, 1679, 352, 1624, 365);
  bentuk.bezierCurveTo(1610, 413, 1554, 440, 1510, 406);
  bentuk.bezierCurveTo(1484, 438, 1427, 451, 1391, 414);
  bentuk.bezierCurveTo(1352, 417, 1316, 403, 1299, 368);
  bentuk.bezierCurveTo(1235, 371, 1177, 309, 1228, 239);
  bentuk.closePath();

  lukis.save();
  lukis.translate(-1197, -43);
  lukis.save();
  lukis.clip(bentuk);
  lukis.drawImage(gambar, 0, 0, 1920, 1080);
  lukis.restore();
  lukis.lineWidth = 5;
  lukis.strokeStyle = "#dbefff";
  lukis.stroke(bentuk);
  lukis.restore();

  lukis.lineWidth = 3;
  lukis.strokeStyle = "#5886a5";
  lukis.fillStyle = "#dbefff";

  for (const [x, y, jejari] of [[143, 408, 11], [113, 435, 6]]) {
    lukis.beginPath();
    lukis.arc(x, y, jejari, 0, Math.PI * 2);
    lukis.fill();
    lukis.stroke();
  }
}

function ciptaKebimbanganSupirak(objek, diorama, lebar, mixer) {
  const titikKepala = cariKepala(objek, "KebimbanganSupirak", "Armature.003");
  if (!titikKepala) {
    console.warn("Halaman 2: titik kepala Supirak tidak ditemui.");
    return;
  }

  const kanvas = document.createElement("canvas");
  kanvas.width = 512;
  kanvas.height = 448;
  const lukis = kanvas.getContext("2d");
  if (!lukis) return;

  const awan = ciptaSpriteAwan(diorama, kanvas);
  awan.name = "AwanKebimbanganSupirak";
  awan.center.set(113 / kanvas.width, 13 / kanvas.height);

  let gambarSedia = false;
  const gambar = new Image();

  gambar.onload = () => {
    lukisAwanRibut(lukis, gambar);
    awan.material.map.needsUpdate = true;
    gambarSedia = true;
  };

  gambar.onerror = () => console.warn("Semak fail assets/image/2.JPG untuk awan kebimbangan.");
  gambar.src = new URL("./assets/image/2.JPG", import.meta.url).href;

  const kedudukan = new THREE.Vector3();
  const nisbah = kanvas.height / kanvas.width;

  return function kemasKiniKebimbangan() {
    const saat = mixer.time;
    const pudar = THREE.MathUtils.smoothstep(saat, 0.45, 1.15);

    awan.visible = gambarSedia && pudar > 0;
    if (!awan.visible) return;

    titikKepala.getWorldPosition(kedudukan);
    diorama.worldToLocal(kedudukan);

    const denyut = Math.sin(saat * 1.65);
    kedudukan.y += lebar * (0.037 + 0.004 * denyut);
    awan.position.copy(kedudukan);

    const saiz = lebar * 0.34 * (1 + 0.035 * denyut);
    awan.scale.set(saiz, saiz * nisbah, 1);
    awan.material.opacity = pudar;
  };
}

export function ciptaAwanFikiran(halaman, gltf, diorama, lebar, mixer) {
  if (halaman === 2) {
    return ciptaKebimbanganSupirak(gltf.scene, diorama, lebar, mixer);
  }

  if (halaman === 8) {
    const klipRagam = gltf.animations.find((klip) => /baselayer[._]002$/i.test(klip.name));
    const aksiRagam = klipRagam ? mixer.existingAction(klipRagam) : null;
    return ciptaKenanganRagam(gltf.scene, diorama, lebar, mixer, aksiRagam);
  }
}