import React, { useEffect, useRef, useState } from 'react';
import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  DirectionalLight,
  Vector3,
  Color3,
  SceneLoader,
  StandardMaterial,
  PBRMaterial
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

interface ModelViewerProps {
  url?: string;
  onLoad?: () => void;
  onError?: () => void;
}

const LoadingAnimation = () => {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-purple-900/20 to-blue-900/20 backdrop-blur-sm">
      <div className="flex flex-col items-center space-y-4">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-cyan-400/30 rounded-full animate-spin">
            <div className="absolute inset-2 border-4 border-purple-400/50 rounded-full animate-spin animate-reverse"></div>
            <div className="absolute inset-4 border-4 border-pink-400/70 rounded-full animate-spin"></div>
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
          </div>
        </div>
        <div className="flex space-x-1">
          <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"></div>
          <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
          <div className="w-2 h-2 bg-pink-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
        </div>
        <p className="text-cyan-400 font-mono text-sm tracking-wider animate-pulse">
          Loading Model...
        </p>
      </div>
    </div>
  );
};

export default function ModelViewer({
  url = "http://chalee-typora.oss-cn-beijing.aliyuncs.com/glb/chalee.glb",
  onLoad,
  onError
}: ModelViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const sceneRef = useRef<Scene | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const initBabylonScene = async () => {
    if (!canvasRef.current) return;

    try {
      const canvas = canvasRef.current;
      const engine = new Engine(canvas, true);
      const scene = new Scene(engine);

      engineRef.current = engine;
      sceneRef.current = scene;

      // 设置相机
      const camera = new ArcRotateCamera(
        "camera",
        -Math.PI / 2,
        Math.PI / 2.5,
        4,
        Vector3.Zero(),
        scene
      );
      camera.attachControl(canvas, true);
      camera.setTarget(Vector3.Zero());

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

      // 启用抗锯齿和优化设置
      scene.getEngine().setHardwareScalingLevel(1);
      scene.audioEnabled = false; // 禁用音频以提高性能

      // 加载模型
      try {
        const result = await SceneLoader.ImportMeshAsync("", "", url, scene);

        if (result.meshes.length > 0) {
          console.log("模型加载成功，网格数量:", result.meshes.length);
          console.log("网格列表:", result.meshes.map(m => ({ name: m.name, visible: m.isVisible })));

          // 计算所有网格的边界框
          let minBounds = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE);
          let maxBounds = new Vector3(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE);

          result.meshes.forEach(mesh => {
            if (mesh.getBoundingInfo && mesh.name !== "__root__") {
              mesh.computeWorldMatrix(true);
              const boundingInfo = mesh.getBoundingInfo();
              const min = boundingInfo.boundingBox.minimumWorld;
              const max = boundingInfo.boundingBox.maximumWorld;

              minBounds = Vector3.Minimize(minBounds, min);
              maxBounds = Vector3.Maximize(maxBounds, max);

              // 确保网格材质正确
              if (mesh.material) {
                mesh.material.backFaceCulling = false;
                if (mesh.material instanceof PBRMaterial) {
                  mesh.material.metallic = mesh.material.metallic ?? 0.1;
                  mesh.material.roughness = mesh.material.roughness ?? 0.8;
                }
              }

              // 确保网格可见和启用
              mesh.isVisible = true;
              mesh.setEnabled(true);
            }
          });

          // 计算模型的中心和大小
          const center = Vector3.Center(minBounds, maxBounds);
          const size = maxBounds.subtract(minBounds);
          const maxDimension = Math.max(size.x, size.y, size.z);

          // 设置合适的缩放比例
          const targetSize = 2;
          const scaleFactor = targetSize / maxDimension;

          // 应用变换到所有网格
          result.meshes.forEach(mesh => {
            if (mesh.name !== "__root__") {
              mesh.scaling = new Vector3(scaleFactor, scaleFactor, scaleFactor);
              mesh.position = mesh.position.subtract(center).scale(scaleFactor);
            }
          });

          // 如果有根网格，调整其位置
          const rootMesh = result.meshes.find(mesh => mesh.name === "__root__") || result.meshes[0];
          if (rootMesh) {
            rootMesh.position.y = -1;
          }

          // 调整相机以适应模型
          const cameraDistance = Math.max(3, targetSize * 2);
          camera.radius = cameraDistance;
          // camera.setTarget(Vector3.Zero());
          camera.setTarget(new Vector3(0, size.y * scaleFactor * 0.3, 0));

          console.log("模型处理完成，中心点:", center, "大小:", size, "缩放:", scaleFactor);

          setIsLoading(false);
          onLoad?.();
        }
      } catch (error) {
        console.error("Model loading error:", error);
        setIsLoading(false);
        setHasError(true);
        onError?.();
      }

      // 渲染循环
      engine.runRenderLoop(() => {
        scene.render();
      });

      // 处理窗口大小变化
      const handleResize = () => {
        engine.resize();
      };
      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('resize', handleResize);
        engine.dispose();
      };
    } catch (error) {
      console.error("Babylon.js initialization error:", error);
      setIsLoading(false);
      setHasError(true);
      onError?.();
    }
  };

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    initBabylonScene().then((cleanupFn) => {
      cleanup = cleanupFn;
    });

    return () => {
      cleanup?.();
    };
  }, [url]);

  const handleRetry = () => {
    setHasError(false);
    setIsLoading(true);

    // 清理现有的引擎和场景
    if (engineRef.current) {
      engineRef.current.dispose();
      engineRef.current = null;
    }
    if (sceneRef.current) {
      sceneRef.current.dispose();
      sceneRef.current = null;
    }

    // 重新初始化场景
    initBabylonScene();
  };

  return (
    <div className="w-full h-96 relative">
      {isLoading && <LoadingAnimation />}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-red-900/20 to-orange-900/20 backdrop-blur-sm">
          <div className="text-center">
            <div className="text-red-400 text-lg mb-2">⚠️</div>
            <p className="text-red-400 font-mono text-sm">Failed to load model</p>
            <button
              onClick={handleRetry}
              className="mt-2 px-4 py-1 bg-red-600/20 border border-red-400 text-red-400 rounded hover:bg-red-600/30 transition-colors text-xs"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ outline: 'none' }}
      />
    </div>
  );
}