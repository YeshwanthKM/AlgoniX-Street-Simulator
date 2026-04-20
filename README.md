# AlgoniX Smart Street Lighting Simulation

A professional, data-driven simulation dashboard for adaptive urban street lighting under the **Smart Energy Solutions** theme.

## 🌐 Live Project
Explore the landing page and launch the simulation directly from your browser.

---

## 📁 Project Structure

| File | Description |
|------|-------------|
| `index.html` | Landing / Presentation page |
| `simulation.html` | Interactive simulation dashboard |
| `script.js` | Core simulation engine & physics logic |
| `style.css` | Main dashboard stylesheet |
| `landing.css` | Landing page stylesheet |
| `landing.js` | Landing page interactivity (cursor, scroll animations) |

---

## 🚀 How to Run Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/YeshwanthKM/AlgoniX-Street-Simulator.git
   cd AlgoniX-Street-Simulator
   ```

2. Start a local HTTP server (Python 3):
   ```bash
   python3 -m http.server 8000
   ```

3. Open your browser at: `http://localhost:8000`

---

## 💡 Features

- **Adaptive Daylight Intelligence** — Brightness auto-adjusts based on real seasonal daylight curves
- **Perfect Mode** — Mathematically optimal 160m pole spacing with seamless light cone coverage
- **Manual Mode** — Freely explore spacing and brightness to see dark sectors and energy waste in real time
- **Brightness Indicator** — Live comparison between your manual settings and the automated ideal
- **5-Light Grid** — Physics-accurate beam geometry with conical projection and road pool rendering
- **Daylight Graph** — Month-aware illumination trend canvas chart
- **Node Telemetry** — Data table mapping hourly lux intensity by season
- **Dark / Light Theme** — Synced across both pages via localStorage

---

## 🏙️ Built For
**Smart Energy Solutions** — Demonstrating the real-world impact of adaptive infrastructure against static timer-based systems.
