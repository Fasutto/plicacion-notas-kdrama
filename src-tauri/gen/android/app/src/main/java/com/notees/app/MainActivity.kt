package com.notees.app

import android.content.ContentValues
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File

class MainActivity : TauriActivity() {
  @Volatile private var safeTopDp: Int = 28
  @Volatile private var safeBottomDp: Int = 0
  private var currentWebView: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { view, windowInsets ->
      val bars = windowInsets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val density = resources.displayMetrics.density.coerceAtLeast(1f)
      safeTopDp = (bars.top / density).toInt()
      safeBottomDp = (bars.bottom / density).toInt()
      pushInsetsToWebView()
      ViewCompat.onApplyWindowInsets(view, windowInsets)
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    currentWebView = webView
    webView.addJavascriptInterface(AndroidBridge(), "NoteesAndroid")
    ViewCompat.requestApplyInsets(window.decorView)
    pushInsetsToWebView()
  }

  private fun pushInsetsToWebView() {
    val webView = currentWebView ?: return
    val top = safeTopDp
    val bottom = safeBottomDp
    webView.post {
      val js = """
        (function(){
          var r = document.documentElement;
          if (!r || !r.style) return;
          r.style.setProperty('--safe-top', '${top}px');
          r.style.setProperty('--safe-bottom', '${bottom}px');
          window.dispatchEvent(new CustomEvent('notees-insets', { detail: { top: ${top}, bottom: ${bottom} } }));
        })();
      """.trimIndent()
      webView.evaluateJavascript(js, null)
    }
  }

  inner class AndroidBridge {
    @JavascriptInterface
    fun getSafeTopDp(): Int = safeTopDp

    @JavascriptInterface
    fun getSafeBottomDp(): Int = safeBottomDp

    @JavascriptInterface
    fun setLightStatusBar(light: Boolean) {
      runOnUiThread {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.isAppearanceLightStatusBars = light
        controller.isAppearanceLightNavigationBars = light
      }
    }

    @JavascriptInterface
    fun savePublicBackup(filename: String, jsonContent: String): Boolean {
      val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_")
      val bytes = jsonContent.toByteArray(Charsets.UTF_8)

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        if (writeMediaStore(MediaStore.Files.getContentUri("external"), "${Environment.DIRECTORY_DOCUMENTS}/Notees/", safeName, bytes)) {
          return true
        }
        return writeMediaStore(MediaStore.Downloads.EXTERNAL_CONTENT_URI, "${Environment.DIRECTORY_DOWNLOADS}/Notees/", safeName, bytes)
      }

      return try {
        val dir = File(
          Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
          "Notees"
        )
        if (!dir.exists()) dir.mkdirs()
        File(dir, safeName).writeBytes(bytes)
        true
      } catch (_: Exception) {
        false
      }
    }

    private fun writeMediaStore(
      collection: android.net.Uri,
      relPath: String,
      safeName: String,
      bytes: ByteArray
    ): Boolean {
      return try {
        val resolver = contentResolver
        try {
          resolver.delete(
            collection,
            "${MediaStore.MediaColumns.DISPLAY_NAME} = ? AND ${MediaStore.MediaColumns.RELATIVE_PATH} = ?",
            arrayOf(safeName, relPath)
          )
        } catch (_: Exception) {}

        val values = ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, safeName)
          put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
          put(MediaStore.MediaColumns.RELATIVE_PATH, relPath)
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }

        val uri = resolver.insert(collection, values) ?: return false
        resolver.openOutputStream(uri)?.use { out ->
          out.write(bytes)
          out.flush()
        } ?: return false
        values.clear()
        values.put(MediaStore.MediaColumns.IS_PENDING, 0)
        resolver.update(uri, values, null, null)
        true
      } catch (_: Exception) {
        false
      }
    }
  }
}
