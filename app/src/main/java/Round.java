package io.github.dromidobari.orbittap;

final class Round {
    float angle = -90, obstacle = 55;
    int lane, blocked, score;
    boolean lost;

    void step(float seconds) {
        if (lost) return;
        angle += seconds * Math.min(205, 90 + score * 4);
        if (lane == blocked && Math.abs(angle - obstacle) <= 12) lost = true;
        if (!lost && angle > obstacle + 12) {
            score++;
            obstacle += 135;
            blocked = Math.random() < 0.5 ? 0 : 1;
        }
    }
}
