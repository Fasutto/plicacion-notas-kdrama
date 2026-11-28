import { useEffect } from 'react';
import dataService from '../services/dataService';

/**
 * Custom hook to extract dominant colors from an image and apply them as CSS variables.
 * Handles both local (base64) and remote (http) images with CORS bypass.
 */
export default function useAdaptiveTheme(imageUrl, isActive) {
  useEffect(() => {
    if (!isActive || !imageUrl) {
      resetTheme();
      return;
    }

    let isMounted = true;

    const extractColors = async () => {
      try {
        let processedUrl = imageUrl;

        // Solo usamos el servicio de descarga para URLs externas (Bypass CORS)
        if (imageUrl.startsWith('http')) {
          console.log("🌐 useAdaptiveTheme: Descargando imagen externa para bypass de CORS...");
          try {
            const res = await dataService.downloadImageFromUrl(imageUrl);
            if (res && res.base64) {
              processedUrl = `data:image/jpeg;base64,${res.base64}`;
              console.log("✅ useAdaptiveTheme: Imagen externa convertida a Base64");
            }
          } catch (e) {
            console.warn("⚠️ useAdaptiveTheme: No se pudo descargar vía main process, usando original", e);
          }
        } else {
          console.log("🏠 useAdaptiveTheme: Usando imagen local/base64 directamente");
        }

        const { Vibrant } = await import('node-vibrant/browser');
        
        const img = new Image();
        if (!processedUrl.startsWith('data:')) {
          img.crossOrigin = 'Anonymous';
        }
        img.src = processedUrl;

        img.onload = async () => {
          if (!isMounted) return;
          try {
            const palette = await Vibrant.from(img).getPalette();
            if (isMounted && palette && palette.Vibrant) {
              console.log("🎨 useAdaptiveTheme: ¡Colores aplicados!", palette.Vibrant.getHex());
              applyTheme(palette);
            }
          } catch (e) {
            console.error("❌ useAdaptiveTheme Error al extraer paleta:", e);
          }
        };

        img.onerror = (e) => {
          console.error("❌ useAdaptiveTheme: Error al cargar la imagen en el elemento <img>", e);
        };

      } catch (error) {
        console.error('❌ useAdaptiveTheme Error Global:', error);
        if (isMounted) resetTheme();
      }
    };

    extractColors();

    return () => {
      isMounted = false;
      resetTheme();
    };
  }, [imageUrl, isActive]);

  const applyTheme = (palette) => {
    const root = document.documentElement;
    const vibrantHex = palette.Vibrant.getHex();
    const lightVibrantHex = palette.LightVibrant ? palette.LightVibrant.getHex() : vibrantHex;
    const darkVibrantHex = palette.DarkVibrant ? palette.DarkVibrant.getHex() : vibrantHex;
    const mutedHex = palette.Muted ? palette.Muted.getHex() : vibrantHex;

    root.style.setProperty('--primary', vibrantHex);
    root.style.setProperty('--primary-light', lightVibrantHex);
    root.style.setProperty('--primary-dark', darkVibrantHex);
    root.style.setProperty('--accent', mutedHex);
    
    const rgb = palette.Vibrant.getRgb();
    root.style.setProperty('--primary-rgb', `${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}`);
  };

  const resetTheme = () => {
    const root = document.documentElement;
    root.style.removeProperty('--primary');
    root.style.removeProperty('--primary-light');
    root.style.removeProperty('--primary-dark');
    root.style.removeProperty('--accent');
    root.style.removeProperty('--primary-rgb');
  };
}
