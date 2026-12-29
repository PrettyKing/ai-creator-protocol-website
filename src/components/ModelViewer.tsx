import React, { useEffect, useRef, useState } from 'react';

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
  url = new URL('../assets/chalee.glb', import.meta.url).href,
  onLoad,
  onError
}: ModelViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    setIsLoading(true);
    setHasError(false);

    async function start(target: HTMLCanvasElement) {
      try {
        const { createViewer } = await import(/* webpackChunkName: "viewer" */ './createViewer');
        if (cancelled) return;
        const viewer = createViewer(target, url);
        dispose = viewer.dispose;
        await viewer.ready;
        if (cancelled) return;
        setIsLoading(false);
        onLoad?.();
      } catch (error) {
        if (cancelled) return;
        dispose?.();
        dispose = undefined;
        console.error('Model loading error:', error);
        setIsLoading(false);
        setHasError(true);
        onError?.();
      }
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        if (!cancelled) void start(canvas);
      }
    });
    observer.observe(canvas);

    return () => {
      cancelled = true;
      observer.disconnect();
      dispose?.();
    };
  }, [url, attempt, onLoad, onError]);

  return (
    <div className="w-full h-96 relative">
      {isLoading && <LoadingAnimation />}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-red-900/20 to-orange-900/20 backdrop-blur-sm">
          <div className="text-center">
            <div className="text-red-400 text-lg mb-2">⚠️</div>
            <p className="text-red-400 font-mono text-sm">Failed to load model</p>
            <button
              onClick={() => setAttempt(n => n + 1)}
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