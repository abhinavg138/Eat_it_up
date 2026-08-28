package com.example.eatitup

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.util.Log
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Draw the game edge-to-edge.
        WindowCompat.setDecorFitsSystemWindows(window, false)

        webView = WebView(this).apply {

            setBackgroundColor(Color.BLACK)

            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )

            settings.apply {
                javaScriptEnabled  = true
                domStorageEnabled  = true

                allowFileAccess    = true
                allowContentAccess = true

                mediaPlaybackRequiresUserGesture = false

                builtInZoomControls  = false
                displayZoomControls  = false

                // FIX: useWideViewPort must be true so the viewport meta tag is
                // respected correctly. With false, the WebView may apply its own
                // scaling on top of CSS, misaligning touches and the canvas.
                useWideViewPort    = true
                loadWithOverviewMode = false

                // Ensure mixed content is handled for local file:// assets.
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            }

            webViewClient = WebViewClient()

            // FIX: WebChromeClient bridges JavaScript console.log / console.error
            // into Android Logcat so runtime JS exceptions become visible in production.
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(msg: ConsoleMessage): Boolean {
                    val level = when (msg.messageLevel()) {
                        ConsoleMessage.MessageLevel.ERROR   -> Log.ERROR
                        ConsoleMessage.MessageLevel.WARNING -> Log.WARN
                        else                               -> Log.DEBUG
                    }
                    Log.println(
                        level,
                        "EatItUp.JS",
                        "${msg.message()} — ${msg.sourceId()}:${msg.lineNumber()}"
                    )
                    return true
                }
            }
        }

        setContentView(webView)

        webView.loadUrl("file:///android_asset/index.html")

        // Hide Android system bars after the Activity/window exists.
        window.decorView.post {
            hideSystemUI()
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    webView.evaluateJavascript(
                        """
                        if (typeof togglePause === 'function') {
                            togglePause();
                        }
                        """.trimIndent(),
                        null
                    )
                }
            }
        )
    }

    private fun hideSystemUI() {
        val controller = WindowInsetsControllerCompat(
            window,
            window.decorView
        )

        controller.hide(
            WindowInsetsCompat.Type.statusBars() or
                    WindowInsetsCompat.Type.navigationBars()
        )

        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            window.decorView.post { hideSystemUI() }
        }
    }

    // FIX: Call WebView lifecycle methods so the JavaScript engine and
    // audio context are properly suspended when the app is backgrounded,
    // preventing audio/timer runaway and incorrect dt on resume.
    override fun onPause() {
        // Android can background the WebView before it dispatches touchend.
        // Clear the virtual joystick and pause the match before timers stop.
        webView.evaluateJavascript(
            """
            if (typeof resetJoystick === 'function') resetJoystick();
            if (typeof gameActive !== 'undefined' && gameActive && !isPaused && typeof togglePause === 'function') togglePause();
            """.trimIndent(),
            null
        )
        webView.onPause()
        webView.pauseTimers()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.resumeTimers()
        webView.onResume()
    }

    override fun onDestroy() {
        webView.stopLoading()
        webView.destroy()
        super.onDestroy()
    }
}
