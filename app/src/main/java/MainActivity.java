package io.github.dromidobari.orbittap;

import android.app.Activity;
import android.graphics.*;
import android.os.Bundle;
import android.view.*;

public class MainActivity extends Activity {
    private Board board;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        board = new Board();
        setContentView(board);
    }

    @Override protected void onPause() {
        board.playing = false;
        board.invalidate();
        super.onPause();
    }

    private final class Board extends View {
        final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
        final int mint = 0xff63ffdc, coral = 0xffff617e, white = 0xfff5f6ff;
        Round game = new Round();
        int best = getPreferences(0).getInt("best", 0);
        boolean playing, started;
        long last;

        Board() {
            super(MainActivity.this);
            ink.setTextAlign(Paint.Align.CENTER);
            ink.setTypeface(Typeface.DEFAULT_BOLD);
            setClickable(true);
        }

        @Override public boolean performClick() {
            super.performClick();
            if (playing) game.lane ^= 1;
            else {
                if (game.lost) game = new Round();
                started = playing = true;
                last = System.nanoTime();
            }
            invalidate();
            return true;
        }

        void label(Canvas c, String text, int color, float size, float y) {
            ink.setColor(color);
            ink.setTextSize(size);
            c.drawText(text, 0, y, ink);
        }

        void dot(Canvas c, float angle, int lane, float radius, int color) {
            double a = Math.toRadians(angle);
            int r = lane == 0 ? 105 : 153;
            ink.setColor(color);
            c.drawCircle((float)Math.cos(a)*r, (float)Math.sin(a)*r, radius, ink);
        }

        @Override protected void onDraw(Canvas c) {
            if (playing) {
                long now = System.nanoTime();
                game.step(Math.min(.05f, (now-last)/1e9f));
                last = now;
                if (game.score > best) {
                    best = game.score;
                    getPreferences(0).edit().putInt("best", best).apply();
                }
                playing = !game.lost;
            }
            c.drawColor(0xff090e22);
            c.translate(getWidth()/2f, getHeight()/2f);
            float scale = Math.min(getWidth()/390f, getHeight()/730f);
            c.scale(scale, scale);
            ink.setColor(0x608a9ad7);
            for (int i=1; i<=120; i++)
                c.drawCircle(i*137%389-194, i*i*7%721-360, i%3*.38f+.25f, ink);
            label(c, game.lost ? "СТОЛКНОВЕНИЕ" : started && !playing ? "ПАУЗА" : "ORBIT TAP",
                  game.lost ? coral : white, 31, -245);
            label(c, "РЕКОРД   " + best, mint, 14, -211);
            ink.setStyle(Paint.Style.STROKE);
            ink.setStrokeWidth(2);
            ink.setColor(0xff39466d);
            c.drawCircle(0,0,105,ink);
            c.drawCircle(0,0,153,ink);
            ink.setStyle(Paint.Style.FILL);
            ink.setColor(0xff202052);
            c.drawCircle(0,0,67,ink);
            label(c, Integer.toString(game.score), white, 42, 14);
            dot(c,game.obstacle,game.blocked,21,0x44ff617e);
            dot(c,game.obstacle,game.blocked,12,coral);
            for (int i=12;i>0;i--) dot(c,game.angle-i*3,game.lane,9-i*.65f,0x8863ffdc);
            dot(c,game.angle,game.lane,11,mint);
            dot(c,game.angle,game.lane,6,white);
            label(c,"Касание меняет орбиту",white,18,211);
            label(c,"Обходи красные препятствия",0xffb7bfdf,15,239);
            if (!playing) {
                ink.setColor(mint);
                c.drawRoundRect(-123,268,123,320,26,26,ink);
                label(c, game.lost ? "ЕЩЁ РАЗ" : started ? "ПРОДОЛЖИТЬ" : "ИГРАТЬ",
                      0xff090e22,17,300);
            } else postInvalidateOnAnimation();
        }
    }
}
