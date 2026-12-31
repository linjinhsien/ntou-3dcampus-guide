import { Viewer } from '@photo-sphere-viewer/core';
import { GyroscopePlugin } from '@photo-sphere-viewer/gyroscope-plugin';
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin';
import '@photo-sphere-viewer/core/index.css';
import '@photo-sphere-viewer/markers-plugin/index.css';

export const pick4k = (maxTexture, saveData) => maxTexture >= 4096 && !saveData;

function maxTextureSize() {
  const gl = document.createElement('canvas').getContext('webgl2');
  return gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
}

export function openPanorama({ container, pos, caption, links, nameOf, onLink, onError, preloaded2k }) {
  const url = (level) => `./pano/${pos}-${level}.webp`;
  const viewer = new Viewer({
    container,
    caption,
    loadingImg: url('thumb'),
    navbar: ['zoom', 'gyroscope', 'caption', 'fullscreen'],
    plugins: [
      GyroscopePlugin,
      MarkersPlugin.withConfig({
        markers: links.map((link) => {
          const element = document.createElement('button');
          element.type = 'button';
          element.className = 'hotspot';
          element.textContent = nameOf(link.pos);
          return { id: link.pos, element, position: { yaw: `${link.yaw}deg`, pitch: '-10deg' } };
        }),
      }),
    ],
  });
  viewer.getPlugin(MarkersPlugin).addEventListener('select-marker', ({ marker }) => onLink(marker.id));
  let destroyed = false;
  let blobUrl;
  (async () => {
    try {
      // preloaded2k：主程式與本區塊並行下載的 2k blob URL（Promise）；沒有時照舊請求。
      const preloaded = await preloaded2k;
      blobUrl = preloaded;
      if (destroyed) { if (blobUrl) URL.revokeObjectURL(blobUrl); return; }
      await viewer.setPanorama(preloaded ?? url('2k'));
      if (!destroyed && pick4k(maxTextureSize(), navigator.connection?.saveData)) {
        // 4k 升級失敗時保留 2k 畫面。
        await viewer.setPanorama(url('4k'), { showLoader: false, transition: false }).catch(() => {});
      }
    } catch {
      if (!destroyed) onError();
    }
  })();
  return { destroy() { destroyed = true; viewer.destroy(); if (blobUrl) URL.revokeObjectURL(blobUrl); } };
}
