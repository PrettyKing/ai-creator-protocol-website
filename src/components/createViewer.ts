import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_meshopt_compression';
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization';
import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Animations/animatable';
import '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/loaders/glTF/2.0/glTFLoader';
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_specular';

MeshoptCompression.Configuration = {
  decoder: { url: new URL('meshoptimizer/meshopt_decoder.js', import.meta.url).href },
};

export function createViewer(canvas: HTMLCanvasElement, url: string) {
  const engine = new Engine(canvas, true);
  const resize = () => engine.resize();
  const dispose = () => {
    window.removeEventListener('resize', resize);
    engine.dispose();
  };

  async function load() {
    const scene = new Scene(engine);

    // 设置相机
    const camera = new ArcRotateCamera(
      "camera",
      Math.PI / 2,
      Math.PI / 2,
      4,
      Vector3.Zero(),
      scene
    );
    camera.attachControl(canvas, true);

    // 设置相机限制
    camera.lowerRadiusLimit = 1;
    camera.upperRadiusLimit = 10;
    camera.lowerBetaLimit = 0.1;
    camera.upperBetaLimit = Math.PI - 0.1;

    // 设置灯光
    const ambientLight = new HemisphericLight("ambientLight", new Vector3(0, 1, 0), scene);
    ambientLight.intensity = 0.6;

    const directionalLight = new DirectionalLight("directionalLight", new Vector3(-1, -1, -0.5), scene);
    directionalLight.intensity = 1.0;
    directionalLight.position = new Vector3(10, 10, 5);

    // 添加额外的光源以改善照明
    const fillLight = new DirectionalLight("fillLight", new Vector3(1, -0.5, 0.5), scene);
    fillLight.intensity = 0.4;
    fillLight.position = new Vector3(-5, 3, -5);

    // 设置场景背景
    scene.clearColor = new Color3(0, 0, 0).toColor4();

    // 加载模型
    const result = await SceneLoader.ImportMeshAsync("", "", url, scene);

    if (scene.isDisposed) return;
    if (!result.meshes.length) throw new Error('Empty model');

    // Preserve the glTF node hierarchy and handedness when fitting the model.
    const root = result.meshes[0];
    const { min, max } = root.getHierarchyBoundingVectors(true);
    const extent = max.subtract(min);
    const scale = 2 / Math.max(extent.x, extent.y, extent.z);
    if (!Number.isFinite(scale) || scale <= 0) throw new Error('Invalid model bounds');
    root.scaling.scaleInPlace(scale);
    root.position.subtractInPlace(Vector3.Center(min, max).scale(scale));

    for (const mesh of result.meshes) {
      if (mesh.material) mesh.material.backFaceCulling = false;
      if (mesh.material instanceof PBRMaterial) {
        mesh.material.metallic = mesh.material.metallic ?? 0.1;
        mesh.material.roughness = mesh.material.roughness ?? 0.8;
      }
    }

    engine.resize();
    camera.radius = 3;
    window.addEventListener('resize', resize);
    engine.runRenderLoop(() => scene.render());
  }

  return { ready: load(), dispose };
}
