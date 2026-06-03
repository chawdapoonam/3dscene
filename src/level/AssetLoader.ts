import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS } from '../core/Constants';

export interface GameAssets {
  parrot:     THREE.Object3D;
  mixer:      THREE.AnimationMixer;
  apple:      THREE.Object3D;
  mango:      THREE.Object3D;
  nut:        THREE.Object3D;
  iceAgeNut:  THREE.Object3D;
  tree:       THREE.Object3D;
  flower:     THREE.Object3D;
  grass:      THREE.Object3D;
  shrub:      THREE.Object3D;
  stop:       THREE.Object3D;
}

type ProgressCallback = (pct: number, label: string) => void;

function loadGLTF(loader: GLTFLoader, path: string): Promise<THREE.Object3D> {
  return new Promise((resolve, reject) => {
    loader.load(
      path,
      gltf => {
        const obj = gltf.scene;
        obj.traverse(child => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
        });
        resolve(obj);
      },
      undefined,
      reject,
    );
  });
}

function loadParrot(loader: GLTFLoader): Promise<{ model: THREE.Object3D; mixer: THREE.AnimationMixer }> {
  return new Promise((resolve, reject) => {
    loader.load(
      ASSETS.PARROT,
      gltf => {
        const model = gltf.scene;
        const mixer = new THREE.AnimationMixer(model);
        if (gltf.animations.length) mixer.clipAction(gltf.animations[0]).play();
        model.traverse(child => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) mesh.castShadow = true;
        });
        resolve({ model, mixer });
      },
      undefined,
      reject,
    );
  });
}

export async function loadAll(onProgress?: ProgressCallback): Promise<GameAssets> {
  const loader = new GLTFLoader();
  const total = 10;
  let done = 0;
  const report = (label: string) => { done++; onProgress?.(done / total, label); };

  const [parrotResult, apple, mango, nut, iceAgeNut, tree, flower, grass, shrub, stop] =
    await Promise.all([
      loadParrot(loader).then(r => { report('Parrot');  return r; }),
      loadGLTF(loader, ASSETS.APPLE).then(r       => { report('Apple');   return r; }),
      loadGLTF(loader, ASSETS.MANGO).then(r       => { report('Mango');   return r; }),
      loadGLTF(loader, ASSETS.NUT).then(r         => { report('Nut');     return r; }),
      loadGLTF(loader, ASSETS.ICE_AGE_NUT).then(r => { report('IceNut'); return r; }),
      loadGLTF(loader, ASSETS.TREE).then(r        => { report('Tree');    return r; }),
      loadGLTF(loader, ASSETS.FLOWER).then(r      => { report('Flower');  return r; }),
      loadGLTF(loader, ASSETS.GRASS).then(r       => { report('Grass');   return r; }),
      loadGLTF(loader, ASSETS.SHRUB).then(r       => { report('Shrub');   return r; }),
      loadGLTF(loader, ASSETS.STOP).then(r        => { report('Stop');    return r; }),
    ]);

  return { parrot: parrotResult.model, mixer: parrotResult.mixer, apple, mango, nut, iceAgeNut, tree, flower, grass, shrub, stop };
}
