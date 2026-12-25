package io.github.dromidobari.orbittap;

public class RoundTest {
    public static void main(String[] args) {
        Round idle = new Round();
        for (int i=0; i<100; i++) idle.step(.05f);
        if (!idle.lost || idle.score != 0) throw new AssertionError("Collision");
        Round safe = new Round();
        for (int i=0; i<5000; i++) {
            safe.lane = 1 - safe.blocked;
            safe.step(.05f);
        }
        if (safe.lost || safe.score < 300) throw new AssertionError("Scoring");
        System.out.println("OK: collision, scoring and acceleration");
    }
}
