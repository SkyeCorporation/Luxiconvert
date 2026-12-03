package com.luxidev.webwrap;

import android.animation.ObjectAnimator;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.animation.DecelerateInterpolator;
import android.widget.ImageView;

import androidx.appcompat.app.AppCompatActivity;

public class SplashActivity extends AppCompatActivity {
    private MediaPlayer player;
    private boolean launched = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_splash);

        ImageView logo = findViewById(R.id.splashLogo);
        ObjectAnimator fade = ObjectAnimator.ofFloat(logo, "alpha", 0f, 1f);
        fade.setDuration(1200);
        fade.setInterpolator(new DecelerateInterpolator());
        fade.start();

        ObjectAnimator scaleX = ObjectAnimator.ofFloat(logo, "scaleX", 0.85f, 1f);
        ObjectAnimator scaleY = ObjectAnimator.ofFloat(logo, "scaleY", 0.85f, 1f);
        scaleX.setDuration(1200);
        scaleY.setDuration(1200);
        scaleX.setInterpolator(new DecelerateInterpolator());
        scaleY.setInterpolator(new DecelerateInterpolator());
        scaleX.start();
        scaleY.start();

        try {
            AssetFileDescriptor afd = getAssets().openFd("splash.mp3");
            player = new MediaPlayer();
            player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            player.setOnCompletionListener(mp -> goNext());
            player.setOnErrorListener((mp, what, extra) -> {
                goNext();
                return true;
            });
            player.prepare();
            player.start();
        } catch (Exception e) {
            new Handler(Looper.getMainLooper()).postDelayed(this::goNext, 2200);
        }

        // Safety timeout if media never ends
        new Handler(Looper.getMainLooper()).postDelayed(this::goNext, 12000);
    }

    private void goNext() {
        if (launched) return;
        launched = true;
        try {
            if (player != null) {
                if (player.isPlaying()) player.stop();
                player.release();
                player = null;
            }
        } catch (Exception ignored) {
        }
        startActivity(new Intent(this, MainActivity.class));
        finish();
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        try {
            if (player != null) {
                player.release();
                player = null;
            }
        } catch (Exception ignored) {
        }
    }
}
