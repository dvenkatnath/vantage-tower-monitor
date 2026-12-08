import { useEffect, useRef, useState } from "react";
import type { CameraMode, FocusId, Site } from "@/data/intel";
import type { SceneApi, SceneHandle, Telemetry } from "@/components/tower-engine";

export type { Telemetry };

export function TowerScene({
  focus,
  cameraMode,
  site,
  reduce,
  onTelemetry,
}: {
  focus: FocusId;
  cameraMode: CameraMode;
  site: Site;
  reduce: boolean;
  onTelemetry: (t: Telemetry) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SceneHandle | null>(null);
  const api = useRef<SceneApi>({ focus, cameraMode, reduce, onTelemetry });
  const siteRef = useRef(site);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  api.current.focus = focus;
  api.current.cameraMode = cameraMode;
  api.current.reduce = reduce;
  api.current.onTelemetry = onTelemetry;
  siteRef.current = site;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dead = false;
    (async () => {
      try {
        const [THREE, { mountScene }] = await Promise.all([import("three"), import("@/components/tower-engine")]);
        if (dead) return;
        handle.current = mountScene(THREE, canvas, api.current);
        handle.current.setSite(siteRef.current);
        setStatus("ready");
      } catch {
        if (!dead) setStatus("error");
      }
    })();
    return () => {
      dead = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, []);

  useEffect(() => {
    handle.current?.setSite(siteRef.current);
  }, [site.id]);

  return (
    <>
      <canvas ref={canvasRef} aria-label="Animated drone inspection of the selected tower" />
      {status !== "ready" ? (
        <div className="stage-note">
          {status === "error" ? "This view needs WebGL. The briefing, narration and charts still work." : "Building the mast…"}
        </div>
      ) : null}
    </>
  );
}
