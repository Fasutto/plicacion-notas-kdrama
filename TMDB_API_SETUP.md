# 🔑 Configurar TMDb API para Autocompletado

Para habilitar la funcionalidad de autocompletado de títulos al agregar reseñas, necesitas configurar una API key de The Movie Database (TMDb).

## Pasos para obtener tu API Key:

1. **Crear cuenta en TMDb**
   - Ve a [https://www.themoviedb.org/signup](https://www.themoviedb.org/signup)
   - Crea una cuenta gratuita

2. **Solicitar API Key**
   - Inicia sesión en tu cuenta
   - Ve a [https://www.themoviedb.org/settings/api](https://www.themoviedb.org/settings/api)
   - Haz clic en "Request an API Key"
   - Selecciona "Developer" (para uso personal)
   - Acepta los términos de uso
   - Completa el formulario:
     - Application Name: "Aplicación Valoraciones" (o el nombre que prefieras)
     - Application URL: puedes poner "http://localhost" para uso personal
     - Application Summary: "Aplicación personal para valorar series y películas"

3. **Copiar tu API Key**
   - Una vez aprobada, copia tu API Key (v3 auth)

4. **Configurar en la aplicación**
   - Abre el archivo: `src/renderer/src/components/TitleAutocomplete.jsx`
   - Busca la línea:
     ```javascript
     const TMDB_API_KEY = 'tu_api_key_aqui'
     ```
   - Reemplaza `'tu_api_key_aqui'` con tu API key real entre comillas:
     ```javascript
     const TMDB_API_KEY = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6'
     ```

5. **¡Listo!**
   - Guarda el archivo
   - Si la aplicación está corriendo, se recargará automáticamente
   - Ahora al escribir en el campo de título, verás sugerencias automáticas

## Funcionalidades con TMDb API:

✅ **Autocompletado de títulos** - Obtén sugerencias mientras escribes
✅ **Imágenes automáticas** - Descarga automáticamente el póster oficial
✅ **Información adicional** - Año de lanzamiento y tipo (película/serie)
✅ **Búsqueda internacional** - Incluye Kdramas, anime, películas occidentales, etc.

## ⚠️ Nota sobre privacidad:

- Tu API key es para uso personal
- No la compartas públicamente
- TMDb tiene límites de 50 solicitudes cada 10 segundos (más que suficiente para uso personal)

## Sin API Key:

Si no configuras la API key, la aplicación seguirá funcionando perfectamente:
- Podrás escribir los títulos manualmente
- Podrás subir imágenes desde tu PC
- Podrás usar URLs de imágenes
- Solo no tendrás el autocompletado automático
