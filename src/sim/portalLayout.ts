export interface PortalViewportRect {
  id: string;
  vpX: number;
  vpY: number;
  vpW: number;
  vpH: number;
}

export interface PortalCameraProjection {
  useViewOffset: boolean;
  fullW: number;
  fullH: number;
  offsetX: number;
  offsetY: number;
  aspect: number;
  azimuthOffset: number;
}

export interface PortalUnionBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * Computes the union bounding box spanning all active entangled viewport rects.
 */
export function computePortalUnion(portals: PortalViewportRect[]): PortalUnionBounds {
  if (portals.length === 0) {
    return { minX: 0, minY: 0, maxX: 1280, maxY: 720, width: 1280, height: 720 };
  }

  let minX = portals[0].vpX;
  let minY = portals[0].vpY;
  let maxX = portals[0].vpX + Math.max(1, portals[0].vpW);
  let maxY = portals[0].vpY + Math.max(1, portals[0].vpH);

  for (let i = 1; i < portals.length; i++) {
    const p = portals[i];
    const pw = Math.max(1, p.vpW);
    const ph = Math.max(1, p.vpH);
    if (p.vpX < minX) minX = p.vpX;
    if (p.vpY < minY) minY = p.vpY;
    if (p.vpX + pw > maxX) maxX = p.vpX + pw;
    if (p.vpY + ph > maxY) maxY = p.vpY + ph;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

/**
 * Resolves exact distortion-free Three.js camera projection across multi-screen / floating portals.
 * - Separated portals share one continuous virtual canvas (union rect) via camera.setViewOffset
 *   with aspect = unionW / unionH so the character is always centered across the cluster.
 * - Identical / overlapping browser tabs fall back cleanly to synchronized multi-angle witness views.
 */
export function computePortalCameraProjection(
  selfPortal: PortalViewportRect,
  allPortals: PortalViewportRect[],
  isEntangled: boolean,
  forceAngleMode = false
): PortalCameraProjection {
  const selfW = Math.max(1, selfPortal.vpW);
  const selfH = Math.max(1, selfPortal.vpH);
  const selfAspect = selfW / selfH;

  if (!isEntangled || allPortals.length <= 1 || forceAngleMode) {
    const selfIndex = Math.max(
      0,
      allPortals.findIndex((p) => p.id === selfPortal.id)
    );
    return {
      useViewOffset: false,
      fullW: selfW,
      fullH: selfH,
      offsetX: 0,
      offsetY: 0,
      aspect: selfAspect,
      azimuthOffset: forceAngleMode && isEntangled ? selfIndex * 0.95 : 0,
    };
  }

  const union = computePortalUnion(allPortals);
  const isSpatiallySeparated =
    union.width > selfW + 24 || union.height > selfH + 24;

  if (!isSpatiallySeparated) {
    // Portals overlap on nearly identical screen coords (e.g. two browser tabs):
    // give secondary tabs a clean synchronized multi-angle perspective instead of blank crop.
    const selfIndex = Math.max(
      0,
      allPortals.findIndex((p) => p.id === selfPortal.id)
    );
    return {
      useViewOffset: false,
      fullW: selfW,
      fullH: selfH,
      offsetX: 0,
      offsetY: 0,
      aspect: selfAspect,
      azimuthOffset: selfIndex * 0.95,
    };
  }

  return {
    useViewOffset: true,
    fullW: union.width,
    fullH: union.height,
    offsetX: selfPortal.vpX - union.minX,
    offsetY: selfPortal.vpY - union.minY,
    aspect: union.width / union.height,
    azimuthOffset: 0,
  };
}
