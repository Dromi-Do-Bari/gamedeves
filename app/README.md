# Orbit Tap

[Скачать APK](https://raw.githubusercontent.com/Dromi-Do-Bari/gamedeves/d35ff15e28cbf252fdc5a0b257e843df6cdacd05/OrbitTap-0.1.0.apk) · [Релизы](https://github.com/Dromi-Do-Bari/gamedeves/releases/tag/v0.1.0)

Аркада для Android 6.0 и новее. Коснитесь экрана, чтобы начать. Каждое следующее касание переключает орбиту. Обходите красные препятствия, чтобы заработать очки. Скорость постепенно растёт. Рекорд сохраняется на устройстве.

Игра работает без сети и не запрашивает разрешений.

## Сборка

Откройте каталог проекта в Android Studio с JDK 17 и Android SDK 35. Выполните `./gradlew :app:assembleDebug`. Установочный файл появится в `app/build/outputs/apk/debug/app-debug.apk`.

Для выпуска обновлений используйте тот же ключ подписи и увеличивайте versionCode. Ключ хранится отдельно от репозитория.

## Проверка игровой логики

```sh
mkdir -p build/tests
javac -d build/tests tests/RoundTest.java app/src/main/java/Round.java
java -cp build/tests io.github.dromidobari.orbittap.RoundTest
```
