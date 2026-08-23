package com.example.eatitup

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.ViewGroup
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
                javaScriptEnabled = true
                domStorageEnabled = true

                allowFileAccess = true
                allowContentAccess = true

                mediaPlaybackRequiresUserGesture = false

                builtInZoomControls = false
                displayZoomControls = false

                // Better mobile rendering.
                useWideViewPort = false
                loadWithOverviewMode = false
            }

            webViewClient = WebViewClient()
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
            window.decorView.post {
                hideSystemUI()
            }
        }
    }

    override fun onDestroy() {
        webView.stopLoading()
        webView.destroy()
        super.onDestroy()
    }
}