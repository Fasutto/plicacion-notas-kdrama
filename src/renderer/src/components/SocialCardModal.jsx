import React, { useState, useEffect, useRef } from 'react';
import { X, Share2, Square, Smartphone, Palette, MessageCircle, Camera, ThumbsUp } from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import dataService, { isLocalFilename } from '../services/dataService';
import { useLanguage } from '../i18n/LanguageContext';
import { Share } from '@capacitor/share';
import { App } from '@capacitor/app';
import { Filesystem, Directory } from '@capacitor/filesystem';
import './SocialCardModal.css';

export default function SocialCardModal({ review, initialImagePath, onClose }) {
  const { t } = useLanguage();
  const [format, setFormat] = useState('story');
  const [theme, setTheme] = useState('dark-cinema');
  
  const defaultQuote = review.notes
    ? review.notes.length > 180
      ? review.notes.substring(0, 180) + '...'
      : review.notes
    : t('social.defaultQuote');
    
  const [quote, setQuote] = useState(defaultQuote);
  const [exporting, setExporting] = useState(false);
  const [cardImage, setCardImage] = useState(null);
  
  const previewPaneRef = useRef(null);
  const canvasRef = useRef(null);
  const [scale, setScale] = useState(0.25);

  useEffect(() => {
    async function prepareImage() {
      // En Tauri, leer la imagen local como base64 garantiza que html-to-image
      // nunca contamine el canvas con asset.localhost.
      if (dataService.isTauri() && isLocalFilename(review.image_path)) {
        try {
          const res = await dataService.readImageBase64(review.image_path);
          if (res?.base64 && res?.mimeType) {
            setCardImage(`data:${res.mimeType};base64,${res.base64}`);
            return;
          }
        } catch (e) {
          console.warn("No se pudo leer imagen local en base64", e);
        }
      }

      if (!initialImagePath) return;

      if (initialImagePath.startsWith('data:')) {
        setCardImage(initialImagePath);
        return;
      }

      const isExternalHttp =
        initialImagePath.startsWith('http') &&
        !initialImagePath.startsWith('http://asset.localhost') &&
        !initialImagePath.startsWith('https://asset.localhost');

      if (isExternalHttp) {
        try {
          const res = await dataService.downloadImageFromUrl(initialImagePath);
          if (res && res.base64) {
            setCardImage(`data:${res.mimeType || 'image/jpeg'};base64,${res.base64}`);
            return;
          }
        } catch (e) {
          console.warn("Backend falló en descargar imagen a base64", e);
        }
        
        try {
          const response = await fetch(initialImagePath, { mode: 'cors' });
          const blob = await response.blob();
          const reader = new FileReader();
          reader.onloadend = () => setCardImage(reader.result);
          reader.readAsDataURL(blob);
          return;
        } catch (e) {
          console.warn("Fetch falló en convertir a base64", e);
        }
      }

      setCardImage(initialImagePath);
    }
    prepareImage();
  }, [initialImagePath, review.image_path]);

  const updateScale = () => {
    if (!previewPaneRef.current) return;
    const containerWidth = previewPaneRef.current.clientWidth - 40;
    const containerHeight = previewPaneRef.current.clientHeight - 40;
    const cardWidth = 1080;
    const cardHeight = format === 'square' ? 1080 : 1920;
    const newScale = Math.min(containerWidth / cardWidth, containerHeight / cardHeight);
    setScale(newScale);
  };

  useEffect(() => {
    updateScale();
    const timer = setTimeout(updateScale, 100);
    window.addEventListener('resize', updateScale);
    return () => {
      window.removeEventListener('resize', updateScale);
      clearTimeout(timer);
    };
  }, [format]);

  useEffect(() => {
    let backListener;
    if (window.Capacitor && window.Capacitor.isNativePlatform()) {
      App.addListener('backButton', () => {
        onClose();
      }).then(listener => {
        backListener = listener;
      });
    }
    return () => {
      if (backListener) backListener.remove();
    };
  }, [onClose]);

  // Se recibe la red social seleccionada
  const handleExport = async (network) => {
    if (!canvasRef.current) return;
    setExporting(true);
    
    try {
      const options = {
        pixelRatio: 1, 
        cacheBust: true,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
          width: '1080px',
          height: format === 'square' ? '1080px' : '1920px'
        }
      };
      
      const dataUrl = await htmlToImage.toPng(canvasRef.current, options);
      
      if (!dataUrl || dataUrl === 'data:,') {
         throw new Error("Lienzo vacío generado por htmlToImage");
      }
      
      const cleanTitle = review.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const filename = `notees-${cleanTitle}-${Date.now()}.png`;

      // Entorno Móvil (Capacitor Nativo)
      if (window.Capacitor && window.Capacitor.isNativePlatform()) {
        const base64Data = dataUrl.split(',')[1];
        
        // Guardamos el archivo en caché para obtener una URI nativa válida
        const savedFile = await Filesystem.writeFile({
          path: filename,
          data: base64Data,
          directory: Directory.Cache
        });

        // Llamamos al plugin Share nativo
        await Share.share({
          title: `Compartir Ficha`,
          text: `Mira mi reseña de ${review.title} en Notees App`,
          url: savedFile.uri,
          dialogTitle: `Compartir estado en ${network}` // Sugiere la red al SO
        });

        setExporting(false);
        return;
      }
      
      // Entorno Escritorio (Tauri Nativo): diálogo nativo para guardar PNG
      if (dataService.isTauri()) {
        const res = await dataService.saveSocialCard(filename, dataUrl);
        if (res?.success) {
          alert(t('social.savedOk'));
        }
        setExporting(false);
        return;
      }

      // Entorno Web Fallback
      if (navigator.share && navigator.canShare) {
        try {
          const blob = await (await fetch(dataUrl)).blob();
          const file = new File([blob], filename, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `Social Card de ${review.title}`,
              text: `Mira mis notas de ${review.title}`,
            });
            setExporting(false);
            return;
          }
        } catch (shareErr) {
          console.warn("Share falló o cancelado", shareErr);
        }
      }
      
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
    } catch (error) {
      console.error("Error generating social card:", error);
      const errMsg = error?.message || error?.name || (typeof error === 'string' ? error : t('common.unknown'));
      alert(t('social.errGenerate', { error: errMsg }));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="social-share-overlay" onClick={onClose}>
      <div className="social-share-container" onClick={e => e.stopPropagation()}>
        <div className="social-share-body">
          <div className="social-preview-pane" ref={previewPaneRef}>
            <div className="social-card-viewport">
              <div 
                ref={canvasRef}
                className={`social-card-canvas aspect-${format} theme-${theme}`}
                style={{
                  transform: `scale(${scale})`,
                  transformOrigin: 'center center'
                }}
              >
                {cardImage ? (
                  <img src={cardImage} className="fullscreen-bg-img" alt={review.title} />
                ) : (
                  <div className="fullscreen-bg-fallback">{t('common.loading')}</div>
                )}
                
                <div className="fullscreen-overlay"></div>

                <div className="fullscreen-content-container">
                  <div className="fullscreen-top-info">
                    {review.category && (
                      <span className="fullscreen-category">{review.category}</span>
                    )}
                    <h1 className="fullscreen-title">{review.title}</h1>
                  </div>

                  <div className="fullscreen-quote-wrapper">
                    <div className="fullscreen-quote-box">
                      <p className="fullscreen-quote">"{quote}"</p>
                    </div>
                  </div>

                  <div className="fullscreen-footer">
                    <div className="fullscreen-score-box">
                      <span className="fullscreen-score-val">{(review.score || 0).toFixed(1)}</span>
                      <span className="fullscreen-score-max">/ 10</span>
                    </div>

                    <div className="fullscreen-branding">
                      <div className="fullscreen-branding-logo-text">Notees</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="social-options-pane">
            <div className="option-group">
              <label>{t('social.format')}</label>
              <div className="selector-buttons">
                <button 
                  className={`selector-btn ${format === 'story' ? 'active' : ''}`}
                  onClick={() => setFormat('story')}
                >
                  <Smartphone size={20} />
                  <span>{t('social.story')}</span>
                </button>
                <button 
                  className={`selector-btn ${format === 'square' ? 'active' : ''}`}
                  onClick={() => setFormat('square')}
                >
                  <Square size={20} />
                  <span>{t('social.square')}</span>
                </button>
              </div>
            </div>

            <div className="option-group">
              <label>{t('social.design')}</label>
              <div className="selector-buttons">
                <button 
                  className={`selector-btn ${theme === 'dark-minimal' ? 'active' : ''}`}
                  onClick={() => setTheme('dark-minimal')}
                >
                  <Palette size={18} />
                  <span>Minimal</span>
                </button>
                <button 
                  className={`selector-btn ${theme === 'dark-cinema' ? 'active' : ''}`}
                  onClick={() => setTheme('dark-cinema')}
                >
                  <Palette size={18} />
                  <span>Cinema</span>
                </button>
                <button 
                  className={`selector-btn ${theme === 'dark-classic' ? 'active' : ''}`}
                  onClick={() => setTheme('dark-classic')}
                >
                  <Palette size={18} />
                  <span>Classic</span>
                </button>
              </div>
            </div>

            <div className="option-group">
              <label>{t('social.excerpt')}</label>
              <div className="quote-textarea-wrapper">
                <textarea 
                  className="quote-textarea"
                  value={quote}
                  maxLength={200}
                  onChange={(e) => setQuote(e.target.value)}
                  placeholder={t('social.excerptPlaceholder')}
                />
                <span className="char-counter">{quote.length}/200</span>
              </div>
            </div>

            <div className="social-share-actions">
              <button 
                className="btn-share-primary"
                onClick={() => handleExport('Share')}
                disabled={exporting}
              >
                {exporting ? (
                  <>{t('social.generating')}</>
                ) : (
                  <>
                    <Share2 size={20} />
                    <span>{t('social.shareBtn')}</span>
                  </>
                )}
              </button>
              <button 
                className="btn-share-secondary"
                onClick={onClose}
                disabled={exporting}
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
