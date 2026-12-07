[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/h05meigames2/soccer-07des26/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/h05meigames2/soccer-07des26/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Senja Derby

Sepak bola arcade 5 lawan 5 di bawah langit senja. **Merah Senja** melawan **Biru Ombak** dalam pertandingan 2 menit: giring bola, oper ke rekan yang membuka ruang, tembak ke sudut gawang, dan rayakan gol bersama penonton yang melonjak di tribun. Kiper AI menjaga garis gawang, rekan AI membuka ruang, lawan AI menekan dan menjaga. Pertandingan berakhir di peluit full-time — gol terbanyak menang.

## Cara main

- **WASD / tombol panah** — gerakkan pemain yang dikendalikan (pemain Merah terdekat bola, cincin kuning)
- **Spasi** — tembak ke gawang (sudut mengikuti posisi mouse)
- **Klik mouse** — tembak ke arah titik yang diklik
- **X** — operan ke rekan paling terbuka
- **Shift** — sprint (menguras stamina, pulih saat berlari biasa)
- **Enter** — kickoff dari layar judul
- **R** — mulai ulang pertandingan kapan saja

Aturan di lapangan: bola memantul di tepi lapangan kecuali di mulut gawang, tembakan keras memantul dari pemain, kiper menepis dan menyerbu bola dekat, gol memicu perayaan confetti lalu kickoff ulang untuk tim yang kebobolan. Skor, jumlah tembakan, dan jam mundur 2:00 selalu terlihat di scoreboard.

## Cara jalanin

```sh
node serve.ts
```

Lalu buka http://localhost:8080 di desktop Chrome. Atau buka langsung `game/index.html` dari file — game ini file statis tanpa build step dan tanpa request jaringan.

## Struktur source

- `game/index.html` — halaman game (canvas 1280x720)
- `game/src/config.js` — angka lapangan, tim, dan helper bersama
- `game/src/world.js` — state pertandingan, fisika bola, gol, jam, kickoff
- `game/src/ai.js` — otak tim: kiper, pembawa bola, pendukung, dan penjaga
- `game/src/input.js` — keyboard dan mouse
- `game/src/audio.js` — peluit, tendangan, dan sorakan via WebAudio (tanpa file suara)
- `game/src/render.js` — semua yang terlihat: tribun senja, lapangan, pemain, HUD
- `game/src/shots.js` — adegan screenshot deterministik (`?shot=start|play|goal|end&seed=1`)
- `game/src/main.js` — loop game dan mesin fase (judul → main → gol → full-time)
- `main.ts` — program hand-in: menyalin `game/` + `screenshots/` ke output dan menulis `dossier.json`, lalu memverifikasi dossier dengan membangunnya sekali lagi dan membandingkan byte-nya

## Daftar ke make.fun

Buat akunmu di make.fun lewat link ini: https://make.fun/?ref=0ene8b3q&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600

Lisensi: MIT (lihat `LICENSE`).
